/**
 * Hydro3DEngineLayers.tsx
 * Kiến Trúc 6 Tầng Thủy Văn Chuyên Sâu (KE_HOACH_THUY_VAN_MOI.md):
 * - Layer 1: DEM Terrain 3D (Xử lý bởi MapLibre Terrain RGB)
 * - Layer 2: Tim sông 3D đa cấp Strahler Order 1-7 (khanhhoa_ninhthuan_rivers_strahler.geojson)
 * - Layer 3: Bờ sông & Đê thoát lũ 3D (khanhhoa_ninhthuan_river_banks.geojson)
 * - Layer 4: Mặt nước sông PBR & Hồ chứa lớn (khanhhoa_ninhthuan_water_surface_poly.geojson)
 * - Layer 5: Trạm trắc diện đáy sông âm Bathymetry (khanhhoa_ninhthuan_river_bathymetry.json)
 * - Layer 6: Bản đồ độ sâu ngập thủy lực HEC-RAS 2D RP10, RP50, RP100 (khanhhoa_ninhthuan_flood_depth_hecras.geojson)
 */

import React, { useEffect, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';

export interface StrahlerRiverProperties {
  id: string;
  name: string;
  strahler: number;
  flow_accumulation: number;
  dis_av_cms: number;
  width_m: number;
  depth_m: number;
  bed_elevation_m: number;
  province: string;
  basin_name: string;
  length_km: number;
  color_hex?: string;
}

export type StrahlerFilterType = 'all' | 'major' | 'medium' | 'minor' | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface FloodDepthProperties {
  id: string;
  zone_name: string;
  district: string;
  province: string;
  scenario: 'RP10' | 'RP50' | 'RP100';
  return_period_years: number;
  return_period_label: string;
  water_depth_min_m: number;
  water_depth_max_m: number;
  water_depth_mean_m: number;
  depth_tier: string;
  depth_class: string;
  color_hex: string;
  fill_opacity: number;
  evacuation_priority: string;
  affected_people: number;
  inundation_area_ha: number;
  simulation_model: string;
}

export interface Hydro3DEngineLayersProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  // Bật/tắt từng tầng
  showCenterlines?: boolean; // L2
  showBanks?: boolean;       // L3
  showWaterSurface?: boolean;// L4
  showBathymetry?: boolean;  // L5
  showFloodDepth?: boolean;  // L6
  // Bộ lọc
  strahlerFilter?: StrahlerFilterType;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  // Callbacks
  onSelectRiver?: (river: StrahlerRiverProperties) => void;
  onSelectStation?: (stationId: string) => void;
  onSelectFloodZone?: (zone: FloodDepthProperties) => void;
}

const SOURCES = {
  RIVERS: 'fvm-hydro-rivers-src',
  BANKS: 'fvm-hydro-banks-src',
  WATER_POLY: 'fvm-hydro-water-poly-src',
  FLOOD_DEPTH: 'fvm-hydro-flood-depth-src',
  BATHYMETRY: 'fvm-hydro-bathymetry-src',
};

const LAYERS = {
  // L2: Rivers Centerline
  RIVER_GLOW: 'fvm-hydro-river-glow',
  RIVER_LINE: 'fvm-hydro-river-line',
  RIVER_LABEL: 'fvm-hydro-river-label',
  // L3: Banks & Levees
  BANK_LINE: 'fvm-hydro-bank-line',
  // L4: Water Surface Polygons
  WATER_POLY_FILL: 'fvm-hydro-water-poly-fill',
  WATER_POLY_LINE: 'fvm-hydro-water-poly-line',
  WATER_POLY_LABEL: 'fvm-hydro-water-poly-label',
  // L6: HEC-RAS Flood Depth
  FLOOD_FILL: 'fvm-hydro-flood-fill',
  FLOOD_LINE: 'fvm-hydro-flood-line',
  FLOOD_LABEL: 'fvm-hydro-flood-label',
  // L5: Bathymetry Cross Section Stations
  BATHY_CIRCLES: 'fvm-hydro-bathy-circles',
  BATHY_LABELS: 'fvm-hydro-bathy-labels',
};

export const Hydro3DEngineLayers: React.FC<Hydro3DEngineLayersProps> = ({
  map,
  isMapLoaded,
  showCenterlines = true,
  showBanks = true,
  showWaterSurface = true,
  showBathymetry = true,
  showFloodDepth = true,
  strahlerFilter = 'all',
  floodScenario = 'all',
  onSelectRiver,
  onSelectStation,
  onSelectFloodZone,
}) => {
  // ── Khởi tạo Sources & Layers ──
  const setupLayers = useCallback(() => {
    if (!map || !map.isStyleLoaded()) return;

    // 1. Source & Layers: L2 (Tim sông Strahler)
    if (!map.getSource(SOURCES.RIVERS)) {
      map.addSource(SOURCES.RIVERS, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson',
      });
    }

    if (!map.getLayer(LAYERS.RIVER_GLOW)) {
      map.addLayer({
        id: LAYERS.RIVER_GLOW,
        type: 'line',
        source: SOURCES.RIVERS,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#00f2fe',
          'line-opacity': 0.35,
          'line-width': [
            'interpolate', ['linear'], ['get', 'strahler'],
            1, 0, 3, 0, 4, 8, 6, 14, 7, 20
          ],
          'line-blur': 4,
        },
      });
    }

    if (!map.getLayer(LAYERS.RIVER_LINE)) {
      map.addLayer({
        id: LAYERS.RIVER_LINE,
        type: 'line',
        source: SOURCES.RIVERS,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': [
            'interpolate', ['linear'], ['get', 'strahler'],
            1, '#a5f3fc',
            2, '#67e8f9',
            3, '#38bdf8',
            4, '#0ea5e9',
            5, '#0284c7',
            6, '#0369a1',
            7, '#082f49'
          ],
          'line-width': [
            'interpolate', ['linear'], ['get', 'strahler'],
            1, 1.8, 2, 2.5, 3, 3.8, 4, 5.0, 5, 6.8, 6, 8.5, 7, 11.0
          ],
          'line-opacity': 0.95,
        },
      });
    }

    if (!map.getLayer(LAYERS.RIVER_LABEL)) {
      map.addLayer({
        id: LAYERS.RIVER_LABEL,
        type: 'symbol',
        source: SOURCES.RIVERS,
        layout: {
          'symbol-placement': 'line',
          'text-field': ['concat', ['get', 'name'], ' (Cấp ', ['to-string', ['get', 'strahler']], ')'],
          'text-size': ['interpolate', ['linear'], ['get', 'strahler'], 1, 9, 3, 10, 5, 11, 7, 12],
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-offset': [0, 0.8],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#e0f2fe',
          'text-halo-color': '#022c22',
          'text-halo-width': 2,
        },
      });
    }

    // 2. Source & Layers: L3 (Bờ sông & Đê thoát lũ)
    if (!map.getSource(SOURCES.BANKS)) {
      map.addSource(SOURCES.BANKS, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_river_banks.geojson',
      });
    }

    if (!map.getLayer(LAYERS.BANK_LINE)) {
      map.addLayer({
        id: LAYERS.BANK_LINE,
        type: 'line',
        source: SOURCES.BANKS,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 1.6,
          'line-dasharray': [4, 2],
          'line-opacity': 0.75,
        },
      });
    }

    // 3. Source & Layers: L4 (Mặt nước sông PBR & Hồ chứa lớn)
    if (!map.getSource(SOURCES.WATER_POLY)) {
      map.addSource(SOURCES.WATER_POLY, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_water_surface_poly.geojson',
      });
    }

    if (!map.getLayer(LAYERS.WATER_POLY_FILL)) {
      map.addLayer({
        id: LAYERS.WATER_POLY_FILL,
        type: 'fill',
        source: SOURCES.WATER_POLY,
        paint: {
          'fill-color': '#0284c7',
          'fill-opacity': 0.82,
        },
      });
    }

    if (!map.getLayer(LAYERS.WATER_POLY_LINE)) {
      map.addLayer({
        id: LAYERS.WATER_POLY_LINE,
        type: 'line',
        source: SOURCES.WATER_POLY,
        paint: {
          'line-color': '#38bdf8',
          'line-width': 1.2,
          'line-opacity': 0.8,
        },
      });
    }

    if (!map.getLayer(LAYERS.WATER_POLY_LABEL)) {
      map.addLayer({
        id: LAYERS.WATER_POLY_LABEL,
        type: 'symbol',
        source: SOURCES.WATER_POLY,
        layout: {
          'text-field': ['get', 'name'],
          'text-size': 11,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#e0f2fe',
          'text-halo-color': '#0369a1',
          'text-halo-width': 1.5,
        },
      });
    }

    // 4. Source & Layers: L6 (Bản đồ Độ sâu ngập HEC-RAS 2D)
    if (!map.getSource(SOURCES.FLOOD_DEPTH)) {
      map.addSource(SOURCES.FLOOD_DEPTH, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_flood_depth_hecras.geojson',
      });
    }

    if (!map.getLayer(LAYERS.FLOOD_FILL)) {
      map.addLayer({
        id: LAYERS.FLOOD_FILL,
        type: 'fill',
        source: SOURCES.FLOOD_DEPTH,
        paint: {
          'fill-color': [
            'match', ['get', 'scenario'],
            'RP10', '#38bdf8', // Lũ 10 năm: Xanh da trời
            'RP50', '#0284c7', // Lũ 50 năm: Xanh biển sâu
            'RP100', '#1e3a8a', // Lũ 100 năm: Xanh thẫm khẩn cấp
            '#0ea5e9'
          ],
          'fill-opacity': [
            'match', ['get', 'scenario'],
            'RP10', 0.68,
            'RP50', 0.80,
            'RP100', 0.90,
            0.75
          ],
        },
      });
    }

    if (!map.getLayer(LAYERS.FLOOD_LINE)) {
      map.addLayer({
        id: LAYERS.FLOOD_LINE,
        type: 'line',
        source: SOURCES.FLOOD_DEPTH,
        paint: {
          'line-color': [
            'match', ['get', 'scenario'],
            'RP10', '#0284c7',
            'RP50', '#0369a1',
            'RP100', '#0f172a',
            '#0284c7'
          ],
          'line-width': 1.8,
          'line-opacity': 0.85,
        },
      });
    }

    if (!map.getLayer(LAYERS.FLOOD_LABEL)) {
      map.addLayer({
        id: LAYERS.FLOOD_LABEL,
        type: 'symbol',
        source: SOURCES.FLOOD_DEPTH,
        layout: {
          'text-field': [
            'concat',
            ['get', 'zone_name'],
            '\n[Ngập: ',
            ['to-string', ['get', 'water_depth_mean_m']],
            'm | ',
            ['get', 'scenario'],
            ']'
          ],
          'text-size': 10.5,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#ffffff',
          'text-halo-color': '#0f172a',
          'text-halo-width': 2,
        },
      });
    }

    // 5. Source & Layers: L5 (Trạm trắc diện Bathymetry)
    fetch('/data/hydrology/khanhhoa_ninhthuan_river_bathymetry.json')
      .then((res) => res.json())
      .then((data) => {
        if (!map || !map.isStyleLoaded()) return;
        const features = data.stations.map((s: any) => ({
          type: 'Feature',
          geometry: {
            type: 'Point',
            coordinates: s.coords,
          },
          properties: {
            id: s.id,
            name: s.name,
            river_name: s.river_name,
            bed_min_ele_m: s.bed_min_ele_m,
            river_width_m: s.river_width_m,
          },
        }));

        if (!map.getSource(SOURCES.BATHYMETRY)) {
          map.addSource(SOURCES.BATHYMETRY, {
            type: 'geojson',
            data: {
              type: 'FeatureCollection',
              features,
            },
          });
        }

        if (!map.getLayer(LAYERS.BATHY_CIRCLES)) {
          map.addLayer({
            id: LAYERS.BATHY_CIRCLES,
            type: 'circle',
            source: SOURCES.BATHYMETRY,
            paint: {
              'circle-radius': 7.5,
              'circle-color': '#f43f5e',
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#ffffff',
            },
          });
        }

        if (!map.getLayer(LAYERS.BATHY_LABELS)) {
          map.addLayer({
            id: LAYERS.BATHY_LABELS,
            type: 'symbol',
            source: SOURCES.BATHYMETRY,
            layout: {
              'text-field': ['get', 'name'],
              'text-size': 11,
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
              'text-offset': [0, 1.3],
              'text-anchor': 'top',
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#fecdd3',
              'text-halo-color': '#881337',
              'text-halo-width': 2,
            },
          });
        }
      })
      .catch((err) => console.error('Lỗi nạp bathymetry stations:', err));

    // Click Handlers
    const handleRiverClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectRiver) {
        onSelectRiver(feat.properties as unknown as StrahlerRiverProperties);
      }
    };

    const handleFloodClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectFloodZone) {
        onSelectFloodZone(feat.properties as unknown as FloodDepthProperties);
      }
    };

    const handleBathyClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectStation) {
        onSelectStation(feat.properties.id);
      }
    };

    map.on('click', LAYERS.RIVER_LINE, handleRiverClick);
    map.on('click', LAYERS.FLOOD_FILL, handleFloodClick);
    map.on('click', LAYERS.BATHY_CIRCLES, handleBathyClick);

    return () => {
      map.off('click', LAYERS.RIVER_LINE, handleRiverClick);
      map.off('click', LAYERS.FLOOD_FILL, handleFloodClick);
      map.off('click', LAYERS.BATHY_CIRCLES, handleBathyClick);
    };
  }, [map, onSelectRiver, onSelectFloodZone, onSelectStation]);

  useEffect(() => {
    if (!map || !isMapLoaded) return;
    const cleanup = setupLayers();
    return () => {
      cleanup?.();
    };
  }, [map, isMapLoaded, setupLayers]);

  // ── Đồng bộ Visibility và Bộ Lọc Filter ──
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    // L2: Tim Sông
    [LAYERS.RIVER_GLOW, LAYERS.RIVER_LINE, LAYERS.RIVER_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showCenterlines ? 'visible' : 'none');
      }
    });

    if (showCenterlines) {
      let riverFilter: any = null;
      if (strahlerFilter === 'major') {
        riverFilter = ['>=', ['get', 'strahler'], 5];
      } else if (strahlerFilter === 'medium') {
        riverFilter = ['all', ['>=', ['get', 'strahler'], 3], ['<=', ['get', 'strahler'], 4]];
      } else if (strahlerFilter === 'minor') {
        riverFilter = ['<=', ['get', 'strahler'], 2];
      } else if (typeof strahlerFilter === 'number') {
        riverFilter = ['==', ['get', 'strahler'], strahlerFilter];
      }
      [LAYERS.RIVER_GLOW, LAYERS.RIVER_LINE, LAYERS.RIVER_LABEL].forEach((id) => {
        if (map.getLayer(id)) map.setFilter(id, riverFilter as any);
      });
    }

    // L3: Bờ Sông
    if (map.getLayer(LAYERS.BANK_LINE)) {
      map.setLayoutProperty(LAYERS.BANK_LINE, 'visibility', showBanks ? 'visible' : 'none');
    }

    // L4: Mặt Nước
    [LAYERS.WATER_POLY_FILL, LAYERS.WATER_POLY_LINE, LAYERS.WATER_POLY_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showWaterSurface ? 'visible' : 'none');
      }
    });

    // L5: Bathymetry
    [LAYERS.BATHY_CIRCLES, LAYERS.BATHY_LABELS].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showBathymetry ? 'visible' : 'none');
      }
    });

    // L6: Độ sâu ngập HEC-RAS
    [LAYERS.FLOOD_FILL, LAYERS.FLOOD_LINE, LAYERS.FLOOD_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showFloodDepth ? 'visible' : 'none');
      }
    });

    if (showFloodDepth) {
      const floodFilter: any = floodScenario === 'all' ? null : ['==', ['get', 'scenario'], floodScenario];
      [LAYERS.FLOOD_FILL, LAYERS.FLOOD_LINE, LAYERS.FLOOD_LABEL].forEach((id) => {
        if (map.getLayer(id)) map.setFilter(id, floodFilter);
      });
    }
  }, [
    map,
    isMapLoaded,
    showCenterlines,
    showBanks,
    showWaterSurface,
    showBathymetry,
    showFloodDepth,
    strahlerFilter,
    floodScenario,
  ]);

  return null;
};

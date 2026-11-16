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
  start_elevation_m?: number;
  end_elevation_m?: number;
  elevation_drop_m?: number;
  province: string;
  basin_name: string;
  length_km: number;
  color_hex?: string;
  points_count?: number;
  is_anabranch_or_canal?: boolean;
  source_elevation?: string;
}

export type StrahlerFilterType = 'all' | 'major' | 'medium' | 'minor' | 'anabranches' | 1 | 2 | 3 | 4 | 5 | 6 | 7;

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
  showCoastalBathymetry?: boolean; // GEBCO Coastal Bathymetry
  showFloodDepth?: boolean;  // L6
  // Dòng thời gian & Vệ tinh
  timelineHour?: number;
  showSatelliteCompare?: boolean;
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
  SATELLITE_SAR: 'fvm-hydro-satellite-sar-src',
  GEBCO: 'fvm-hydro-gebco-src',
};

const LAYERS = {
  // L0: Lòng dẫn khuyết sâu (Hydro-Carved Trench)
  RIVER_TRENCH: 'fvm-hydro-river-trench',
  BANK_SHADOW: 'fvm-hydro-bank-shadow',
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
  // Vệ tinh Radar Sentinel-1 SAR thực tế
  SAR_FILL: 'fvm-hydro-sar-fill',
  SAR_LINE: 'fvm-hydro-sar-line',
  SAR_LABEL: 'fvm-hydro-sar-label',
  // L5: Bathymetry Cross Section Stations
  BATHY_CIRCLES: 'fvm-hydro-bathy-circles',
  BATHY_LABELS: 'fvm-hydro-bathy-labels',
  // GEBCO Đo sâu Thềm lục địa & Cửa vịnh
  GEBCO_FILL: 'fvm-hydro-gebco-fill',
  GEBCO_LINE: 'fvm-hydro-gebco-line',
  GEBCO_LABEL: 'fvm-hydro-gebco-label',
};

export const Hydro3DEngineLayers: React.FC<Hydro3DEngineLayersProps> = ({
  map,
  isMapLoaded,
  showCenterlines = true,
  showBanks = true,
  showWaterSurface = true,
  showBathymetry = true,
  showCoastalBathymetry = true,
  showFloodDepth = true,
  timelineHour = 0,
  showSatelliteCompare = false,
  strahlerFilter = 'all',
  floodScenario = 'all',
  onSelectRiver,
  onSelectStation,
  onSelectFloodZone,
}) => {
  // ── Khởi tạo Sources & Layers ──
  const setupLayers = useCallback(() => {
    if (!map || !map.isStyleLoaded()) return;

    // 1. Source & Layers: L2 (Tim sông Strahler) & Lòng dẫn Khuyết Sâu
    if (!map.getSource(SOURCES.RIVERS)) {
      map.addSource(SOURCES.RIVERS, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson',
      });
    }

    // L0: Lòng dẫn khuyết sâu (Sunken Hydro-Carved Riverbed Trench)
    if (!map.getLayer(LAYERS.RIVER_TRENCH)) {
      map.addLayer({
        id: LAYERS.RIVER_TRENCH,
        type: 'line',
        source: SOURCES.RIVERS,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#01121d',
          'line-opacity': 0.88,
          'line-width': [
            'interpolate', ['linear'], ['get', 'strahler'],
            1, 3.5, 2, 5.0, 3, 7.5, 4, 11.0, 5, 15.0, 6, 20.0, 7, 26.0
          ],
          'line-blur': 3,
        },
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
            'case',
            ['==', ['get', 'is_anabranch_or_canal'], true], '#f59e0b',
            [
              'interpolate', ['linear'], ['get', 'strahler'],
              1, '#a5f3fc',
              2, '#67e8f9',
              3, '#38bdf8',
              4, '#0ea5e9',
              5, '#0284c7',
              6, '#0369a1',
              7, '#082f49'
            ]
          ],
          'line-width': [
            'case',
            ['==', ['get', 'is_anabranch_or_canal'], true], 5.5,
            [
              'interpolate', ['linear'], ['get', 'strahler'],
              1, 1.8, 2, 2.5, 3, 3.8, 4, 5.0, 5, 6.8, 6, 8.5, 7, 11.0
            ]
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

    if (!map.getLayer(LAYERS.BANK_SHADOW)) {
      map.addLayer({
        id: LAYERS.BANK_SHADOW,
        type: 'line',
        source: SOURCES.BANKS,
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#02182b',
          'line-width': 3.2,
          'line-opacity': 0.70,
          'line-blur': 1.5,
        },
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

    // 5. Source & Layers: Vệ tinh Radar Sentinel-1 SAR thực tế
    if (!map.getSource(SOURCES.SATELLITE_SAR)) {
      map.addSource(SOURCES.SATELLITE_SAR, {
        type: 'geojson',
        data: '/data/hydro/sentinel1_flood_extent.json',
      });
    }

    if (!map.getLayer(LAYERS.SAR_FILL)) {
      map.addLayer({
        id: LAYERS.SAR_FILL,
        type: 'fill',
        source: SOURCES.SATELLITE_SAR,
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#06b6d4',
          'fill-opacity': 0.45,
        },
      });
    }

    if (!map.getLayer(LAYERS.SAR_LINE)) {
      map.addLayer({
        id: LAYERS.SAR_LINE,
        type: 'line',
        source: SOURCES.SATELLITE_SAR,
        layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#22d3ee',
          'line-width': 2.2,
          'line-dasharray': [4, 2],
          'line-opacity': 0.95,
        },
      });
    }

    if (!map.getLayer(LAYERS.SAR_LABEL)) {
      map.addLayer({
        id: LAYERS.SAR_LABEL,
        type: 'symbol',
        source: SOURCES.SATELLITE_SAR,
        layout: {
          visibility: 'none',
          'text-field': ['concat', '🛰️ Radar Sentinel-1: ', ['get', 'zone_name']],
          'text-size': 11,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#a5f3fc',
          'text-halo-color': '#083344',
          'text-halo-width': 2,
        },
      });
    }

    // 6. Source & Layers: GEBCO 2023 Đo Sâu Cửa Biển & Thềm Lục Địa
    if (!map.getSource(SOURCES.GEBCO)) {
      map.addSource(SOURCES.GEBCO, {
        type: 'geojson',
        data: '/data/hydro/gebco_bathymetry_zones.json',
      });
    }

    if (!map.getLayer(LAYERS.GEBCO_FILL)) {
      map.addLayer({
        id: LAYERS.GEBCO_FILL,
        type: 'fill',
        source: SOURCES.GEBCO,
        paint: {
          'fill-color': [
            'interpolate', ['linear'], ['get', 'depth_mean_m'],
            -35, '#0c1a40',
            -20, '#102a71',
            -10, '#1d4ed8',
            -5, '#0284c7'
          ],
          'fill-opacity': 0.55,
        },
      });
    }

    if (!map.getLayer(LAYERS.GEBCO_LINE)) {
      map.addLayer({
        id: LAYERS.GEBCO_LINE,
        type: 'line',
        source: SOURCES.GEBCO,
        paint: {
          'line-color': '#60a5fa',
          'line-width': 1.8,
          'line-dasharray': [3, 2],
          'line-opacity': 0.85,
        },
      });
    }

    if (!map.getLayer(LAYERS.GEBCO_LABEL)) {
      map.addLayer({
        id: LAYERS.GEBCO_LABEL,
        type: 'symbol',
        source: SOURCES.GEBCO,
        layout: {
          'text-field': [
            'concat',
            ['get', 'name'],
            '\nĐo sâu: ',
            ['to-string', ['get', 'depth_mean_m']],
            'm'
          ],
          'text-size': 11,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#e0f2fe',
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

    // L2: Tim Sông & Lòng dẫn Khuyết Sâu
    [LAYERS.RIVER_TRENCH, LAYERS.RIVER_GLOW, LAYERS.RIVER_LINE, LAYERS.RIVER_LABEL].forEach((id) => {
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
      } else if (strahlerFilter === 'anabranches') {
        riverFilter = ['==', ['get', 'is_anabranch_or_canal'], true];
      } else if (typeof strahlerFilter === 'number') {
        riverFilter = ['==', ['get', 'strahler'], strahlerFilter];
      }
      [LAYERS.RIVER_TRENCH, LAYERS.RIVER_GLOW, LAYERS.RIVER_LINE, LAYERS.RIVER_LABEL].forEach((id) => {
        if (map.getLayer(id)) map.setFilter(id, riverFilter as any);
      });
    }

    // L3: Bờ Sông & Đê thoát lũ
    [LAYERS.BANK_SHADOW, LAYERS.BANK_LINE].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showBanks ? 'visible' : 'none');
      }
    });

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

    // L6: Độ sâu ngập HEC-RAS (Hiển thị khi bật showFloodDepth HOẶC khi timelineHour >= 6)
    const isFloodActive = showFloodDepth || (timelineHour !== undefined && timelineHour >= 6);
    [LAYERS.FLOOD_FILL, LAYERS.FLOOD_LINE, LAYERS.FLOOD_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', isFloodActive ? 'visible' : 'none');
      }
    });

    if (isFloodActive) {
      const floodFilter: any = floodScenario === 'all' ? null : ['==', ['get', 'scenario'], floodScenario];
      [LAYERS.FLOOD_FILL, LAYERS.FLOOD_LINE, LAYERS.FLOOD_LABEL].forEach((id) => {
        if (map.getLayer(id)) map.setFilter(id, floodFilter);
      });
    }

    // GEBCO Đo sâu Cửa biển & Thềm lục địa
    [LAYERS.GEBCO_FILL, LAYERS.GEBCO_LINE, LAYERS.GEBCO_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', showCoastalBathymetry ? 'visible' : 'none');
      }
    });

    // Vệ tinh Radar Sentinel-1 SAR
    const sarVis = showSatelliteCompare ? 'visible' : 'none';
    [LAYERS.SAR_FILL, LAYERS.SAR_LINE, LAYERS.SAR_LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', sarVis);
      }
    });
  }, [
    map,
    isMapLoaded,
    showCenterlines,
    showBanks,
    showWaterSurface,
    showBathymetry,
    showCoastalBathymetry,
    showFloodDepth,
    strahlerFilter,
    floodScenario,
    showSatelliteCompare,
    timelineHour,
  ]);

  // ── Đồng bộ Thay đổi Mực Nước Dâng/Hạ theo Dòng Thời Gian Tương Lai (Dynamic Hydrology) ──
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    // Tính toán độ dâng nước dựa trên timelineHour (m)
    let waterRise = 0.0;
    if (timelineHour !== undefined) {
      if (timelineHour <= 0) waterRise = 0.0;
      else if (timelineHour <= 3) waterRise = 0.8;
      else if (timelineHour <= 6) waterRise = 1.6;
      else if (timelineHour <= 12) waterRise = 2.7;
      else if (timelineHour <= 24) waterRise = 4.2;
      else if (timelineHour <= 36) waterRise = 3.3;
      else if (timelineHour <= 48) waterRise = 1.9;
      else waterRise = 0.3;
    }

    const scaleFactor = 1.0 + (waterRise * 0.22);

    // Cập nhật độ rộng dòng sông khi nước dâng
    if (map.getLayer(LAYERS.RIVER_LINE)) {
      map.setPaintProperty(LAYERS.RIVER_LINE, 'line-width', [
        'interpolate', ['linear'], ['get', 'strahler'],
        1, 1.8 * scaleFactor,
        2, 2.5 * scaleFactor,
        3, 3.8 * scaleFactor,
        4, 5.0 * scaleFactor,
        5, 6.8 * scaleFactor,
        6, 8.5 * scaleFactor,
        7, 11.0 * scaleFactor
      ]);

      // Nước đổi màu khi có lũ lớn (đục phù sa ngà hoặc xanh biển sâu)
      if (waterRise >= 2.5) {
        map.setPaintProperty(LAYERS.RIVER_LINE, 'line-color', [
          'interpolate', ['linear'], ['get', 'strahler'],
          1, '#bae6fd',
          3, '#38bdf8',
          5, '#0284c7',
          7, '#1e3a8a'
        ]);
      } else {
        map.setPaintProperty(LAYERS.RIVER_LINE, 'line-color', [
          'interpolate', ['linear'], ['get', 'strahler'],
          1, '#a5f3fc',
          2, '#67e8f9',
          3, '#38bdf8',
          4, '#0ea5e9',
          5, '#0284c7',
          6, '#0369a1',
          7, '#082f49'
        ]);
      }
    }

    // Cập nhật độ đầy của mặt nước 3D
    if (map.getLayer(LAYERS.WATER_POLY_FILL)) {
      const polyOpacity = Math.min(0.96, 0.82 + (waterRise * 0.035));
      map.setPaintProperty(LAYERS.WATER_POLY_FILL, 'fill-opacity', polyOpacity);
      map.setPaintProperty(
        LAYERS.WATER_POLY_FILL,
        'fill-color',
        waterRise >= 2.5 ? '#1d4ed8' : '#0284c7'
      );
    }

    // Tự động mở rộng vùng ngập HEC-RAS khi có bão lũ tương lai
    if (map.getLayer(LAYERS.FLOOD_FILL)) {
      if (timelineHour !== undefined && timelineHour >= 6) {
        const floodOpacity = Math.min(0.92, 0.45 + (waterRise / 4.2) * 0.45);
        map.setPaintProperty(LAYERS.FLOOD_FILL, 'fill-opacity', floodOpacity);
      }
    }
  }, [map, isMapLoaded, timelineHour]);

  return null;
};

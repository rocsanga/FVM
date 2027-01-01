/**
 * src/map/controllers/urbanBuilding3DController.ts
 * Bộ điều khiển MapLibre 3D cho phân hệ độc lập: Mô Hình Nhà 3D & Mực Nước Ngập Dân Sinh
 *
 * Kiến trúc GPU-first (60 FPS):
 * - Dựng khối 3D tòa nhà (fill-extrusion) theo cao độ tương đối so với zone.baseElevationM.
 * - Dựng mặt nước 3D bán trong suốt (fill-extrusion) nâng hạ mượt theo mực nước WSE.
 * - Cập nhật màu sắc trạng thái ngập của toàn bộ tòa nhà bằng biểu thức GPU setPaintProperty
 *   (KHÔNG nạp lại GeoJSON khi người dân kéo thanh trượt mực nước).
 */

import type {
  ExpressionSpecification,
  GeoJSONSource,
  Map as MapLibreMap,
  StyleSpecification,
} from 'maplibre-gl';
import { getLocalGlyphsUrl } from './basemapController';
import type {
  UrbanBuildingsFeatureCollection,
  UrbanZoneMetadata,
} from '../../types/urbanFlood.types';

export type UrbanBasemapTheme = 'satellite' | 'dark_urban';
export type UrbanCameraPreset = 'overview' | 'street' | 'topdown';

export const URBAN_SOURCES = {
  BUILDINGS: 'urban-buildings-source',
  WATER_PLANE: 'urban-water-plane-source',
  ZONE_BOUNDARY: 'urban-zone-boundary-source',
  USER_GPS: 'urban-user-gps-source',
  SHELTERS: 'urban-shelters-source',
} as const;

export const URBAN_LAYERS = {
  SATELLITE_BG: 'urban-satellite-bg',
  DARK_OVERLAY: 'urban-dark-overlay',
  ZONE_OUTLINE: 'urban-zone-outline',
  BUILDINGS_FOOTPRINT: 'urban-buildings-footprint',
  BUILDINGS_3D: 'urban-buildings-3d',
  BUILDINGS_SELECTED_3D: 'urban-buildings-selected-3d',
  WATER_3D: 'urban-flood-water-3d',
  USER_GPS_HALO: 'urban-user-gps-halo',
  USER_GPS_DOT: 'urban-user-gps-dot',
  SHELTER_POINTS: 'urban-shelter-points',
  SHELTER_LABELS: 'urban-shelter-labels',
} as const;

export function createUrbanBaseMapStyle(theme: UrbanBasemapTheme = 'satellite'): StyleSpecification {
  return {
    version: 8,
    glyphs: getLocalGlyphsUrl(),
    light: {
      anchor: 'viewport',
      color: '#ffffff',
      intensity: 0.45,
      position: [1.5, 210, 42],
    },
    sources: {
      'urban-esri-satellite': {
        type: 'raster',
        tiles: [
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        ],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© Esri, OpenStreetMap (ODbL), FABDEM v1.2',
      },
    },
    layers: [
      {
        id: 'urban-bg-color',
        type: 'background',
        paint: {
          'background-color': '#0b1220',
        },
      },
      {
        id: URBAN_LAYERS.SATELLITE_BG,
        type: 'raster',
        source: 'urban-esri-satellite',
        paint: {
          'raster-opacity': theme === 'dark_urban' ? 0.28 : 0.92,
          'raster-saturation': theme === 'dark_urban' ? -0.75 : -0.1,
          'raster-brightness-max': theme === 'dark_urban' ? 0.52 : 0.95,
        },
      },
    ],
  };
}

export function buildBuildingColorExpression(waterElevationM: number): ExpressionSpecification {
  const depthExpr: ExpressionSpecification = ['-', waterElevationM, ['get', 'ground_elev_m']];

  return [
    'case',
    ['>', depthExpr, 2.8],
    '#c084fc', // Ngập mái cấp 4 / chạm tầng 2
    ['>', depthExpr, 1.2],
    '#ef4444', // Ngập sâu tầng 1
    ['>', depthExpr, 0.4],
    '#fb923c', // Ngập tầng trệt
    ['>', depthExpr, 0.05],
    '#facc15', // Ngập mặt đường / sân
    // Trạng thái khô ráo: phân màu kiến trúc nhẹ theo loại công trình
    [
      'match',
      ['get', 'category'],
      'hospital',
      '#fda4af',
      'school',
      '#7dd3fc',
      'public',
      '#93c5fd',
      'apartments',
      '#cbd5e1',
      'commercial',
      '#bae6fd',
      'industrial',
      '#94a3b8',
      '#e2e8f0',
    ],
  ];
}

function buildWaterColorForHeight(relativeWaterHeightM: number): string {
  if (relativeWaterHeightM <= 0.6) return '#38bdf8';
  if (relativeWaterHeightM <= 1.8) return '#0284c7';
  if (relativeWaterHeightM <= 3.2) return '#0369a1';
  return '#1d4ed8';
}

function createBoundsPolygonFeature(bounds: [number, number, number, number], padDeg = 0) {
  const [w, s, e, n] = bounds;
  return {
    type: 'FeatureCollection' as const,
    features: [
      {
        type: 'Feature' as const,
        properties: {},
        geometry: {
          type: 'Polygon' as const,
          coordinates: [
            [
              [w - padDeg, s - padDeg],
              [e + padDeg, s - padDeg],
              [e + padDeg, n + padDeg],
              [w - padDeg, n + padDeg],
              [w - padDeg, s - padDeg],
            ],
          ],
        },
      },
    ],
  };
}

export class UrbanBuilding3DController {
  public static setBasemapTheme(map: MapLibreMap, theme: UrbanBasemapTheme): void {
    if (!map.getLayer(URBAN_LAYERS.SATELLITE_BG)) return;
    map.setPaintProperty(
      URBAN_LAYERS.SATELLITE_BG,
      'raster-opacity',
      theme === 'dark_urban' ? 0.28 : 0.92
    );
    map.setPaintProperty(
      URBAN_LAYERS.SATELLITE_BG,
      'raster-saturation',
      theme === 'dark_urban' ? -0.75 : -0.1
    );
    map.setPaintProperty(
      URBAN_LAYERS.SATELLITE_BG,
      'raster-brightness-max',
      theme === 'dark_urban' ? 0.52 : 0.95
    );
  }

  public static mountZoneData(
    map: MapLibreMap,
    zone: UrbanZoneMetadata,
    buildings: UrbanBuildingsFeatureCollection,
    waterElevationM: number,
    selectedBuildingId: string | null = null
  ): void {
    const boundaryGeoJson = createBoundsPolygonFeature(zone.bounds, 0.001);
    const waterGeoJson = createBoundsPolygonFeature(zone.bounds, 0.003);

    const existingZoneSrc = map.getSource(URBAN_SOURCES.ZONE_BOUNDARY) as
      | GeoJSONSource
      | undefined;
    if (existingZoneSrc) {
      existingZoneSrc.setData(boundaryGeoJson);
    } else {
      map.addSource(URBAN_SOURCES.ZONE_BOUNDARY, {
        type: 'geojson',
        data: boundaryGeoJson,
      });
    }

    const existingBldSrc = map.getSource(URBAN_SOURCES.BUILDINGS) as
      | GeoJSONSource
      | undefined;
    if (existingBldSrc) {
      existingBldSrc.setData(buildings as GeoJSON.FeatureCollection);
    } else {
      map.addSource(URBAN_SOURCES.BUILDINGS, {
        type: 'geojson',
        data: buildings as GeoJSON.FeatureCollection,
        buffer: 64,
        maxzoom: 17,
      });
    }

    const existingWaterSrc = map.getSource(URBAN_SOURCES.WATER_PLANE) as
      | GeoJSONSource
      | undefined;
    if (existingWaterSrc) {
      existingWaterSrc.setData(waterGeoJson);
    } else {
      map.addSource(URBAN_SOURCES.WATER_PLANE, {
        type: 'geojson',
        data: waterGeoJson,
      });
    }

    if (!map.getLayer(URBAN_LAYERS.ZONE_OUTLINE)) {
      map.addLayer({
        id: URBAN_LAYERS.ZONE_OUTLINE,
        type: 'line',
        source: URBAN_SOURCES.ZONE_BOUNDARY,
        paint: {
          'line-color': '#f59e0b',
          'line-width': 2,
          'line-dasharray': [4, 3],
          'line-opacity': 0.75,
        },
      });
    }

    if (!map.getLayer(URBAN_LAYERS.BUILDINGS_FOOTPRINT)) {
      map.addLayer({
        id: URBAN_LAYERS.BUILDINGS_FOOTPRINT,
        type: 'line',
        source: URBAN_SOURCES.BUILDINGS,
        minzoom: 15.2,
        paint: {
          'line-color': '#0f172a',
          'line-width': 0.65,
          'line-opacity': 0.45,
        },
      });
    }

    if (!map.getLayer(URBAN_LAYERS.BUILDINGS_3D)) {
      map.addLayer({
        id: URBAN_LAYERS.BUILDINGS_3D,
        type: 'fill-extrusion',
        source: URBAN_SOURCES.BUILDINGS,
        paint: {
          'fill-extrusion-color': buildBuildingColorExpression(waterElevationM),
          'fill-extrusion-base': ['coalesce', ['get', 'base_rel_m'], 0],
          'fill-extrusion-height': ['coalesce', ['get', 'top_rel_m'], ['get', 'height_m'], 5],
          'fill-extrusion-opacity': 0.94,
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }

    if (!map.getLayer(URBAN_LAYERS.BUILDINGS_SELECTED_3D)) {
      map.addLayer({
        id: URBAN_LAYERS.BUILDINGS_SELECTED_3D,
        type: 'fill-extrusion',
        source: URBAN_SOURCES.BUILDINGS,
        filter: ['==', ['get', 'id'], selectedBuildingId ?? '__none__'],
        paint: {
          'fill-extrusion-color': '#22d3ee',
          'fill-extrusion-base': ['coalesce', ['get', 'base_rel_m'], 0],
          'fill-extrusion-height': [
            '+',
            ['coalesce', ['get', 'top_rel_m'], ['get', 'height_m'], 5],
            0.35,
          ],
          'fill-extrusion-opacity': 0.98,
          'fill-extrusion-vertical-gradient': true,
        },
      });
    }

    const relWaterH = Math.max(0, Number((waterElevationM - zone.baseElevationM).toFixed(2)));
    if (!map.getLayer(URBAN_LAYERS.WATER_3D)) {
      map.addLayer({
        id: URBAN_LAYERS.WATER_3D,
        type: 'fill-extrusion',
        source: URBAN_SOURCES.WATER_PLANE,
        paint: {
          'fill-extrusion-color': buildWaterColorForHeight(relWaterH),
          'fill-extrusion-base': 0,
          'fill-extrusion-height': relWaterH,
          'fill-extrusion-opacity': relWaterH > 0.05 ? 0.54 : 0,
          'fill-extrusion-vertical-gradient': false,
        },
      });
    }

    this.updateWaterLevel(map, zone.baseElevationM, waterElevationM);
    this.setSelectedBuilding(map, selectedBuildingId);
  }

  public static updateWaterLevel(
    map: MapLibreMap,
    zoneBaseElevationM: number,
    waterElevationM: number
  ): void {
    const relWaterH = Math.max(0, Number((waterElevationM - zoneBaseElevationM).toFixed(2)));

    if (map.getLayer(URBAN_LAYERS.BUILDINGS_3D)) {
      map.setPaintProperty(
        URBAN_LAYERS.BUILDINGS_3D,
        'fill-extrusion-color',
        buildBuildingColorExpression(waterElevationM)
      );
    }

    if (map.getLayer(URBAN_LAYERS.WATER_3D)) {
      map.setPaintProperty(URBAN_LAYERS.WATER_3D, 'fill-extrusion-height', relWaterH);
      map.setPaintProperty(
        URBAN_LAYERS.WATER_3D,
        'fill-extrusion-opacity',
        relWaterH > 0.05 ? 0.54 : 0
      );
      map.setPaintProperty(
        URBAN_LAYERS.WATER_3D,
        'fill-extrusion-color',
        buildWaterColorForHeight(relWaterH)
      );
    }
  }

  public static setSelectedBuilding(map: MapLibreMap, buildingId: string | null): void {
    if (!map.getLayer(URBAN_LAYERS.BUILDINGS_SELECTED_3D)) return;
    map.setFilter(URBAN_LAYERS.BUILDINGS_SELECTED_3D, [
      '==',
      ['get', 'id'],
      buildingId ?? '__none__',
    ]);
  }

  public static setUserGpsPoint(map: MapLibreMap, coords: [number, number] | null): void {
    const fc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: coords
        ? [
            {
              type: 'Feature',
              properties: {},
              geometry: { type: 'Point', coordinates: coords },
            },
          ]
        : [],
    };
    const existing = map.getSource(URBAN_SOURCES.USER_GPS) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(fc);
    } else {
      map.addSource(URBAN_SOURCES.USER_GPS, { type: 'geojson', data: fc });
    }
    if (!map.getLayer(URBAN_LAYERS.USER_GPS_HALO)) {
      map.addLayer({
        id: URBAN_LAYERS.USER_GPS_HALO,
        type: 'circle',
        source: URBAN_SOURCES.USER_GPS,
        paint: {
          'circle-radius': 14,
          'circle-color': '#38bdf8',
          'circle-opacity': 0.3,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#7dd3fc',
        },
      });
    }
    if (!map.getLayer(URBAN_LAYERS.USER_GPS_DOT)) {
      map.addLayer({
        id: URBAN_LAYERS.USER_GPS_DOT,
        type: 'circle',
        source: URBAN_SOURCES.USER_GPS,
        paint: {
          'circle-radius': 6,
          'circle-color': '#0ea5e9',
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
        },
      });
    }
  }

  public static setEvacuationShelters(
    map: MapLibreMap,
    shelters: ReadonlyArray<{ id: string; name: string; coords: [number, number] }>
  ): void {
    const fc: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: shelters.map((s) => ({
        type: 'Feature',
        properties: { id: s.id, name: s.name },
        geometry: { type: 'Point', coordinates: s.coords },
      })),
    };
    const existing = map.getSource(URBAN_SOURCES.SHELTERS) as GeoJSONSource | undefined;
    if (existing) {
      existing.setData(fc);
    } else {
      map.addSource(URBAN_SOURCES.SHELTERS, { type: 'geojson', data: fc });
    }
    if (!map.getLayer(URBAN_LAYERS.SHELTER_POINTS)) {
      map.addLayer({
        id: URBAN_LAYERS.SHELTER_POINTS,
        type: 'circle',
        source: URBAN_SOURCES.SHELTERS,
        paint: {
          'circle-radius': 7,
          'circle-color': '#10b981',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ecfdf5',
        },
      });
    }
    if (!map.getLayer(URBAN_LAYERS.SHELTER_LABELS)) {
      map.addLayer({
        id: URBAN_LAYERS.SHELTER_LABELS,
        type: 'symbol',
        source: URBAN_SOURCES.SHELTERS,
        layout: {
          'text-field': ['concat', '🛡️ ', ['get', 'name']],
          'text-size': 11,
          'text-offset': [0, 1.3],
          'text-anchor': 'top',
          'text-font': ['Noto Sans Bold'],
        },
        paint: {
          'text-color': '#a7f3d0',
          'text-halo-color': '#022c22',
          'text-halo-width': 1.5,
        },
      });
    }
  }

  public static applyCameraPreset(
    map: MapLibreMap,
    zone: UrbanZoneMetadata,
    preset: UrbanCameraPreset,
    focusCenter?: [number, number]
  ): void {
    const center = focusCenter ?? zone.center;
    if (preset === 'street') {
      map.easeTo({
        center,
        zoom: 17.5,
        pitch: 72,
        duration: 650,
      });
    } else if (preset === 'topdown') {
      map.easeTo({
        center,
        zoom: 15.5,
        pitch: 0,
        bearing: 0,
        duration: 650,
      });
    } else {
      map.easeTo({
        center,
        zoom: zone.defaultZoom,
        pitch: zone.defaultPitch,
        bearing: zone.defaultBearing,
        duration: 750,
      });
    }
  }
}

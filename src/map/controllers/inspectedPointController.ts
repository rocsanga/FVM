/**
 * src/map/controllers/inspectedPointController.ts
 * Điều Khiển Điểm Ghim Kiểm Tra Khi Người Dùng Nhấn Đúp Chuột Trên Bản Đồ 3D
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type { PointFloodStatusCode } from '../../services/pointLocationInspectorService';

export const INSPECTED_POINT_SOURCE_ID = 'fvm-inspected-point-src';

export const INSPECTED_POINT_LAYERS = {
  HALO: 'fvm-inspected-point-halo',
  RING: 'fvm-inspected-point-ring',
  DOT: 'fvm-inspected-point-dot',
} as const;

const STATUS_PALETTE: Record<PointFloodStatusCode, { dot: string; halo: string }> = {
  flooded: { dot: '#ef4444', halo: 'rgba(239, 68, 68, 0.45)' },
  dry: { dot: '#10b981', halo: 'rgba(16, 185, 129, 0.35)' },
  unfloodable: { dot: '#6366f1', halo: 'rgba(99, 102, 241, 0.35)' },
  river: { dot: '#0ea5e9', halo: 'rgba(14, 165, 233, 0.4)' },
  lake: { dot: '#06b6d4', halo: 'rgba(6, 182, 212, 0.4)' },
  ocean: { dot: '#3b82f6', halo: 'rgba(59, 130, 246, 0.35)' },
  outside: { dot: '#8b5cf6', halo: 'rgba(139, 92, 246, 0.35)' },
};

export function buildInspectedPointFeatureCollection(
  lon: number | null,
  lat: number | null,
  status: PointFloodStatusCode = 'dry'
): GeoJSON.FeatureCollection {
  if (lon === null || lat === null || !Number.isFinite(lon) || !Number.isFinite(lat)) {
    return { type: 'FeatureCollection', features: [] };
  }
  const palette = STATUS_PALETTE[status] ?? STATUS_PALETTE.dry;
  return {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [lon, lat],
        },
        properties: {
          dotColor: palette.dot,
          haloColor: palette.halo,
          status,
        },
      },
    ],
  };
}

export class InspectedPointController {
  private static lastPointKeyByMap = new WeakMap<MapLibreMap, string>();

  public static setupLayers(map: MapLibreMap): void {
    if (!map || !map.style) return;

    if (!map.getSource(INSPECTED_POINT_SOURCE_ID)) {
      this.lastPointKeyByMap.delete(map);
      map.addSource(INSPECTED_POINT_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    if (!map.getLayer(INSPECTED_POINT_LAYERS.HALO)) {
      map.addLayer({
        id: INSPECTED_POINT_LAYERS.HALO,
        type: 'circle',
        source: INSPECTED_POINT_SOURCE_ID,
        paint: {
          'circle-radius': 20,
          'circle-color': ['coalesce', ['get', 'haloColor'], 'rgba(16, 185, 129, 0.35)'],
          'circle-blur': 0.55,
          'circle-pitch-alignment': 'map',
        },
      });
    }

    if (!map.getLayer(INSPECTED_POINT_LAYERS.RING)) {
      map.addLayer({
        id: INSPECTED_POINT_LAYERS.RING,
        type: 'circle',
        source: INSPECTED_POINT_SOURCE_ID,
        paint: {
          'circle-radius': 11,
          'circle-color': 'rgba(15, 23, 42, 0.25)',
          'circle-stroke-width': 2,
          'circle-stroke-color': ['coalesce', ['get', 'dotColor'], '#10b981'],
          'circle-pitch-alignment': 'map',
        },
      });
    }

    if (!map.getLayer(INSPECTED_POINT_LAYERS.DOT)) {
      map.addLayer({
        id: INSPECTED_POINT_LAYERS.DOT,
        type: 'circle',
        source: INSPECTED_POINT_SOURCE_ID,
        paint: {
          'circle-radius': 6,
          'circle-color': ['coalesce', ['get', 'dotColor'], '#10b981'],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
          'circle-pitch-alignment': 'map',
        },
      });
    }
  }

  public static updatePoint(
    map: MapLibreMap,
    lon: number | null,
    lat: number | null,
    status: PointFloodStatusCode = 'dry'
  ): void {
    if (!map || !map.style) return;
    const key = lon === null || lat === null ? 'empty' : `${lon}|${lat}|${status}`;
    if (this.lastPointKeyByMap.get(map) === key && map.getSource(INSPECTED_POINT_SOURCE_ID)) {
      return;
    }
    if (!map.getSource(INSPECTED_POINT_SOURCE_ID)) {
      this.setupLayers(map);
    }
    const src = map.getSource(INSPECTED_POINT_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (src && typeof src.setData === 'function') {
      this.lastPointKeyByMap.set(map, key);
      src.setData(buildInspectedPointFeatureCollection(lon, lat, status));
    }
  }

  public static cleanup(map: MapLibreMap): void {
    if (!map || !map.style) return;
    this.lastPointKeyByMap.delete(map);
    for (const layerId of Object.values(INSPECTED_POINT_LAYERS)) {
      if (map.getLayer(layerId)) {
        map.removeLayer(layerId);
      }
    }
    if (map.getSource(INSPECTED_POINT_SOURCE_ID)) {
      map.removeSource(INSPECTED_POINT_SOURCE_ID);
    }
  }
}

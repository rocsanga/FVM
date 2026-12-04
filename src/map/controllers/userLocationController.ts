/**
 * src/map/controllers/userLocationController.ts
 * Điều Khiển Lớp Vị Trí Người Dùng 3D trên MapLibre GL JS
 *
 * Hiển thị:
 * - Dấu chấm định vị trung tâm (`user-loc-dot`) + hào quang (`user-loc-pulse-halo`) nổi trên mặt nước 3D
 * - Đĩa & đường viền bán kính khảo sát ngập lụt (`500m / 1km / 3km`)
 * - Vòng sai số thực tế của GPS (nếu thiết bị trả về sai số >= 40m)
 * - Mũi tên hướng gió xoay theo `windDirectionDeg`
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type {
  InspectionRadiusMeters,
  NearbyFloodSummary,
  PointWeatherWindSummary,
  UserLocationPoint,
} from '../../types/location.types';

export const USER_LOCATION_SOURCE_ID = 'fvm-user-location-src';
export const USER_LOCATION_WIND_ICON_ID = 'fvm-user-wind-arrow-icon';

export const USER_LOCATION_LAYERS = {
  RADIUS_FILL: 'user-loc-radius-fill',
  RADIUS_LINE: 'user-loc-radius-line',
  ACCURACY_FILL: 'user-loc-accuracy-fill',
  ACCURACY_LINE: 'user-loc-accuracy-line',
  PULSE_HALO: 'user-loc-pulse-halo',
  DOT: 'user-loc-dot',
  WIND_ARROW: 'user-loc-wind-arrow',
} as const;

export type UserFloodVisualState = 'safe' | 'nearby' | 'flooded' | 'outside';

const STATE_COLORS: Record<UserFloodVisualState, { dot: string; halo: string; radiusFill: string; radiusLine: string }> = {
  safe: {
    dot: '#0ea5e9',
    halo: 'rgba(14, 165, 233, 0.35)',
    radiusFill: 'rgba(14, 165, 233, 0.08)',
    radiusLine: '#38bdf8',
  },
  nearby: {
    dot: '#f59e0b',
    halo: 'rgba(245, 158, 11, 0.42)',
    radiusFill: 'rgba(245, 158, 11, 0.11)',
    radiusLine: '#fbbf24',
  },
  flooded: {
    dot: '#ef4444',
    halo: 'rgba(239, 68, 68, 0.50)',
    radiusFill: 'rgba(239, 68, 68, 0.14)',
    radiusLine: '#f87171',
  },
  outside: {
    dot: '#8b5cf6',
    halo: 'rgba(139, 92, 246, 0.35)',
    radiusFill: 'rgba(139, 92, 246, 0.08)',
    radiusLine: '#a78bfa',
  },
};

/**
 * Tạo vòng polygon tọa độ địa lý quanh (lon, lat) với bán kính radiusMeters
 */
export function buildCirclePolygonCoords(
  lon: number,
  lat: number,
  radiusMeters: number,
  steps = 48
): number[][][] {
  const ring: number[][] = [];
  const metersPerDegLat = 111320;
  const metersPerDegLon = Math.max(20000, 111320 * Math.cos((lat * Math.PI) / 180));
  const dLat = radiusMeters / metersPerDegLat;
  const dLon = radiusMeters / metersPerDegLon;

  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    ring.push([lon + Math.cos(theta) * dLon, lat + Math.sin(theta) * dLat]);
  }
  return [ring];
}

export function resolveFloodVisualState(
  loc: UserLocationPoint,
  floodSummary: NearbyFloodSummary | null
): UserFloodVisualState {
  if (!loc.isInsideStudyDomain) return 'outside';
  if (!floodSummary) return 'safe';
  if (floodSummary.atPoint.status !== 'dry') return 'flooded';
  if (floodSummary.around.floodedCellsCount > 0) return 'nearby';
  return 'safe';
}

export function buildUserLocationFeatureCollection(
  loc: UserLocationPoint | null,
  radiusMeters: InspectionRadiusMeters,
  floodSummary: NearbyFloodSummary | null,
  weather: PointWeatherWindSummary | null
): GeoJSON.FeatureCollection {
  if (!loc) {
    return { type: 'FeatureCollection', features: [] };
  }

  const visualState = resolveFloodVisualState(loc, floodSummary);
  const palette = STATE_COLORS[visualState];
  // Quy đổi hướng gió thổi tới = góc nguồn gió + 180°
  const windFlowRotateDeg = weather ? (weather.windDirectionDeg + 180) % 360 : 0;

  const features: GeoJSON.Feature[] = [];

  if (loc.isInsideStudyDomain) {
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: buildCirclePolygonCoords(loc.lon, loc.lat, radiusMeters, 56),
      },
      properties: {
        kind: 'inspection_radius',
        radiusFill: palette.radiusFill,
        radiusLine: palette.radiusLine,
      },
    });
  }

  // Chỉ hiển thị vòng sai số khi sai số đủ lớn để nhìn thấy (VD: >= 40m)
  if (loc.accuracyMeters >= 40) {
    const clampedAccuracy = Math.min(10000, loc.accuracyMeters);
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Polygon',
        coordinates: buildCirclePolygonCoords(loc.lon, loc.lat, clampedAccuracy, 48),
      },
      properties: {
        kind: 'accuracy_ring',
      },
    });
  }

  features.push({
    type: 'Feature',
    geometry: {
      type: 'Point',
      coordinates: [loc.lon, loc.lat],
    },
    properties: {
      kind: 'user_point',
      dotColor: palette.dot,
      haloColor: palette.halo,
      windFlowRotateDeg,
      hasWind: weather ? 1 : 0,
      source: loc.source,
    },
  });

  return {
    type: 'FeatureCollection',
    features,
  };
}

export class UserLocationController {
  private static registeredEvents = new WeakMap<MapLibreMap, () => void>();

  private static ensureWindArrowImage(map: MapLibreMap): void {
    if (typeof document === 'undefined' || map.hasImage(USER_LOCATION_WIND_ICON_ID)) return;

    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Vẽ mũi tên hướng lên (0° = Bắc) lệch lên phía rìa ngoài vòng chấm
    ctx.clearRect(0, 0, size, size);
    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(0, -21);
    ctx.lineTo(6, -9);
    ctx.lineTo(2, -11);
    ctx.lineTo(-2, -11);
    ctx.lineTo(-6, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const imageData = ctx.getImageData(0, 0, size, size);
    if (!map.hasImage(USER_LOCATION_WIND_ICON_ID)) {
      map.addImage(USER_LOCATION_WIND_ICON_ID, imageData, { pixelRatio: 2 });
    }
  }

  private static resolveBeforeLabelId(map: MapLibreMap): string | undefined {
    const labelCandidates = ['hydrology-label-layer', 'fvm-hydro-river-label', 'fvm-hydro-water-poly-label'];
    for (const id of labelCandidates) {
      if (map.getLayer(id)) return id;
    }
    return undefined;
  }

  /**
   * Bảo đảm các lớp vị trí người dùng nằm nổi trên bề mặt nước 3D nhưng dưới chữ nhãn bản đồ
   */
  public static ensureLayerOrdering(map: MapLibreMap): void {
    if (!map || !map.style) return;
    const beforeId = this.resolveBeforeLabelId(map);
    const orderedIds = [
      USER_LOCATION_LAYERS.RADIUS_FILL,
      USER_LOCATION_LAYERS.RADIUS_LINE,
      USER_LOCATION_LAYERS.ACCURACY_FILL,
      USER_LOCATION_LAYERS.ACCURACY_LINE,
      USER_LOCATION_LAYERS.PULSE_HALO,
      USER_LOCATION_LAYERS.DOT,
      USER_LOCATION_LAYERS.WIND_ARROW,
    ];
    for (const id of orderedIds) {
      if (map.getLayer(id)) {
        try {
          map.moveLayer(id, beforeId);
        } catch {
          // Bỏ qua nếu style chưa sẵn sàng
        }
      }
    }
  }

  public static setupLayers(
    map: MapLibreMap,
    options: { onDotClick?: () => void } = {}
  ): void {
    if (!map || !map.style) return;

    this.ensureWindArrowImage(map);

    if (!map.getSource(USER_LOCATION_SOURCE_ID)) {
      map.addSource(USER_LOCATION_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    const beforeId = this.resolveBeforeLabelId(map);

    if (!map.getLayer(USER_LOCATION_LAYERS.RADIUS_FILL)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.RADIUS_FILL,
          type: 'fill',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'inspection_radius'],
          paint: {
            'fill-color': ['coalesce', ['get', 'radiusFill'], 'rgba(14,165,233,0.08)'],
            'fill-opacity': 1,
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.RADIUS_LINE)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.RADIUS_LINE,
          type: 'line',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'inspection_radius'],
          paint: {
            'line-color': ['coalesce', ['get', 'radiusLine'], '#38bdf8'],
            'line-width': 1.8,
            'line-dasharray': [3, 2],
            'line-opacity': 0.85,
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.ACCURACY_FILL)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.ACCURACY_FILL,
          type: 'fill',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'accuracy_ring'],
          paint: {
            'fill-color': '#94a3b8',
            'fill-opacity': 0.08,
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.ACCURACY_LINE)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.ACCURACY_LINE,
          type: 'line',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'accuracy_ring'],
          paint: {
            'line-color': '#94a3b8',
            'line-width': 1.2,
            'line-dasharray': [2, 3],
            'line-opacity': 0.55,
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.PULSE_HALO)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.PULSE_HALO,
          type: 'circle',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'user_point'],
          paint: {
            'circle-radius': 18,
            'circle-color': ['coalesce', ['get', 'haloColor'], 'rgba(14,165,233,0.35)'],
            'circle-blur': 0.35,
            'circle-pitch-alignment': 'viewport',
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.DOT)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.DOT,
          type: 'circle',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['==', ['get', 'kind'], 'user_point'],
          paint: {
            'circle-radius': 7.5,
            'circle-color': ['coalesce', ['get', 'dotColor'], '#0ea5e9'],
            'circle-stroke-width': 2.8,
            'circle-stroke-color': '#ffffff',
            'circle-pitch-alignment': 'viewport',
          },
        },
        beforeId
      );
    }

    if (!map.getLayer(USER_LOCATION_LAYERS.WIND_ARROW)) {
      map.addLayer(
        {
          id: USER_LOCATION_LAYERS.WIND_ARROW,
          type: 'symbol',
          source: USER_LOCATION_SOURCE_ID,
          filter: ['all', ['==', ['get', 'kind'], 'user_point'], ['==', ['get', 'hasWind'], 1]],
          layout: {
            'icon-image': USER_LOCATION_WIND_ICON_ID,
            'icon-size': 0.9,
            'icon-rotate': ['get', 'windFlowRotateDeg'],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        },
        beforeId
      );
    }

    this.bindEvents(map, options.onDotClick);
  }

  private static bindEvents(map: MapLibreMap, onDotClick?: () => void): void {
    const prevCleanup = this.registeredEvents.get(map);
    if (prevCleanup) prevCleanup();

    const handleDotClick = () => {
      onDotClick?.();
    };
    const handleMouseEnter = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const handleMouseLeave = () => {
      map.getCanvas().style.cursor = '';
    };

    map.on('click', USER_LOCATION_LAYERS.DOT, handleDotClick);
    map.on('click', USER_LOCATION_LAYERS.PULSE_HALO, handleDotClick);
    map.on('mouseenter', USER_LOCATION_LAYERS.DOT, handleMouseEnter);
    map.on('mouseleave', USER_LOCATION_LAYERS.DOT, handleMouseLeave);

    this.registeredEvents.set(map, () => {
      map.off('click', USER_LOCATION_LAYERS.DOT, handleDotClick);
      map.off('click', USER_LOCATION_LAYERS.PULSE_HALO, handleDotClick);
      map.off('mouseenter', USER_LOCATION_LAYERS.DOT, handleMouseEnter);
      map.off('mouseleave', USER_LOCATION_LAYERS.DOT, handleMouseLeave);
    });
  }

  public static updateData(
    map: MapLibreMap,
    params: {
      location: UserLocationPoint | null;
      visible: boolean;
      radiusMeters: InspectionRadiusMeters;
      floodSummary: NearbyFloodSummary | null;
      weather: PointWeatherWindSummary | null;
    }
  ): void {
    if (!map || !map.style) return;

    const visibility = params.visible && params.location ? 'visible' : 'none';
    for (const layerId of Object.values(USER_LOCATION_LAYERS)) {
      if (map.getLayer(layerId)) {
        map.setLayoutProperty(layerId, 'visibility', visibility);
      }
    }

    const src = map.getSource(USER_LOCATION_SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    if (src) {
      const fc = buildUserLocationFeatureCollection(
        params.visible ? params.location : null,
        params.radiusMeters,
        params.floodSummary,
        params.weather
      );
      src.setData(fc);
    }

    this.ensureLayerOrdering(map);
  }

  public static cleanup(map: MapLibreMap): void {
    const cleanupEvents = this.registeredEvents.get(map);
    if (cleanupEvents) {
      cleanupEvents();
      this.registeredEvents.delete(map);
    }
  }
}

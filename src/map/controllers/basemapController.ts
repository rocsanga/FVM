/**
 * src/map/controllers/basemapController.ts
 * Điều Khiển 3 Chế Độ Bản Đồ Nền 3D (Zero-Reload Style Architecture) & Giới Hạn Zoom
 *
 * Hỗ trợ chuyển đổi tức thời giữa 3 phong cách mà KHÔNG gọi map.setStyle():
 * - 'satellite': Vệ tinh 3D chân thực (ESRI World Imagery + Hillshade nhẹ)
 * - 'hypsometric': Địa hình phân tầng cao độ liên tục (MapLibre color-relief + multidirectional hillshade)
 * - 'dark_urban': Đô thị nền tối đơn sắc trên GPU (không tải thêm tile, tối ưu tương phản mặt nước lũ)
 */

import type { Map as MapLibreMap, SkySpecification, StyleSpecification } from 'maplibre-gl';
import type { HillshadeSettings } from '../../components/HillshadeTerrainLayer';

export type BasemapMode = 'satellite' | 'hypsometric' | 'dark_urban';

export const CAMERA_ZOOM_LIMITS = {
  MIN: 7.5,
  MAX: 14.5,
  USER_LOCATION_FLY_MAX: 14.3,
} as const;

export const MAPLIBRE_SMOOTH_PERF_OPTIONS = {
  minZoom: CAMERA_ZOOM_LIMITS.MIN,
  maxZoom: CAMERA_ZOOM_LIMITS.MAX,
  maxPitch: 85,
  maxTileCacheSize: 256,
  maxTileCacheZoomLevels: 6,
  fadeDuration: 150,
  cancelPendingTileRequestsWhileZooming: true,
} as const;

export const BASEMAP_SOURCE_IDS = {
  SATELLITE: 'basemap-source',
  TERRAIN: 'terrain-source',
} as const;

export const BASEMAP_LAYER_IDS = {
  BACKGROUND: 'fvm-background-layer',
  SATELLITE: 'basemap-layer',
  HYPSOMETRIC: 'hypsometric-relief-layer',
  HILLSHADE: 'hillshade-layer',
} as const;

/**
 * Kẹp giá trị zoom trong khoảng an toàn [MIN, MAX] để giữ độ nét cho lưới thủy văn 92.77m & DEM ~30m
 */
export function clampMapZoom(zoom: number): number {
  if (!Number.isFinite(zoom)) return CAMERA_ZOOM_LIMITS.MIN;
  return Math.min(CAMERA_ZOOM_LIMITS.MAX, Math.max(CAMERA_ZOOM_LIMITS.MIN, zoom));
}

/**
 * Thang màu địa hình Hypsometric liên tục theo độ cao thực tế (Khánh Hòa - Ninh Thuận)
 */
export const HYPSOMETRIC_COLOR_RAMP: any = [
  'interpolate',
  ['linear'],
  ['elevation'],
  -30, '#0a2d4d',
  -2, '#0e4a6f',
  0, '#15678a',
  0.5, '#8aa852',
  12, '#b9c658',
  45, '#d8be4f',
  120, '#df9a3c',
  320, '#d86e2b',
  750, '#be4328',
  1400, '#962822',
  2300, '#6c1718',
];

const SKY_BY_MODE: Record<BasemapMode, SkySpecification> = {
  satellite: {
    'sky-color': '#38bdf8',
    'sky-horizon-blend': 0.6,
    'horizon-color': '#bae6fd',
    'horizon-fog-blend': 0.8,
    'fog-color': '#0f172a',
    'fog-ground-blend': 0.5,
  },
  hypsometric: {
    'sky-color': '#60a5fa',
    'sky-horizon-blend': 0.55,
    'horizon-color': '#fef3c7',
    'horizon-fog-blend': 0.72,
    'fog-color': '#334155',
    'fog-ground-blend': 0.35,
  },
  dark_urban: {
    'sky-color': '#020617',
    'sky-horizon-blend': 0.5,
    'horizon-color': '#1e293b',
    'horizon-fog-blend': 0.85,
    'fog-color': '#020617',
    'fog-ground-blend': 0.65,
  },
};

function getHillshadeConfigForMode(mode: BasemapMode, hs: HillshadeSettings) {
  if (mode === 'hypsometric') {
    return {
      exaggeration: Math.min(1.0, Math.max(0.55, hs.exaggeration * 1.25)),
      shadowColor: '#291c0e',
      highlightColor: '#fffbeb',
    };
  }
  if (mode === 'dark_urban') {
    return {
      exaggeration: Math.min(1.0, Math.max(0.5, hs.exaggeration * 1.1)),
      shadowColor: '#020617',
      highlightColor: '#64748b',
    };
  }
  return {
    exaggeration: hs.exaggeration,
    shadowColor: hs.shadowColor,
    highlightColor: hs.highlightColor,
  };
}

/**
 * Tạo Style hợp nhất chứa sẵn cả 3 chế độ nền để chuyển đổi tức thời không mất layer
 */
export function createUnifiedMapStyle(
  initialMode: BasemapMode,
  hillshade: HillshadeSettings
): StyleSpecification {
  const rasterTileUrl =
    'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
  const isDark = initialMode === 'dark_urban';
  const isHypso = initialMode === 'hypsometric';
  const hsCfg = getHillshadeConfigForMode(initialMode, hillshade);

  return {
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      [BASEMAP_SOURCE_IDS.SATELLITE]: {
        type: 'raster',
        tiles: [rasterTileUrl],
        tileSize: 256,
        maxzoom: 15,
        attribution: '© Esri, Maxar, Earthstar Geographics',
      },
      [BASEMAP_SOURCE_IDS.TERRAIN]: {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 15,
        encoding: 'terrarium',
      },
    },
    layers: [
      {
        id: BASEMAP_LAYER_IDS.BACKGROUND,
        type: 'background',
        paint: {
          'background-color': isDark ? '#060a14' : isHypso ? '#0b2239' : '#0b1526',
        },
      },
      {
        id: BASEMAP_LAYER_IDS.SATELLITE,
        type: 'raster',
        source: BASEMAP_SOURCE_IDS.SATELLITE,
        minzoom: 0,
        maxzoom: 15,
        layout: {
          visibility: isHypso ? 'none' : 'visible',
        },
        paint: {
          'raster-fade-duration': 180,
          'raster-opacity': 1,
          'raster-saturation': isDark ? -0.96 : 0,
          'raster-contrast': isDark ? 0.42 : 0.04,
          'raster-brightness-min': 0,
          'raster-brightness-max': isDark ? 0.36 : 1,
        },
      },
      {
        id: BASEMAP_LAYER_IDS.HYPSOMETRIC,
        type: 'color-relief',
        source: BASEMAP_SOURCE_IDS.TERRAIN,
        minzoom: 0,
        maxzoom: 15,
        layout: {
          visibility: isHypso ? 'visible' : 'none',
        },
        paint: {
          'color-relief-color': HYPSOMETRIC_COLOR_RAMP,
          'color-relief-opacity': 1,
          'resampling': 'linear',
        },
      },
      {
        id: BASEMAP_LAYER_IDS.HILLSHADE,
        type: 'hillshade',
        source: BASEMAP_SOURCE_IDS.TERRAIN,
        layout: {
          visibility: hillshade.enabled ? 'visible' : 'none',
        },
        paint: {
          'hillshade-method': 'multidirectional',
          'hillshade-exaggeration': hsCfg.exaggeration,
          'hillshade-illumination-direction': hillshade.illuminationDirection,
          'hillshade-shadow-color': hsCfg.shadowColor,
          'hillshade-highlight-color': hsCfg.highlightColor,
        },
      },
    ],
  };
}

/**
 * Chuyển chế độ bản đồ nền tức thời qua visibility/paint, không phá hủy layer & WebGL context
 */
export function applyBasemapModeToMap(
  map: MapLibreMap,
  mode: BasemapMode,
  hillshade: HillshadeSettings
): void {
  if (!map || !map.style) return;

  const isHypso = mode === 'hypsometric';
  const isDark = mode === 'dark_urban';

  if (map.getLayer(BASEMAP_LAYER_IDS.BACKGROUND)) {
    map.setPaintProperty(
      BASEMAP_LAYER_IDS.BACKGROUND,
      'background-color',
      isDark ? '#060a14' : isHypso ? '#0b2239' : '#0b1526'
    );
  }

  if (map.getLayer(BASEMAP_LAYER_IDS.SATELLITE)) {
    map.setLayoutProperty(BASEMAP_LAYER_IDS.SATELLITE, 'visibility', isHypso ? 'none' : 'visible');
    if (!isHypso) {
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-saturation', isDark ? -0.96 : 0);
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-contrast', isDark ? 0.42 : 0.04);
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-brightness-max', isDark ? 0.36 : 1);
    }
  }

  if (map.getLayer(BASEMAP_LAYER_IDS.HYPSOMETRIC)) {
    map.setLayoutProperty(BASEMAP_LAYER_IDS.HYPSOMETRIC, 'visibility', isHypso ? 'visible' : 'none');
  }

  applyHillshadeSettingsToMap(map, hillshade, mode);

  try {
    map.setSky(SKY_BY_MODE[mode]);
  } catch {
    // Bỏ qua nếu style chưa sẵn sàng
  }
}

/**
 * Đồng bộ cài đặt Hillshade hài hòa với chế độ nền hiện hành
 */
export function applyHillshadeSettingsToMap(
  map: MapLibreMap,
  hillshade: HillshadeSettings,
  mode: BasemapMode
): void {
  if (!map || !map.style || !map.getLayer(BASEMAP_LAYER_IDS.HILLSHADE)) return;
  map.setLayoutProperty(
    BASEMAP_LAYER_IDS.HILLSHADE,
    'visibility',
    hillshade.enabled ? 'visible' : 'none'
  );
  if (!hillshade.enabled) return;

  const hsCfg = getHillshadeConfigForMode(mode, hillshade);
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-exaggeration', hsCfg.exaggeration);
  map.setPaintProperty(
    BASEMAP_LAYER_IDS.HILLSHADE,
    'hillshade-illumination-direction',
    hillshade.illuminationDirection
  );
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-shadow-color', hsCfg.shadowColor);
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-highlight-color', hsCfg.highlightColor);
}

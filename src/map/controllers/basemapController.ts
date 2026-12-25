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

export type SatelliteProviderId =
  | 'esri_imagery'
  | 'esri_firefly'
  | 'esri_clarity'
  | 'eox_sentinel2';

/**
 * URL bộ font PBF MapLibre tự lưu trữ trong `public/fonts/` (100% offline, không phụ thuộc demotiles.maplibre.org)
 */
export function getLocalGlyphsUrl(): string {
  if (typeof window !== 'undefined' && window.location?.origin) {
    return `${window.location.origin}/fonts/{fontstack}/{range}.pbf`;
  }
  return '/fonts/{fontstack}/{range}.pbf';
}

export interface SatelliteProviderConfig {
  id: SatelliteProviderId;
  name: string;
  tileUrl: string;
  attribution: string;
  maxzoom: number;
}

export const SATELLITE_PROVIDERS: readonly SatelliteProviderConfig[] = [
  {
    id: 'esri_imagery',
    name: 'ESRI World Imagery',
    tileUrl:
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri, Maxar, Earthstar Geographics',
    maxzoom: 19,
  },
  {
    id: 'esri_firefly',
    name: 'ESRI World Imagery Firefly',
    tileUrl:
      'https://fly.maptiles.arcgis.com/arcgis/rest/services/World_Imagery_Firefly/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri, Maxar, Earthstar Geographics (Firefly)',
    maxzoom: 19,
  },
  {
    id: 'esri_clarity',
    name: 'ESRI Clarity',
    tileUrl:
      'https://clarity.maptiles.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '© Esri Clarity Imagery',
    maxzoom: 19,
  },
  {
    id: 'eox_sentinel2',
    name: 'Sentinel-2 Cloudless',
    tileUrl:
      'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg',
    attribution: '© Sentinel-2 cloudless by EOX',
    maxzoom: 14,
  },
] as const;

export const BASEMAP_ROTATION_INTERVAL_HOURS = 5;
export const BASEMAP_ROTATION_INTERVAL_MS = BASEMAP_ROTATION_INTERVAL_HOURS * 60 * 60 * 1000;
export const SATELLITE_ROTATION_ORDER: readonly SatelliteProviderId[] = SATELLITE_PROVIDERS.map(
  (p) => p.id
);
export const BASEMAP_SCHEDULE_STORAGE_KEY = 'fvm_satellite_auto_rotation_v2';

export interface SatelliteScheduleState {
  providerId: SatelliteProviderId;
  lastChangedAt: number;
  autoRotate: boolean;
}

export function getSatelliteProviderById(id: SatelliteProviderId): SatelliteProviderConfig {
  return SATELLITE_PROVIDERS.find((p) => p.id === id) || SATELLITE_PROVIDERS[0];
}

export function getNextSatelliteProvider(current: SatelliteProviderId): SatelliteProviderId {
  const idx = SATELLITE_ROTATION_ORDER.indexOf(current);
  if (idx === -1) return SATELLITE_ROTATION_ORDER[0];
  return SATELLITE_ROTATION_ORDER[(idx + 1) % SATELLITE_ROTATION_ORDER.length];
}

export function getScheduledSatelliteProvider(timestampMs: number = Date.now()): SatelliteProviderId {
  const slot = Math.floor(Math.max(0, timestampMs) / BASEMAP_ROTATION_INTERVAL_MS);
  return SATELLITE_ROTATION_ORDER[slot % SATELLITE_ROTATION_ORDER.length];
}

export function getMsUntilNextBasemapSwitch(
  lastChangedAtMs: number,
  nowMs: number = Date.now()
): number {
  const elapsed = Math.max(0, nowMs - lastChangedAtMs);
  const remainder = elapsed % BASEMAP_ROTATION_INTERVAL_MS;
  return Math.max(1000, BASEMAP_ROTATION_INTERVAL_MS - remainder);
}

export function saveSatelliteScheduleState(state: SatelliteScheduleState): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(BASEMAP_SCHEDULE_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Bỏ qua nếu trình duyệt chặn localStorage
  }
}

export function resolveSatelliteScheduleState(
  nowMs: number = Date.now()
): SatelliteScheduleState {
  const fallback: SatelliteScheduleState = {
    providerId: getScheduledSatelliteProvider(nowMs),
    lastChangedAt: nowMs - (nowMs % BASEMAP_ROTATION_INTERVAL_MS),
    autoRotate: true,
  };

  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return fallback;
    }
    const raw = window.localStorage.getItem(BASEMAP_SCHEDULE_STORAGE_KEY);
    if (!raw) {
      saveSatelliteScheduleState(fallback);
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<SatelliteScheduleState>;
    const validProvider = SATELLITE_ROTATION_ORDER.includes(parsed.providerId as SatelliteProviderId)
      ? (parsed.providerId as SatelliteProviderId)
      : fallback.providerId;
    const autoRotate = typeof parsed.autoRotate === 'boolean' ? parsed.autoRotate : true;
    const lastChangedAt =
      typeof parsed.lastChangedAt === 'number' && Number.isFinite(parsed.lastChangedAt)
        ? parsed.lastChangedAt
        : fallback.lastChangedAt;

    if (!autoRotate) {
      return { providerId: validProvider, lastChangedAt, autoRotate: false };
    }

    const elapsed = Math.max(0, nowMs - lastChangedAt);
    const steps = Math.floor(elapsed / BASEMAP_ROTATION_INTERVAL_MS);
    if (steps >= 1) {
      const currentIdx = SATELLITE_ROTATION_ORDER.indexOf(validProvider);
      const nextProvider =
        SATELLITE_ROTATION_ORDER[(currentIdx + steps) % SATELLITE_ROTATION_ORDER.length];
      const nextState: SatelliteScheduleState = {
        providerId: nextProvider,
        lastChangedAt: lastChangedAt + steps * BASEMAP_ROTATION_INTERVAL_MS,
        autoRotate: true,
      };
      saveSatelliteScheduleState(nextState);
      return nextState;
    }

    return { providerId: validProvider, lastChangedAt, autoRotate: true };
  } catch {
    return fallback;
  }
}

export const CAMERA_ZOOM_LIMITS = {
  MIN: 7.5,
  MAX: 14.5,
  USER_LOCATION_FLY_MAX: 14.3,
} as const;

export const MAPLIBRE_SMOOTH_PERF_OPTIONS = {
  minZoom: CAMERA_ZOOM_LIMITS.MIN,
  maxZoom: CAMERA_ZOOM_LIMITS.MAX,
  maxPitch: 85,
  maxTileCacheSize: 512,
  maxTileCacheZoomLevels: 6,
  fadeDuration: 0,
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
  // satellite: không dùng sky layer - để MapLibre render nền trong suốt tự nhiên
  satellite: null as unknown as SkySpecification,
  hypsometric: {
    'sky-color': '#2563eb',
    'sky-horizon-blend': 0.1,
    'horizon-color': '#dbeafe',
    'horizon-fog-blend': 0.0,
    'fog-color': '#334155',
    'fog-ground-blend': 0.0,
  },
  dark_urban: {
    'sky-color': '#030712',
    'sky-horizon-blend': 0.08,
    'horizon-color': '#0f172a',
    'horizon-fog-blend': 0.0,
    'fog-color': '#020617',
    'fog-ground-blend': 0.0,
  },
};

function getHillshadeConfigForMode(mode: BasemapMode, hs: HillshadeSettings) {
  if (mode === 'hypsometric') {
    return {
      method: 'multidirectional' as const,
      exaggeration: Math.min(1.0, Math.max(0.55, hs.exaggeration * 1.25)),
      shadowColor: '#291c0e',
      highlightColor: '#fffbeb',
    };
  }
  if (mode === 'dark_urban') {
    return {
      method: 'multidirectional' as const,
      exaggeration: Math.min(1.0, Math.max(0.5, hs.exaggeration * 1.1)),
      shadowColor: '#020617',
      highlightColor: '#64748b',
    };
  }
  // Chế độ 'satellite': Ảnh vệ tinh ESRI đã có màu sắc và bóng đổ tự nhiên.
  // Không dùng multidirectional với shadow xám đục (#475569) để tránh biến nền rừng xanh thành xám xịt.
  // Dùng standard tinh chỉnh nhẹ nhàng, bóng sẫm tự nhiên (#0b1320), exaggeration thấp.
  return {
    method: 'standard' as const,
    exaggeration: Math.min(0.22, Math.max(0.08, hs.exaggeration * 0.35)),
    shadowColor: '#0b1320',
    highlightColor: '#ffffff',
  };
}

/**
 * Tạo Style hợp nhất chứa sẵn cả 3 chế độ nền để chuyển đổi tức thời không mất layer
 */
export function createUnifiedMapStyle(
  initialMode: BasemapMode,
  hillshade: HillshadeSettings,
  initialSatelliteProvider: SatelliteProviderId = 'esri_imagery'
): StyleSpecification {
  const provider = getSatelliteProviderById(initialSatelliteProvider);
  const rasterTileUrl = provider.tileUrl;
  const isDark = initialMode === 'dark_urban';
  const isHypso = initialMode === 'hypsometric';
  const hsCfg = getHillshadeConfigForMode(initialMode, hillshade);

  return {
    version: 8,
    glyphs: getLocalGlyphsUrl(),
    sources: {
      [BASEMAP_SOURCE_IDS.SATELLITE]: {
        type: 'raster',
        tiles: [rasterTileUrl],
        tileSize: 256,
        maxzoom: provider.maxzoom,
        attribution: provider.attribution,
      },
      [BASEMAP_SOURCE_IDS.TERRAIN]: {
        type: 'raster-dem',
        tiles: ['khanhhoa-dem://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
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
        maxzoom: 20,
        layout: {
          visibility: isHypso ? 'none' : 'visible',
        },
        paint: {
          'raster-fade-duration': 0,
          'raster-opacity': 1,
          'raster-saturation': isDark ? -0.96 : 0.28,
          'raster-contrast': isDark ? 0.42 : 0.12,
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
          'hillshade-method': hsCfg.method,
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
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-saturation', isDark ? -0.96 : 0.28);
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-contrast', isDark ? 0.42 : 0.12);
      map.setPaintProperty(BASEMAP_LAYER_IDS.SATELLITE, 'raster-brightness-max', isDark ? 0.36 : 1);
    }
  }

  if (map.getLayer(BASEMAP_LAYER_IDS.HYPSOMETRIC)) {
    map.setLayoutProperty(BASEMAP_LAYER_IDS.HYPSOMETRIC, 'visibility', isHypso ? 'visible' : 'none');
  }

  applyHillshadeSettingsToMap(map, hillshade, mode);

  try {
    const sky = SKY_BY_MODE[mode];
    if (sky) {
      map.setSky(sky);
    } else {
      // Chế độ satellite: tắt hoàn toàn sky layer bằng fog-ground-blend=1 (đẩy sky ra khỏi khung hình)
      map.setSky({
        'sky-color': '#000000',
        'sky-horizon-blend': 0.0,
        'horizon-color': '#000000',
        'horizon-fog-blend': 0.0,
        'fog-color': '#000000',
        'fog-ground-blend': 1.0, // Đẩy sky hoàn toàn ra ngoài tầm nhìn
      });
    }
  } catch {
    // Bỏ qua nếu style chưa sẵn sàng
  }
}

/**
 * Đổi nguồn ảnh vệ tinh tức thời (Zero-Reload) mà vẫn giữ nguyên chế độ nền vệ tinh 3D
 */
export function applySatelliteProviderToMap(
  map: MapLibreMap,
  providerId: SatelliteProviderId
): void {
  if (!map || !map.style) return;
  const provider = getSatelliteProviderById(providerId);
  const src = map.getSource(BASEMAP_SOURCE_IDS.SATELLITE) as
    | { setTiles?: (tiles: string[]) => void }
    | undefined;
  if (src && typeof src.setTiles === 'function') {
    src.setTiles([provider.tileUrl]);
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
  try {
    map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-method', hsCfg.method);
  } catch {
    // Bỏ qua nếu phiên bản MapLibre không hỗ trợ đổi method động
  }
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-exaggeration', hsCfg.exaggeration);
  map.setPaintProperty(
    BASEMAP_LAYER_IDS.HILLSHADE,
    'hillshade-illumination-direction',
    hillshade.illuminationDirection
  );
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-shadow-color', hsCfg.shadowColor);
  map.setPaintProperty(BASEMAP_LAYER_IDS.HILLSHADE, 'hillshade-highlight-color', hsCfg.highlightColor);
}

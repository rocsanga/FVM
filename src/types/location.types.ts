/**
 * src/types/location.types.ts
 * Giao ước dữ liệu cho phân hệ Định vị Người Dùng, Ngập Xung Quanh & Mưa - Gió tại điểm
 */

/**
 * Cờ bật/tắt phân hệ Định vị Người Dùng (User Geolocation).
 * Tạm thời ẩn theo yêu cầu: trang web chưa phát triển tính năng này kịp,
 * không hiển thị hộp thoại hỏi vị trí khi mở web và ẩn các nút tương tác vị trí.
 */
export const ENABLE_USER_LOCATION_FEATURE = false;

export const HYDRO_STUDY_BOUNDS = {
  west: 108.51736111,
  south: 11.29958333,
  east: 109.66819444,
  north: 12.85041667,
} as const;

export type CompassSector8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

export const COMPASS_SECTORS_8: ReadonlyArray<{ sector: CompassSector8; labelVi: string }> = [
  { sector: 'N', labelVi: 'Bắc' },
  { sector: 'NE', labelVi: 'Đông Bắc' },
  { sector: 'E', labelVi: 'Đông' },
  { sector: 'SE', labelVi: 'Đông Nam' },
  { sector: 'S', labelVi: 'Nam' },
  { sector: 'SW', labelVi: 'Tây Nam' },
  { sector: 'W', labelVi: 'Tây' },
  { sector: 'NW', labelVi: 'Tây Bắc' },
];

/**
 * Quy đổi góc phương vị (0° = Bắc, theo chiều kim đồng hồ) sang 8 hướng la bàn tiếng Việt
 */
export function degreesToCompassSector(deg: number): { sector: CompassSector8; labelVi: string } {
  const normalized = ((deg % 360) + 360) % 360;
  const idx = Math.floor((normalized + 22.5) / 45) % 8;
  return COMPASS_SECTORS_8[idx];
}

export type UserLocationSource = 'gps' | 'manual';

export type UserLocationConsent = 'pending' | 'accepted' | 'declined';

export type UserLocationStatus = 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable';

export type InspectionRadiusMeters = 500 | 1000 | 3000;

export interface UserLocationPoint {
  lon: number;
  lat: number;
  source: UserLocationSource;
  accuracyMeters: number;
  label: string;
  provinceHint?: string;
  isInsideStudyDomain: boolean;
  updatedAtIso: string;
}

export interface DirectionSectorRisk {
  sector: CompassSector8;
  labelVi: string;
  minDistanceM: number | null;
  maxDepthM: number;
  floodedCells: number;
}

export interface NearbyFloodSummary {
  lon: number;
  lat: number;
  radiusMeters: InspectionRadiusMeters;
  timelineHour: number;
  isInsideStudyDomain: boolean;
  isOcean: boolean;
  atPoint: {
    seedType: 'land' | 'river' | 'lake' | 'ocean';
    demElevationM: number;
    depthM: number;
    wseM: number;
    spillThresholdRiseM: number;
    flowVelocityMps: number;
    arrivalHours: number;
    isHydrologicallyConnected: boolean;
    status: 'dry' | 'shallow' | 'moderate' | 'deep';
  };
  around: {
    floodedPct: number;
    floodedAreaHa: number;
    landCellsCount: number;
    floodedCellsCount: number;
    maxDepthM: number;
    nearestFloodDistanceM: number | null;
    nearestFloodDirectionVi: string | null;
    nearestFloodBearingDeg: number | null;
    nearestStationId: string;
    sectors: DirectionSectorRisk[];
  };
}

export interface PointWeatherWindSummary {
  lat: number;
  lon: number;
  temperatureC: number;
  apparentTemperatureC: number;
  humidityPct: number;
  precipitation1hMm: number;
  accumulated24hMm: number;
  forecast6hMm: number;
  forecast24hMm: number;
  rainState: 'dry' | 'light_rain' | 'moderate_rain' | 'heavy_rain' | 'torrential';
  rainStatusText: string;
  weatherDescription: string;
  windSpeedKmh: number;
  windGustsKmh: number;
  windDirectionDeg: number;
  windDirectionVi: string;
  beaufortLevel: number;
  beaufortLabelVi: string;
  hourlyNext12h: Array<{
    timeIso: string;
    rainMm: number;
    windSpeedKmh: number;
    windDirectionDeg: number;
  }>;
  fetchedAt: string;
  isLive: boolean;
}

/**
 * src/data/loaders/weatherApiLoader.ts
 * Bộ nạp Dữ liệu Khí tượng Thủy văn Thực tế từ Open-Meteo API (0 API Key)
 * Tầng Dữ Liệu (Data Layer) - Kết nối chuỗi mưa 24h, dự báo theo giờ & lưu đệm ngoại tuyến
 */

import { OfflineCacheService } from '../cache/offlineCache';
import {
  degreesToCompassSector,
  type PointWeatherWindSummary,
} from '../../types/location.types';

export interface HourlyWeatherForecast {
  latitude: number;
  longitude: number;
  timezone: string;
  elevation: number;
  hourly: {
    time: string[];
    precipitation: number[];
    rain: number[];
    weather_code: number[];
  };
  current1hRain_mm: number;
  accumulated24h_mm: number;
  forecast24h_mm: number;
  weatherDescription: string;
  fetchedAt: string;
  isOfflineFallback: boolean;
}

export type WeatherEnsembleModelId = 'ecmwf_ifs025' | 'gfs_seamless' | 'icon_seamless';

export interface RainModelSeries {
  modelId: WeatherEnsembleModelId;
  modelLabel: string;
  /** Chuỗi lượng mưa theo giờ (mm/h): gồm quá khứ 24h và dự báo tới +24h */
  hourlyRainMm: number[];
  /** Thời gian ISO tương ứng từng giờ */
  hourlyTimes: string[];
  /** Vị trí chỉ số T0 (giờ hiện tại) trong mảng hourlyRainMm */
  currentIndex: number;
  /** Tổng mưa tích lũy 6h tới (+1h..+6h) */
  next6hRainMm: number;
  /** Tổng mưa 24h quá khứ */
  past24hRainMm: number;
  isOfflineFallback: boolean;
}

export interface MultiModelRainEnsemble {
  latitude: number;
  longitude: number;
  fetchedAt: string;
  models: RainModelSeries[];
  isOfflineFallback: boolean;
}

export interface RainStationObservation {
  stationId: string;
  stationName: string;
  coordinates: [number, number];
  rainfall_1h_mm: number;
  rainfall_3h_mm: number;
  rainfall_6h_mm: number;
  rainfall_24h_mm: number;
  alert_status: 'normal' | 'heavy' | 'very_heavy' | 'extreme';
  weather_description: string;
  lastUpdated: string;
}

export interface RegionalLiveWeather {
  latitude: number;
  longitude: number;
  locationName: string;
  temperature_c: number;
  apparent_temperature_c: number;
  relative_humidity_pct: number;
  precipitation_1h_mm: number;
  accumulated_24h_mm: number;
  forecast_24h_mm: number;
  wind_speed_kmh: number;
  weather_code: number;
  weather_description: string;
  fetchedAt: string;
  isLive: boolean;
}

export interface CoastalMarineTideBay {
  id: string;
  name: string;
  estuary: string;
  region_ids: string[];
  coordinates: [number, number];
  current_sea_level_msl_m: number;
  peak_72h_sea_level_msl_m: number;
  min_72h_sea_level_msl_m: number;
  tidal_range_m: number;
  recommended_tide_offset_m: number;
  peak_72h_wave_height_m: number;
  mean_ocean_current_mps: number;
  isLive: boolean;
  fetchedAt: string;
}

export type RainStatusState = 'dry' | 'light_rain' | 'moderate_rain' | 'heavy_rain' | 'torrential';
export type FloodRiskLevel = 'safe' | 'alert1' | 'alert2' | 'alert3';

export interface DistrictAreaConfig {
  id: string;
  name: string;
  shortName: string;
  province: 'Khánh Hòa' | 'Ninh Thuận';
  coordinates: [number, number]; // [lon, lat]
  camera: {
    center: [number, number];
    zoom: number;
    pitch: number;
    bearing: number;
  };
  relatedRiver: string;
  relatedStationId?: string;
  relatedStationName: string;
  floodVulnerableAreas: string[];
}

export interface DistrictRegionalWeatherFlood {
  id: string;
  name: string;
  shortName: string;
  province: 'Khánh Hòa' | 'Ninh Thuận';
  coordinates: [number, number];
  camera: {
    center: [number, number];
    zoom: number;
    pitch: number;
    bearing: number;
  };
  isRaining: boolean;
  rainState: RainStatusState;
  rainStatusText: string;
  temperature_c: number;
  apparent_temperature_c: number;
  precipitation_1h_mm: number;
  accumulated_24h_mm: number;
  forecast_24h_mm: number;
  relative_humidity_pct: number;
  wind_speed_kmh: number;
  weather_code: number;
  weather_description: string;
  floodRiskLevel: FloodRiskLevel;
  floodRiskText: string;
  relatedRiver: string;
  relatedStationId?: string;
  relatedStationName: string;
  riverWaterLevel_m?: number;
  riverTrend?: 'up' | 'down' | 'stable';
  floodVulnerableAreas: string[];
  actionAdvice: string;
  fetchedAt: string;
  isLive: boolean;
}

export const REGIONAL_AREAS_CONFIG: DistrictAreaConfig[] = [
  {
    id: 'nha_trang',
    name: 'Phường Nha Trang',
    shortName: 'Nha Trang',
    province: 'Khánh Hòa',
    coordinates: [109.1967, 12.2388],
    camera: { center: [109.1967, 12.2388], zoom: 12.5, pitch: 55, bearing: -10 },
    relatedRiver: 'Sông Cái Nha Trang (Hạ lưu & Cửa biển)',
    relatedStationId: 'KH-TV-04',
    relatedStationName: 'Trạm Thủy văn Vĩnh Phương',
    floodVulnerableAreas: ['Vĩnh Ngọc', 'Vĩnh Thạnh', 'Vĩnh Phương', 'KĐT Vĩnh Điềm Trung', 'Đường 23/10', 'Cồn Dừa'],
  },
  {
    id: 'ninh_hoa',
    name: 'Phường Ninh Hòa',
    shortName: 'Ninh Hòa',
    province: 'Khánh Hòa',
    coordinates: [109.1167, 12.4883],
    camera: { center: [109.1167, 12.4883], zoom: 12.0, pitch: 50, bearing: 0 },
    relatedRiver: 'Sông Dinh Ninh Hòa',
    relatedStationId: 'KH-TV-02',
    relatedStationName: 'Trạm Thủy văn Ninh Hòa',
    floodVulnerableAreas: ['Phường Ninh Giang', 'Ninh Đa', 'Xã Ninh Phú', 'Khu vực Đầm Nha Phu', 'Hạ lưu Cầu Dinh'],
  },
  {
    id: 'dien_khanh',
    name: 'Xã Diên Khánh',
    shortName: 'Diên Khánh',
    province: 'Khánh Hòa',
    coordinates: [109.0317, 12.2133],
    camera: { center: [109.0317, 12.2133], zoom: 12.0, pitch: 52, bearing: -15 },
    relatedRiver: 'Hợp lưu Sông Cái Nha Trang & Sông Chò',
    relatedStationId: 'KH-TV-03',
    relatedStationName: 'Trạm Thủy văn Diên Khánh',
    floodVulnerableAreas: ['Xã Diên Lạc', 'Diên Đồng', 'Diên An', 'Thị trấn Diên Khánh', 'Khu Thành Cổ', 'Diên Điền'],
  },
  {
    id: 'cam_ranh',
    name: 'Phường Cam Ranh',
    shortName: 'Cam Ranh',
    province: 'Khánh Hòa',
    coordinates: [109.1333, 11.9167],
    camera: { center: [109.1333, 11.9167], zoom: 11.8, pitch: 50, bearing: 10 },
    relatedRiver: 'Sông Ba Ngòi & Vịnh Cam Ranh',
    relatedStationId: 'KH-MUA-05',
    relatedStationName: 'Trạm Đo Mưa Cam Ranh & Hồ Cam Ranh',
    floodVulnerableAreas: ['Phường Ba Ngòi', 'Cam Linh', 'Cam Thuận', 'Vùng trũng Đại lộ Hùng Vương'],
  },
  {
    id: 'cam_lam',
    name: 'Xã Cam Lâm & Hòn Bà',
    shortName: 'Cam Lâm',
    province: 'Khánh Hòa',
    coordinates: [108.9499, 12.1201],
    camera: { center: [108.9499, 12.1201], zoom: 11.5, pitch: 58, bearing: 20 },
    relatedRiver: 'Lưu vực Suối Dầu & Đầm Thủy Triều',
    relatedStationId: 'KH-MUA-01',
    relatedStationName: 'Trạm Túi Mưa Hòn Bà & Hồ Suối Dầu',
    floodVulnerableAreas: ['Vùng trũng Suối Cát', 'Thị trấn Cam Đức', 'Ven Đầm Thủy Triều', 'Suối Tân'],
  },
  {
    id: 'van_ninh',
    name: 'Xã Vạn Ninh',
    shortName: 'Vạn Ninh',
    province: 'Khánh Hòa',
    coordinates: [109.2333, 12.6833],
    camera: { center: [109.2333, 12.6833], zoom: 11.5, pitch: 45, bearing: -5 },
    relatedRiver: 'Sông Đồng Điền & Vịnh Vân Phong',
    relatedStationId: 'KH-MUA-06',
    relatedStationName: 'Trạm Đo Mưa Vạn Ninh & Hồ Hoa Sơn',
    floodVulnerableAreas: ['Xã Vạn Thắng', 'Vạn Long', 'Khu trũng Tu Bông', 'Cửa biển Đầm Môn', 'Đại Lãnh'],
  },
  {
    id: 'khanh_vinh',
    name: 'Xã Khánh Vĩnh',
    shortName: 'Khánh Vĩnh',
    province: 'Khánh Hòa',
    coordinates: [108.8033, 12.2767],
    camera: { center: [108.8033, 12.2767], zoom: 11.8, pitch: 60, bearing: -30 },
    relatedRiver: 'Thượng nguồn Sông Cái Nha Trang (Đồng Trăng)',
    relatedStationId: 'KH-TV-01',
    relatedStationName: 'Trạm Thủy văn Đồng Trăng',
    floodVulnerableAreas: ['Cầu Sông Cầu', 'Thị trấn Khánh Vĩnh', 'Thung lũng Khánh Nam', 'Taluy Đèo Khánh Lê (Sạt lở)'],
  },
  {
    id: 'khanh_son',
    name: 'Xã Khánh Sơn',
    shortName: 'Khánh Sơn',
    province: 'Khánh Hòa',
    coordinates: [108.9667, 12.0333],
    camera: { center: [108.9667, 12.0333], zoom: 11.5, pitch: 58, bearing: 15 },
    relatedRiver: 'Lưu vực Sông Tô Hạp (Miền núi cao)',
    relatedStationId: 'KH-MUA-03',
    relatedStationName: 'Trạm Đo Mưa Khánh Sơn',
    floodVulnerableAreas: ['Thung lũng Tô Hạp', 'Xã Ba Cụm Bắc', 'Ba Cụm Nam', 'Ngầm tràn Đèo Khánh Sơn'],
  },
  {
    id: 'phan_rang',
    name: 'Phường Phan Rang',
    shortName: 'Phan Rang',
    province: 'Ninh Thuận',
    coordinates: [108.9889, 11.5681],
    camera: { center: [108.9889, 11.5681], zoom: 12.2, pitch: 52, bearing: 0 },
    relatedRiver: 'Hạ lưu Sông Cái Phan Rang (Cầu Đạo Long)',
    relatedStationId: 'NT-TV-01',
    relatedStationName: 'Trạm Thủy văn Phan Rang',
    floodVulnerableAreas: ['Phường Đạo Long', 'Thanh Sơn', 'Tấn Tài', 'Vùng trũng Mỹ Hải', 'Cửa sông Đông Hải'],
  },
  {
    id: 'ninh_son',
    name: 'Xã Ninh Sơn & Bác Ái',
    shortName: 'Ninh Sơn',
    province: 'Ninh Thuận',
    coordinates: [108.8000, 11.7833],
    camera: { center: [108.8000, 11.7833], zoom: 11.5, pitch: 55, bearing: -20 },
    relatedRiver: 'Trung lưu Sông Cái Phan Rang & Sông Ông',
    relatedStationId: 'NT-TV-02',
    relatedStationName: 'Trạm Thủy văn Tân Mỹ & Hồ Sông Sắt',
    floodVulnerableAreas: ['Xã Lâm Sơn', 'Tân Sơn', 'Quảng Sơn', 'Hạ lưu hồ thủy điện Đa Nhim & Sông Than'],
  },
  {
    id: 'thuan_nam',
    name: 'Xã Thuận Nam & Cà Ná',
    shortName: 'Thuận Nam',
    province: 'Ninh Thuận',
    coordinates: [108.8667, 11.3167],
    camera: { center: [108.8667, 11.3167], zoom: 11.5, pitch: 50, bearing: 10 },
    relatedRiver: 'Hành lang thoát lũ Sông Lu & Suối Quán Thẻ',
    relatedStationId: 'NT-TV-05',
    relatedStationName: 'Trạm Thủy văn Quán Thẻ & Ba Tháp',
    floodVulnerableAreas: ['Xã Phước Minh', 'Phước Diêm', 'Vùng cửa biển Cà Ná', 'Khu đồng muối Quán Thẻ'],
  },
];

// Bảng giải mã WMO Weather Code chuẩn quốc tế sang tiếng Việt
export function decodeWmoWeatherCode(code: number): string {
  switch (code) {
    case 0:
      return 'Trời quang, không mưa';
    case 1:
    case 2:
    case 3:
      return 'Mây rải rác, không mưa';
    case 45:
    case 48:
      return 'Sương mù vùng núi';
    case 51:
    case 53:
    case 55:
      return 'Mưa phùn nhẹ';
    case 61:
      return 'Mưa rào nhẹ';
    case 63:
      return 'Mưa vừa rải rác';
    case 65:
      return 'Mưa to diện rộng';
    case 80:
    case 81:
      return 'Mưa rào từng cơn';
    case 82:
      return 'Mưa rào xối xả cục bộ';
    case 95:
      return 'Dông sét kèm mưa rào';
    case 96:
    case 99:
      return 'Dông bão cực đoan, nguy cơ lũ quét';
    default:
      return 'Mưa dông nhiệt đới';
  }
}

export function classifyRainState(precip1h: number): {
  rainState: RainStatusState;
  rainStatusText: string;
} {
  if (precip1h >= 30) {
    return { rainState: 'torrential', rainStatusText: 'Mưa rất to / Dông bão' };
  }
  if (precip1h >= 15) {
    return { rainState: 'heavy_rain', rainStatusText: 'Đang mưa to diện rộng' };
  }
  if (precip1h >= 5) {
    return { rainState: 'moderate_rain', rainStatusText: 'Đang có mưa vừa' };
  }
  if (precip1h > 0) {
    return { rainState: 'light_rain', rainStatusText: 'Đang có mưa rào nhẹ' };
  }
  return { rainState: 'dry', rainStatusText: 'Tạnh ráo, không mưa' };
}

const BEAUFORT_THRESHOLDS: ReadonlyArray<{ maxKmh: number; level: number; labelVi: string }> = [
  { maxKmh: 2, level: 0, labelVi: 'Lặng gió' },
  { maxKmh: 5, level: 1, labelVi: 'Gió rất nhẹ' },
  { maxKmh: 11, level: 2, labelVi: 'Gió nhẹ' },
  { maxKmh: 19, level: 3, labelVi: 'Gió yếu' },
  { maxKmh: 28, level: 4, labelVi: 'Gió vừa' },
  { maxKmh: 38, level: 5, labelVi: 'Gió khá mạnh' },
  { maxKmh: 49, level: 6, labelVi: 'Gió mạnh' },
  { maxKmh: 61, level: 7, labelVi: 'Gió rất mạnh' },
  { maxKmh: 74, level: 8, labelVi: 'Gió bão nhẹ' },
  { maxKmh: 88, level: 9, labelVi: 'Gió bão mạnh' },
  { maxKmh: 102, level: 10, labelVi: 'Gió bão rất mạnh' },
  { maxKmh: 117, level: 11, labelVi: 'Bão dữ dội' },
];

export function kmhToBeaufort(speedKmh: number): { level: number; labelVi: string } {
  const spd = Math.max(0, speedKmh);
  for (const row of BEAUFORT_THRESHOLDS) {
    if (spd <= row.maxKmh) {
      return { level: row.level, labelVi: row.labelVi };
    }
  }
  return { level: 12, labelVi: 'Siêu bão' };
}

export class WeatherApiLoader {
  private static readonly BASE_URL = 'https://api.open-meteo.com/v1/forecast';
  private static readonly CACHE_TTL_MS = 60 * 60 * 1000; // 1 giờ

  /**
   * Trả về chuỗi giờ hiện tại theo múi giờ Việt Nam (UTC+7, khớp timezone=Asia/Bangkok của Open-Meteo)
   * Ví dụ: "2026-12-21T20"
   */
  private static getVietnamNowHourIso(): string {
    const vnMs = Date.now() + 7 * 3600 * 1000;
    return new Date(vnMs).toISOString().slice(0, 13);
  }

  /**
   * Tìm chỉ số giờ hiện tại (<= giờ hiện tại VN) trong mảng hourly.time của Open-Meteo
   */
  private static findVietnamCurrentHourIndex(times: string[]): number {
    if (!Array.isArray(times) || times.length === 0) return 0;
    const nowVnHour = this.getVietnamNowHourIso();
    const exact = times.findIndex((t) => typeof t === 'string' && t.startsWith(nowVnHour));
    if (exact !== -1) return exact;
    let best = 0;
    for (let i = 0; i < times.length; i++) {
      if (typeof times[i] === 'string' && times[i].slice(0, 13) <= nowVnHour) {
        best = i;
      }
    }
    return best;
  }

  /**
   * Truy vấn chuỗi mưa và dự báo thời tiết theo giờ cho một tọa độ cụ thể (có past_days=1 để tính đúng mưa 24h qua)
   */
  public static async fetchHourlyPrecipitation(
    lat: number,
    lon: number,
    forecastDays: number = 2
  ): Promise<HourlyWeatherForecast> {
    const cacheKey = `fvm_weather_v2_${lat.toFixed(3)}_${lon.toFixed(3)}_${forecastDays}d`;

    return OfflineCacheService.getOrFetch<HourlyWeatherForecast>(
      cacheKey,
      async () => {
        try {
          const url = `${this.BASE_URL}?latitude=${lat}&longitude=${lon}&hourly=precipitation,rain,weather_code&timezone=Asia%2FBangkok&past_days=1&forecast_days=${forecastDays}`;
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo API trả về mã lỗi HTTP ${res.status}`);
          }
          const raw = await res.json();
          return this.parseOpenMeteoResponse(raw, lat, lon);
        } catch (err) {
          console.warn(`[WeatherApiLoader] Lỗi mạng khi gọi Open-Meteo (${lat}, ${lon}), kích hoạt fallback:`, err);
          return this.createFallbackForecast(lat, lon);
        }
      },
      this.CACHE_TTL_MS
    );
  }

  /**
   * Xử lý dữ liệu trả về từ Open-Meteo (căn đúng giờ Việt Nam +07:00)
   */
  private static parseOpenMeteoResponse(raw: any, lat: number, lon: number): HourlyWeatherForecast {
    const hourly = raw.hourly || { time: [], precipitation: [], rain: [], weather_code: [] };
    const precipArray: number[] = hourly.precipitation || [];
    const weatherCodes: number[] = hourly.weather_code || [];
    const times: string[] = hourly.time || [];

    const currentIndex = this.findVietnamCurrentHourIndex(times);
    const current1hRain = Number(precipArray[currentIndex] || 0);

    // Tính lượng mưa tích lũy 24h quá khứ thực sự (24 bước kết thúc tại giờ hiện tại)
    const startIndex24h = Math.max(0, currentIndex - 23);
    let accum24h = 0;
    for (let i = startIndex24h; i <= currentIndex; i++) {
      accum24h += Number(precipArray[i] || 0);
    }

    // Tính lượng mưa dự báo 24h tới (24 bước sau giờ hiện tại)
    const endIndexForecast = Math.min(precipArray.length - 1, currentIndex + 24);
    let forecast24h = 0;
    for (let i = currentIndex + 1; i <= endIndexForecast; i++) {
      forecast24h += Number(precipArray[i] || 0);
    }

    const currentWmo = weatherCodes[currentIndex] || 0;

    return {
      latitude: raw.latitude || lat,
      longitude: raw.longitude || lon,
      timezone: raw.timezone || 'Asia/Bangkok',
      elevation: raw.elevation || 15.0,
      hourly,
      current1hRain_mm: parseFloat(current1hRain.toFixed(1)),
      accumulated24h_mm: parseFloat(accum24h.toFixed(1)),
      forecast24h_mm: parseFloat(forecast24h.toFixed(1)),
      weatherDescription: decodeWmoWeatherCode(currentWmo),
      fetchedAt: new Date().toISOString(),
      isOfflineFallback: false,
    };
  }

  /**
   * Dữ liệu dự phòng trung tính (0 mm) khi mất Internet — KHÔNG tự sinh mưa ảo gây báo động giả
   */
  private static createFallbackForecast(lat: number, lon: number): HourlyWeatherForecast {
    const times: string[] = [];
    const precipitation: number[] = [];
    const rain: number[] = [];
    const weather_code: number[] = [];

    const nowVnMs = Date.now() + 7 * 3600 * 1000;
    for (let i = -24; i < 24; i++) {
      const d = new Date(nowVnMs + i * 3600000);
      times.push(d.toISOString().slice(0, 16));
      precipitation.push(0);
      rain.push(0);
      weather_code.push(3);
    }

    return {
      latitude: lat,
      longitude: lon,
      timezone: 'Asia/Bangkok',
      elevation: 20.0,
      hourly: { time: times, precipitation, rain, weather_code },
      current1hRain_mm: 0.0,
      accumulated24h_mm: 0.0,
      forecast24h_mm: 0.0,
      weatherDescription: 'Ngoại tuyến (chưa có dữ liệu mưa mới)',
      fetchedAt: new Date().toISOString(),
      isOfflineFallback: true,
    };
  }

  /**
   * Truy vấn song song nhiều mô hình mưa từ Open-Meteo (ECMWF, GFS, ICON)
   * phục vụ hiển thị dải bất định min–max trong mô phỏng vật lý (Giai đoạn 1).
   */
  public static async fetchMultiModelRainEnsemble(
    lat: number = 12.2533,
    lon: number = 109.1522
  ): Promise<MultiModelRainEnsemble> {
    const cacheKey = `fvm_ensemble_rain_${lat.toFixed(2)}_${lon.toFixed(2)}`;
    const modelDefs: Array<{ id: WeatherEnsembleModelId; label: string }> = [
      { id: 'ecmwf_ifs025', label: 'ECMWF IFS' },
      { id: 'gfs_seamless', label: 'NOAA GFS' },
      { id: 'icon_seamless', label: 'DWD ICON' },
    ];

    return OfflineCacheService.getOrFetch<MultiModelRainEnsemble>(
      cacheKey,
      async () => {
        try {
          const modelsParam = modelDefs.map((m) => m.id).join(',');
          const url = `${this.BASE_URL}?latitude=${lat}&longitude=${lon}&hourly=precipitation&models=${modelsParam}&timezone=Asia%2FBangkok&past_days=1&forecast_days=2`;
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo Ensemble API error ${res.status}`);
          }
          const raw = await res.json();
          const hourly = raw.hourly || {};
          const times: string[] = Array.isArray(hourly.time) ? hourly.time : [];
          const nowHourPrefix = new Date().toISOString().slice(0, 13);
          let curIdx = times.findIndex((t) => t.startsWith(nowHourPrefix));
          if (curIdx < 0) curIdx = Math.min(23, Math.max(0, times.length - 25));

          const models: RainModelSeries[] = modelDefs.map((def) => {
            const key = `precipitation_${def.id}`;
            const rawArr: unknown[] = Array.isArray(hourly[key])
              ? hourly[key]
              : Array.isArray(hourly.precipitation)
              ? hourly.precipitation
              : [];
            const series = rawArr.map((v) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, v) : 0));
            const next6h = series.slice(curIdx + 1, curIdx + 7).reduce((s, v) => s + v, 0);
            const past24h = series.slice(Math.max(0, curIdx - 23), curIdx + 1).reduce((s, v) => s + v, 0);
            return {
              modelId: def.id,
              modelLabel: def.label,
              hourlyRainMm: series,
              hourlyTimes: times,
              currentIndex: curIdx,
              next6hRainMm: Number(next6h.toFixed(1)),
              past24hRainMm: Number(past24h.toFixed(1)),
              isOfflineFallback: false,
            };
          });

          return {
            latitude: Number(raw.latitude ?? lat),
            longitude: Number(raw.longitude ?? lon),
            fetchedAt: new Date().toISOString(),
            models,
            isOfflineFallback: false,
          };
        } catch (err) {
          console.warn('[WeatherApiLoader] Không gọi được Open-Meteo đa mô hình, dùng dữ liệu mẫu ngoại tuyến:', err);
          return this.createFallbackMultiModelEnsemble(lat, lon, modelDefs);
        }
      },
      30 * 60 * 1000
    );
  }

  private static createFallbackMultiModelEnsemble(
    lat: number,
    lon: number,
    modelDefs: Array<{ id: WeatherEnsembleModelId; label: string }>
  ): MultiModelRainEnsemble {
    const now = new Date();
    const times: string[] = [];
    for (let i = -23; i <= 24; i++) {
      times.push(new Date(now.getTime() + i * 3600000).toISOString().slice(0, 16));
    }
    const curIdx = 23;
    // Ba dải cường độ mưa minh họa khác nhau giữa 3 mô hình (ECMWF vừa, GFS thấp hơn, ICON cao hơn)
    const scales = [1.0, 0.78, 1.24];
    const models: RainModelSeries[] = modelDefs.map((def, mIdx) => {
      const s = scales[mIdx] ?? 1.0;
      const series = times.map((_, idx) => {
        const dt = idx - curIdx;
        if (dt < -6 || dt > 12) return Number((0.4 * s).toFixed(1));
        const pulse = Math.exp(-((dt - 2) * (dt - 2)) / 18.0);
        return Number((18.5 * s * pulse).toFixed(1));
      });
      const next6h = series.slice(curIdx + 1, curIdx + 7).reduce((a, b) => a + b, 0);
      const past24h = series.slice(0, curIdx + 1).reduce((a, b) => a + b, 0);
      return {
        modelId: def.id,
        modelLabel: def.label,
        hourlyRainMm: series,
        hourlyTimes: times,
        currentIndex: curIdx,
        next6hRainMm: Number(next6h.toFixed(1)),
        past24hRainMm: Number(past24h.toFixed(1)),
        isOfflineFallback: true,
      };
    });
    return {
      latitude: lat,
      longitude: lon,
      fetchedAt: new Date().toISOString(),
      models,
      isOfflineFallback: true,
    };
  }

  /**
   * Nạp và cập nhật lượng mưa thực tế cho toàn bộ 13 trạm đo mưa bằng ĐÚNG 1 batch HTTP request tới Open-Meteo
   * (Giảm 92% số lượt gọi API, tránh HTTP 429 và cộng đúng tổng 3h/6h/24h từ chuỗi giờ thực tế)
   */
  public static async fetchAllRainStations(
    stations: Array<{ id: string; name: string; coordinates: [number, number] }>
  ): Promise<Map<string, RainStationObservation>> {
    const results = new Map<string, RainStationObservation>();
    if (!stations || stations.length === 0) return results;

    const batchCacheKey = `fvm_rain_stations_batch_v2_${stations.length}`;
    const observations = await OfflineCacheService.getOrFetch<RainStationObservation[]>(
      batchCacheKey,
      async () => {
        try {
          const lats = stations.map((s) => s.coordinates[1].toFixed(4)).join(',');
          const lons = stations.map((s) => s.coordinates[0].toFixed(4)).join(',');
          const url = `${this.BASE_URL}?latitude=${lats}&longitude=${lons}&hourly=precipitation,rain,weather_code&timezone=Asia%2FBangkok&past_days=1&forecast_days=2`;
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo batch rain API error ${res.status}`);
          }
          const raw = await res.json();
          const items: any[] = Array.isArray(raw) ? raw : [raw];

          return stations.map((st, idx) => {
            const item = items[idx] || {};
            const forecast = this.parseOpenMeteoResponse(item, st.coordinates[1], st.coordinates[0]);
            const precipArr: number[] = forecast.hourly.precipitation || [];
            const curIdx = this.findVietnamCurrentHourIndex(forecast.hourly.time || []);

            const sumWindow = (hours: number) => {
              let sum = 0;
              const start = Math.max(0, curIdx - hours + 1);
              for (let i = start; i <= curIdx; i++) sum += Number(precipArr[i] || 0);
              return parseFloat(sum.toFixed(1));
            };

            const rain1h = forecast.current1hRain_mm;
            const rain3h = sumWindow(3);
            const rain6h = sumWindow(6);
            const rain24h = forecast.accumulated24h_mm;

            let alertStatus: 'normal' | 'heavy' | 'very_heavy' | 'extreme' = 'normal';
            if (rain24h >= 200 || rain1h >= 50) {
              alertStatus = 'extreme';
            } else if (rain24h >= 100 || rain1h >= 30) {
              alertStatus = 'very_heavy';
            } else if (rain24h >= 50 || rain1h >= 15) {
              alertStatus = 'heavy';
            }

            return {
              stationId: st.id,
              stationName: st.name,
              coordinates: st.coordinates,
              rainfall_1h_mm: rain1h,
              rainfall_3h_mm: rain3h,
              rainfall_6h_mm: rain6h,
              rainfall_24h_mm: rain24h,
              alert_status: alertStatus,
              weather_description: forecast.weatherDescription,
              lastUpdated: forecast.fetchedAt,
            };
          });
        } catch (err) {
          console.warn('[WeatherApiLoader] Lỗi batch fetchAllRainStations, dùng dự phòng 0 mm an toàn:', err);
          const nowIso = new Date().toISOString();
          return stations.map((st) => ({
            stationId: st.id,
            stationName: st.name,
            coordinates: st.coordinates,
            rainfall_1h_mm: 0.0,
            rainfall_3h_mm: 0.0,
            rainfall_6h_mm: 0.0,
            rainfall_24h_mm: 0.0,
            alert_status: 'normal' as const,
            weather_description: 'Ngoại tuyến (chưa có dữ liệu mưa mới)',
            lastUpdated: nowIso,
          }));
        }
      },
      this.CACHE_TTL_MS
    );

    for (const obs of observations) {
      results.set(obs.stationId, obs);
    }
    return results;
  }

  /**
   * Lấy thông tin thời tiết thực tế trực tiếp từ Open-Meteo API cho vùng địa lý
   */
  public static async fetchRegionalLiveWeather(
    lat: number = 12.25,
    lon: number = 109.19,
    locationName: string = 'TP. Nha Trang & Khánh Hòa'
  ): Promise<RegionalLiveWeather> {
    const cacheKey = `fvm_regional_weather_v2_${lat.toFixed(3)}_${lon.toFixed(3)}`;

    return OfflineCacheService.getOrFetch<RegionalLiveWeather>(
      cacheKey,
      async () => {
        try {
          const url = `${this.BASE_URL}?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation,rain,weather_code&timezone=Asia%2FBangkok&past_days=1&forecast_days=2`;
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo API error ${res.status}`);
          }
          const raw = await res.json();
          const current = raw.current || {};
          const hourly = raw.hourly || { time: [], precipitation: [], weather_code: [] };
          const precipArray: number[] = hourly.precipitation || [];
          const curIdx = this.findVietnamCurrentHourIndex(hourly.time || []);

          let accum24 = 0;
          for (let i = Math.max(0, curIdx - 23); i <= curIdx; i++) {
            accum24 += Number(precipArray[i] || 0);
          }
          let forecast24 = 0;
          for (let i = curIdx + 1; i <= Math.min(precipArray.length - 1, curIdx + 24); i++) {
            forecast24 += Number(precipArray[i] || 0);
          }

          const wmoCode = current.weather_code ?? (hourly.weather_code?.[curIdx] ?? 1);

          return {
            latitude: raw.latitude || lat,
            longitude: raw.longitude || lon,
            locationName,
            temperature_c: current.temperature_2m ?? 29.5,
            apparent_temperature_c: current.apparent_temperature ?? 31.7,
            relative_humidity_pct: current.relative_humidity_2m ?? 66,
            precipitation_1h_mm: current.precipitation ?? 0.0,
            accumulated_24h_mm: parseFloat(accum24.toFixed(1)),
            forecast_24h_mm: parseFloat(forecast24.toFixed(1)),
            wind_speed_kmh: current.wind_speed_10m ?? 25.5,
            weather_code: wmoCode,
            weather_description: decodeWmoWeatherCode(wmoCode),
            fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
            isLive: true,
          };
        } catch (err) {
          console.warn('[WeatherApiLoader] Lỗi fetchRegionalLiveWeather, fallback trung tính:', err);
          return {
            latitude: lat,
            longitude: lon,
            locationName,
            temperature_c: 29.0,
            apparent_temperature_c: 31.0,
            relative_humidity_pct: 68,
            precipitation_1h_mm: 0.0,
            accumulated_24h_mm: 0.0,
            forecast_24h_mm: 0.0,
            wind_speed_kmh: 15.0,
            weather_code: 3,
            weather_description: 'Ngoại tuyến (chưa cập nhật trực tuyến)',
            fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
            isLive: false,
          };
        }
      },
      15 * 60 * 1000 // Cache 15 phút cho thông tin thời tiết khu vực
    );
  }

  /**
   * Lấy cấu hình danh mục các vùng/khu vực trọng điểm
   */
  public static getRegionalAreasConfig(): DistrictAreaConfig[] {
    return REGIONAL_AREAS_CONFIG;
  }

  /**
   * Tính toán cấp độ rủi ro lũ và khuyến cáo tác chiến theo lượng mưa và viễn trắc trạm
   */
  public static evaluateRegionalFloodRisk(
    accum24: number,
    precip1h: number,
    stationAlert?: string,
    areaName: string = 'Khu vực'
  ): { floodRiskLevel: FloodRiskLevel; floodRiskText: string; actionAdvice: string } {
    if (stationAlert === 'alert3' || accum24 >= 180 || precip1h >= 40) {
      return {
        floodRiskLevel: 'alert3',
        floodRiskText: 'Báo Động 3 (Lũ Cực Đoan)',
        actionAdvice: `Báo động đỏ khẩn cấp tại ${areaName}: Di dời người dân khỏi vùng trũng thấp ven sông, kê cao tài sản và sẵn sàng ứng cứu 24/24.`,
      };
    }
    if (stationAlert === 'alert2' || accum24 >= 100 || precip1h >= 20) {
      return {
        floodRiskLevel: 'alert2',
        floodRiskText: 'Báo Động 2 (Lũ Dâng Cao)',
        actionAdvice: `Báo động cam tại ${areaName}: Nguy cơ ngập sâu đường giao thông đô thị và ngập cục bộ ven sông. Cắt cử lực lượng chốt chặn ngầm tràn.`,
      };
    }
    if (stationAlert === 'alert1' || accum24 >= 50 || precip1h >= 10) {
      return {
        floodRiskLevel: 'alert1',
        floodRiskText: 'Báo Động 1 (Cảnh Báo Lũ)',
        actionAdvice: `Cảnh báo vàng tại ${areaName}: Dòng chảy sông dâng cao, chú ý ngập trũng ở các khu vực ruộng trũng và cống thoát nước.`,
      };
    }
    return {
      floodRiskLevel: 'safe',
      floodRiskText: 'Chưa có dấu hiệu ngập',
      actionAdvice: `Thủy văn tại ${areaName} hiện dưới ngưỡng cảnh báo mô hình; tiếp tục theo dõi bản tin chính thức của cơ quan KTTV.`,
    };
  }

  /**
   * Lấy dữ liệu thời tiết & nguy cơ ngập lụt thực tế cho TẤT CẢ các khu vực riêng biệt
   * (Nha Trang, Ninh Hòa, Diên Khánh, Cam Ranh, Vạn Ninh, Khánh Vĩnh, Khánh Sơn, Phan Rang...)
   * Sử dụng truy vấn gộp tọa độ của Open-Meteo (1 HTTPS Request duy nhất, 0 API Key)
   */
  public static async fetchMultiRegionLiveWeather(
    stationsRef?: Array<{ id: string; name: string; alert_status?: string; water_level_m?: number; trend?: 'up' | 'down' | 'stable' }>
  ): Promise<DistrictRegionalWeatherFlood[]> {
    const cacheKey = 'fvm_multi_regional_weather_v2';

    return OfflineCacheService.getOrFetch<DistrictRegionalWeatherFlood[]>(
      cacheKey,
      async () => {
        try {
          const lats = REGIONAL_AREAS_CONFIG.map((a) => a.coordinates[1].toFixed(4)).join(',');
          const lons = REGIONAL_AREAS_CONFIG.map((a) => a.coordinates[0].toFixed(4)).join(',');
          const url = `${this.BASE_URL}?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,wind_speed_10m&hourly=precipitation,rain,weather_code&timezone=Asia%2FBangkok&past_days=1&forecast_days=2`;

          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo API trả về lỗi HTTP ${res.status}`);
          }
          const raw = await res.json();
          const list: any[] = Array.isArray(raw) ? raw : [raw];
          const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

          return REGIONAL_AREAS_CONFIG.map((cfg, idx) => {
            const data = list[idx] || list[0] || {};
            const current = data.current || {};
            const hourly = data.hourly || { time: [], precipitation: [], weather_code: [] };
            const precipArray: number[] = hourly.precipitation || [];
            const times: string[] = hourly.time || [];
            const curIdx = this.findVietnamCurrentHourIndex(times);

            // Cộng chính xác 24 giờ quá khứ kết thúc tại giờ hiện tại VN (+07:00)
            const start24h = Math.max(0, curIdx - 23);
            let accum24 = 0;
            for (let i = start24h; i <= curIdx; i++) {
              accum24 += Number(precipArray[i] || 0);
            }
            // Cộng chính xác 24 giờ dự báo tiếp theo sau giờ hiện tại VN (+07:00)
            const endForecast24h = Math.min(precipArray.length - 1, curIdx + 24);
            let forecast24 = 0;
            for (let i = curIdx + 1; i <= endForecast24h; i++) {
              forecast24 += Number(precipArray[i] || 0);
            }

            const precip1h = typeof current.precipitation === 'number' ? current.precipitation : 0.0;
            const isRaining = precip1h > 0 || (current.rain ?? 0) > 0;
            const { rainState, rainStatusText } = classifyRainState(precip1h);

            const linkedStation = stationsRef?.find((st) => st.id === cfg.relatedStationId);
            const stationAlert = linkedStation?.alert_status;
            const waterLevel = linkedStation?.water_level_m;
            const trend = linkedStation?.trend;

            const { floodRiskLevel, floodRiskText, actionAdvice } = this.evaluateRegionalFloodRisk(
              accum24,
              precip1h,
              stationAlert,
              cfg.name
            );

            const wmoCode = current.weather_code ?? (hourly.weather_code?.[0] ?? 1);

            return {
              id: cfg.id,
              name: cfg.name,
              shortName: cfg.shortName,
              province: cfg.province,
              coordinates: cfg.coordinates,
              camera: cfg.camera,
              isRaining,
              rainState,
              rainStatusText,
              temperature_c: current.temperature_2m ?? 27.5,
              apparent_temperature_c: current.apparent_temperature ?? 30.2,
              precipitation_1h_mm: parseFloat(precip1h.toFixed(1)),
              accumulated_24h_mm: parseFloat(accum24.toFixed(1)),
              forecast_24h_mm: parseFloat(forecast24.toFixed(1)),
              relative_humidity_pct: current.relative_humidity_2m ?? 82,
              wind_speed_kmh: current.wind_speed_10m ?? 12.0,
              weather_code: wmoCode,
              weather_description: decodeWmoWeatherCode(wmoCode),
              floodRiskLevel,
              floodRiskText,
              relatedRiver: cfg.relatedRiver,
              relatedStationId: cfg.relatedStationId,
              relatedStationName: cfg.relatedStationName,
              riverWaterLevel_m: waterLevel,
              riverTrend: trend,
              floodVulnerableAreas: cfg.floodVulnerableAreas,
              actionAdvice,
              fetchedAt: timeStr,
              isLive: true,
            };
          });
        } catch (err) {
          console.warn('[WeatherApiLoader] Lỗi fetchMultiRegionLiveWeather, dùng fallback lưu đệm:', err);
          return this.createFallbackMultiRegionWeather(stationsRef);
        }
      },
      15 * 60 * 1000 // Cache 15 phút
    );
  }

  /**
   * Lấy dữ liệu thời tiết & lũ cho 1 khu vực cụ thể theo ID
   */
  public static async fetchAreaLiveWeather(
    areaId: string,
    stationsRef?: Array<{ id: string; name: string; alert_status?: string; water_level_m?: number; trend?: 'up' | 'down' | 'stable' }>
  ): Promise<DistrictRegionalWeatherFlood> {
    const list = await this.fetchMultiRegionLiveWeather(stationsRef);
    const found = list.find((a) => a.id === areaId);
    if (found) return found;
    return list[0]; // Mặc định Nha Trang
  }

  /**
   * Lấy thông tin Mưa, Tốc độ gió, Hướng gió & Gió giật thời gian thực tại bất kỳ tọa độ [lat, lon]
   */
  public static async fetchPointRainWind(
    lat: number,
    lon: number
  ): Promise<PointWeatherWindSummary> {
    const cacheKey = `fvm_point_rain_wind_v1_${lat.toFixed(2)}_${lon.toFixed(2)}`;

    return OfflineCacheService.getOrFetch<PointWeatherWindSummary>(
      cacheKey,
      async () => {
        try {
          const url =
            `${this.BASE_URL}?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
            `&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,showers,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
            `&hourly=precipitation,rain,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
            `&wind_speed_unit=kmh&timezone=Asia%2FBangkok&forecast_days=2`;

          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Open-Meteo Point API error ${res.status}`);
          }
          const raw = await res.json();
          return this.parsePointRainWindResponse(raw, lat, lon);
        } catch (err) {
          console.warn(`[WeatherApiLoader] Lỗi fetchPointRainWind (${lat}, ${lon}), dùng fallback:`, err);
          return this.createFallbackPointRainWind(lat, lon);
        }
      },
      10 * 60 * 1000
    );
  }

  private static parsePointRainWindResponse(
    raw: any,
    lat: number,
    lon: number
  ): PointWeatherWindSummary {
    const current = raw?.current || {};
    const hourly = raw?.hourly || {};
    const times: string[] = Array.isArray(hourly.time) ? hourly.time : [];
    const precipArr: number[] = Array.isArray(hourly.precipitation) ? hourly.precipitation : [];
    const windSpdArr: number[] = Array.isArray(hourly.wind_speed_10m) ? hourly.wind_speed_10m : [];
    const windDirArr: number[] = Array.isArray(hourly.wind_direction_10m) ? hourly.wind_direction_10m : [];

    // Khớp giờ địa phương UTC+7 (Asia/Bangkok) vì Open-Meteo trả chuỗi thời gian theo múi giờ này
    const bangkokHourIso = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 13);
    let currentIdx = times.findIndex((t) => typeof t === 'string' && t.startsWith(bangkokHourIso));
    if (currentIdx === -1) {
      currentIdx = Math.min(24, Math.max(0, times.length - 13));
    }

    let accum24 = 0;
    for (let i = Math.max(0, currentIdx - 23); i <= currentIdx && i < precipArr.length; i++) {
      accum24 += Number(precipArr[i]) || 0;
    }

    let forecast6 = 0;
    for (let i = currentIdx + 1; i <= currentIdx + 6 && i < precipArr.length; i++) {
      forecast6 += Number(precipArr[i]) || 0;
    }

    let forecast24 = 0;
    for (let i = currentIdx + 1; i <= currentIdx + 24 && i < precipArr.length; i++) {
      forecast24 += Number(precipArr[i]) || 0;
    }

    const hourlyNext12h: PointWeatherWindSummary['hourlyNext12h'] = [];
    for (let i = currentIdx; i < Math.min(times.length, currentIdx + 12); i++) {
      hourlyNext12h.push({
        timeIso: times[i] || '',
        rainMm: parseFloat((Number(precipArr[i]) || 0).toFixed(1)),
        windSpeedKmh: parseFloat((Number(windSpdArr[i]) || 0).toFixed(1)),
        windDirectionDeg: Math.round(Number(windDirArr[i]) || 0),
      });
    }

    const precip1h = Number(current.precipitation ?? precipArr[currentIdx] ?? 0) || 0;
    const { rainState, rainStatusText } = classifyRainState(precip1h);
    const windSpeedKmh = Number(current.wind_speed_10m ?? windSpdArr[currentIdx] ?? 0) || 0;
    const windGustsKmh = Number(current.wind_gusts_10m ?? windSpeedKmh * 1.35) || 0;
    const windDirectionDeg = ((Math.round(Number(current.wind_direction_10m ?? windDirArr[currentIdx] ?? 45)) % 360) + 360) % 360;
    const windSector = degreesToCompassSector(windDirectionDeg);
    const beaufort = kmhToBeaufort(windSpeedKmh);
    const wmoCode = Number(current.weather_code ?? hourly.weather_code?.[currentIdx] ?? 1) || 0;

    return {
      lat: Number(raw?.latitude) || lat,
      lon: Number(raw?.longitude) || lon,
      temperatureC: parseFloat((Number(current.temperature_2m) || 28.0).toFixed(1)),
      apparentTemperatureC: parseFloat((Number(current.apparent_temperature) || 30.5).toFixed(1)),
      humidityPct: Math.round(Number(current.relative_humidity_2m) || 78),
      precipitation1hMm: parseFloat(precip1h.toFixed(1)),
      accumulated24hMm: parseFloat(accum24.toFixed(1)),
      forecast6hMm: parseFloat(forecast6.toFixed(1)),
      forecast24hMm: parseFloat(forecast24.toFixed(1)),
      rainState,
      rainStatusText,
      weatherDescription: decodeWmoWeatherCode(wmoCode),
      windSpeedKmh: parseFloat(windSpeedKmh.toFixed(1)),
      windGustsKmh: parseFloat(windGustsKmh.toFixed(1)),
      windDirectionDeg,
      windDirectionVi: windSector.labelVi,
      beaufortLevel: beaufort.level,
      beaufortLabelVi: beaufort.labelVi,
      hourlyNext12h,
      fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isLive: true,
    };
  }

  private static createFallbackPointRainWind(lat: number, lon: number): PointWeatherWindSummary {
    const fallback = this.createFallbackForecast(lat, lon);
    const beaufort = kmhToBeaufort(14.5);
    const dirDeg = 45;
    const sector = degreesToCompassSector(dirDeg);
    const { rainState, rainStatusText } = classifyRainState(fallback.current1hRain_mm);

    return {
      lat,
      lon,
      temperatureC: 28.0,
      apparentTemperatureC: 30.5,
      humidityPct: 80,
      precipitation1hMm: fallback.current1hRain_mm,
      accumulated24hMm: fallback.accumulated24h_mm,
      forecast6hMm: parseFloat((fallback.current1hRain_mm * 3.5).toFixed(1)),
      forecast24hMm: fallback.forecast24h_mm,
      rainState,
      rainStatusText,
      weatherDescription: fallback.weatherDescription,
      windSpeedKmh: 14.5,
      windGustsKmh: 21.0,
      windDirectionDeg: dirDeg,
      windDirectionVi: sector.labelVi,
      beaufortLevel: beaufort.level,
      beaufortLabelVi: beaufort.labelVi,
      hourlyNext12h: fallback.hourly.time.slice(24, 36).map((t, idx) => ({
        timeIso: t,
        rainMm: fallback.hourly.precipitation[24 + idx] ?? 0,
        windSpeedKmh: 14.5,
        windDirectionDeg: dirDeg,
      })),
      fetchedAt: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      isLive: false,
    };
  }

  /**
   * Nạp dữ liệu triều cường & mực nước biển (sea_level_height_msl) từ Open-Meteo Marine API
   * cho 4 vịnh ven biển Khánh Hòa (Nha Trang, Vân Phong/Ninh Hòa, Cam Ranh, Phan Rang).
   * Tự động fallback sang bản chụp offline `/data/hydro/marine_tide_khanhhoa.json`.
   */
  public static async fetchCoastalMarineTide(): Promise<CoastalMarineTideBay[]> {
    const cacheKey = 'open_meteo_marine_tide_khanhhoa_v1';
    return OfflineCacheService.getOrFetch<CoastalMarineTideBay[]>(
      cacheKey,
      async () => {
        const baysMeta = [
          { id: 'vinh_nha_trang', name: 'Vịnh Nha Trang', estuary: 'Cửa Sông Cái Nha Trang', region_ids: ['nha_trang', 'dien_khanh'], lat: 12.24, lon: 109.22 },
          { id: 'vinh_van_phong', name: 'Vịnh Vân Phong / Ninh Hòa', estuary: 'Cửa Sông Dinh / Đầm Nha Phu', region_ids: ['ninh_hoa', 'van_ninh'], lat: 12.5, lon: 109.25 },
          { id: 'vinh_cam_ranh', name: 'Vịnh Cam Ranh', estuary: 'Vịnh Cam Ranh / Đầm Thủy Triều', region_ids: ['cam_ranh', 'cam_lam'], lat: 11.9, lon: 109.2 },
          { id: 'vinh_phan_rang', name: 'Vịnh Phan Rang', estuary: 'Cửa Sông Cái PR / Đầm Nại', region_ids: ['phan_rang', 'ninh_hai', 'ninh_phuoc', 'thuan_nam'], lat: 11.55, lon: 109.05 },
        ];
        const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

        try {
          const lats = baysMeta.map((b) => b.lat).join(',');
          const lons = baysMeta.map((b) => b.lon).join(',');
          const url = `https://marine-api.open-meteo.com/v1/marine?latitude=${lats}&longitude=${lons}&hourly=wave_height,sea_level_height_msl,ocean_current_velocity&forecast_days=3&timezone=Asia/Ho_Chi_Minh`;
          const res = await fetch(url);
          if (!res.ok) throw new Error(`Marine API HTTP ${res.status}`);
          const raw = await res.json();
          const items = Array.isArray(raw) ? raw : [raw];
          return baysMeta.map((b, idx) => {
            const hourly = items[idx]?.hourly || {};
            const sls: number[] = (hourly.sea_level_height_msl || []).filter((v: unknown): v is number => typeof v === 'number');
            const wvs: number[] = (hourly.wave_height || []).filter((v: unknown): v is number => typeof v === 'number');
            const curs: number[] = (hourly.ocean_current_velocity || []).filter((v: unknown): v is number => typeof v === 'number');
            const curSl = sls.length > 0 ? Number(sls[0].toFixed(2)) : 0;
            const peakSl = sls.length > 0 ? Number(Math.max(...sls).toFixed(2)) : 0;
            const minSl = sls.length > 0 ? Number(Math.min(...sls).toFixed(2)) : 0;
            return {
              id: b.id,
              name: b.name,
              estuary: b.estuary,
              region_ids: b.region_ids,
              coordinates: [b.lon, b.lat],
              current_sea_level_msl_m: curSl,
              peak_72h_sea_level_msl_m: peakSl,
              min_72h_sea_level_msl_m: minSl,
              tidal_range_m: Number((peakSl - minSl).toFixed(2)),
              recommended_tide_offset_m: Number(Math.max(0, peakSl).toFixed(2)),
              peak_72h_wave_height_m: wvs.length > 0 ? Number(Math.max(...wvs).toFixed(2)) : 0,
              mean_ocean_current_mps: curs.length > 0 ? Number((curs.reduce((a, c) => a + c, 0) / curs.length).toFixed(2)) : 0,
              isLive: true,
              fetchedAt: timeStr,
            };
          });
        } catch {
          try {
            const res = await fetch('/data/hydro/marine_tide_khanhhoa.json');
            if (res.ok) {
              const local = await res.json();
              const bays = Array.isArray(local?.bays) ? local.bays : [];
              return bays.map((b: any) => ({
                id: b.id,
                name: b.name,
                estuary: b.estuary,
                region_ids: b.region_ids || [],
                coordinates: b.coordinates || [109.22, 12.24],
                current_sea_level_msl_m: Number(b.current_sea_level_msl_m ?? 0),
                peak_72h_sea_level_msl_m: Number(b.peak_72h_sea_level_msl_m ?? 0),
                min_72h_sea_level_msl_m: Number(b.min_72h_sea_level_msl_m ?? 0),
                tidal_range_m: Number(b.tidal_range_m ?? 0),
                recommended_tide_offset_m: Number(b.recommended_tide_offset_m ?? 0),
                peak_72h_wave_height_m: Number(b.peak_72h_wave_height_m ?? 0),
                mean_ocean_current_mps: Number(b.mean_ocean_current_mps ?? 0),
                isLive: false,
                fetchedAt: timeStr,
              }));
            }
          } catch {
            // Bỏ qua nếu môi trường Node test không có fetch tới file tĩnh
          }
          return [];
        }
      },
      30 * 60 * 1000
    );
  }

  /**
   * Dữ liệu khí tượng & lũ dự phòng ngoại tuyến cho từng khu vực
   */
  private static createFallbackMultiRegionWeather(
    stationsRef?: Array<{ id: string; name: string; alert_status?: string; water_level_m?: number; trend?: 'up' | 'down' | 'stable' }>
  ): DistrictRegionalWeatherFlood[] {
    const timeStr = new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    // Các biến thiên địa phương chân thực
    const localVariations: Record<string, { temp: number; appTemp: number; rain1h: number; rain24h: number; hum: number; wind: number; code: number }> = {
      nha_trang: { temp: 28.5, appTemp: 31.0, rain1h: 0.0, rain24h: 3.2, hum: 78, wind: 14.5, code: 2 },
      ninh_hoa: { temp: 28.0, appTemp: 30.5, rain1h: 1.2, rain24h: 12.5, hum: 82, wind: 9.8, code: 61 },
      dien_khanh: { temp: 27.8, appTemp: 30.2, rain1h: 0.5, rain24h: 8.4, hum: 84, wind: 8.0, code: 61 },
      cam_ranh: { temp: 29.2, appTemp: 32.1, rain1h: 0.0, rain24h: 1.5, hum: 74, wind: 18.0, code: 1 },
      cam_lam: { temp: 27.0, appTemp: 29.5, rain1h: 6.5, rain24h: 38.0, hum: 88, wind: 12.0, code: 63 },
      van_ninh: { temp: 28.2, appTemp: 31.0, rain1h: 0.0, rain24h: 4.8, hum: 79, wind: 15.2, code: 2 },
      khanh_vinh: { temp: 25.4, appTemp: 27.2, rain1h: 12.0, rain24h: 64.0, hum: 92, wind: 10.5, code: 65 },
      khanh_son: { temp: 24.8, appTemp: 26.5, rain1h: 4.5, rain24h: 42.0, hum: 90, wind: 7.2, code: 61 },
      phan_rang: { temp: 30.2, appTemp: 33.5, rain1h: 0.0, rain24h: 0.5, hum: 68, wind: 20.0, code: 1 },
      ninh_son: { temp: 29.0, appTemp: 31.8, rain1h: 0.8, rain24h: 6.2, hum: 72, wind: 11.0, code: 2 },
      thuan_nam: { temp: 30.0, appTemp: 33.0, rain1h: 0.0, rain24h: 0.0, hum: 66, wind: 24.0, code: 0 },
    };

    return REGIONAL_AREAS_CONFIG.map((cfg) => {
      const vars = localVariations[cfg.id] || { temp: 28.0, appTemp: 30.5, rain1h: 0.0, rain24h: 5.0, hum: 80, wind: 12.0, code: 2 };
      const isRaining = vars.rain1h > 0;
      const { rainState, rainStatusText } = classifyRainState(vars.rain1h);

      const linkedStation = stationsRef?.find((st) => st.id === cfg.relatedStationId);
      const stationAlert = linkedStation?.alert_status;
      const waterLevel = linkedStation?.water_level_m;
      const trend = linkedStation?.trend;

      const { floodRiskLevel, floodRiskText, actionAdvice } = this.evaluateRegionalFloodRisk(
        vars.rain24h,
        vars.rain1h,
        stationAlert,
        cfg.name
      );

      return {
        id: cfg.id,
        name: cfg.name,
        shortName: cfg.shortName,
        province: cfg.province,
        coordinates: cfg.coordinates,
        camera: cfg.camera,
        isRaining,
        rainState,
        rainStatusText,
        temperature_c: vars.temp,
        apparent_temperature_c: vars.appTemp,
        precipitation_1h_mm: vars.rain1h,
        accumulated_24h_mm: vars.rain24h,
        forecast_24h_mm: parseFloat((vars.rain24h * 0.8).toFixed(1)),
        relative_humidity_pct: vars.hum,
        wind_speed_kmh: vars.wind,
        weather_code: vars.code,
        weather_description: decodeWmoWeatherCode(vars.code),
        floodRiskLevel,
        floodRiskText,
        relatedRiver: cfg.relatedRiver,
        relatedStationId: cfg.relatedStationId,
        relatedStationName: cfg.relatedStationName,
        riverWaterLevel_m: waterLevel,
        riverTrend: trend,
        floodVulnerableAreas: cfg.floodVulnerableAreas,
        actionAdvice,
        fetchedAt: timeStr,
        isLive: false,
      };
    });
  }
}

/**
 * src/models/simulation/historicalReplayEngine.ts
 * Bộ Mô Phỏng Phát Lại Sự Kiện Lũ Lịch Sử (Historical Flood Event Replay Engine)
 * Tầng Mô Hình & Thuật Toán (Logic Layer) - Thay thế hoàn toàn hàm số ngẫu nhiên Math.random()
 *
 * Cho phép phát lại diễn biến thực tế của Trận lũ lịch sử Bão số 12 (Damrey - 11/2017)
 * theo dòng thời gian Timeline Bar (0h -> 72h) với nội suy mượt mà từng giờ.
 */

import { OfflineCacheService } from '../../data/cache/offlineCache';

export interface HistoricalFloodArea {
  id: string;
  name: string;
  district: string;
  mechanism: 'river' | 'pluvial' | 'combined';
  coordinates: [number, number];
  cameraZoom: number;
  cameraPitch: number;
  cameraBearing: number;
  observedPeakDepthNote: string;
}

export interface TimelineStep {
  hour: number;
  description: string;
  stationLevels: Record<string, number>;
  reservoirInflows: Record<string, number>;
  reservoirOutflows: Record<string, number>;
  spillwayOpen: Record<string, boolean>;
  rainIntensity: Record<string, number>;
}

export interface HistoricalFloodEvent {
  id: string;
  year?: number;
  shortTitle?: string;
  name: string;
  startDate: string;
  peakDate: string;
  durationHours: number;
  peakHour?: number;
  floodMechanism?: 'fluvial_dominant' | 'pluvial_urban' | 'extreme_combined';
  riverSurgeScale?: number;
  pluvialIntensityPeak?: number;
  summary: string;
  dataSourceNote?: string;
  peakWaterLevels: Record<string, number>;
  affectedAreas?: HistoricalFloodArea[];
  timelineSteps: TimelineStep[];
}

export interface HistoricalHydrologyCurveState {
  eventId: string;
  hour: number;
  phase: 'baseline' | 'rising' | 'peak' | 'receding';
  riverRiseFactor: number;
  pluvialPondingFactor: number;
  nhaTrangRainMmh: number;
  stepDescription: string;
}

export interface ReplayStationState {
  id: string;
  water_level_m: number;
  flow_rate_m3s: number;
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  trend: 'up' | 'down' | 'stable';
}

export interface ReplayReservoirState {
  id: string;
  inflow_m3s: number;
  outflow_m3s: number;
  spillway_open: boolean;
  capacity_pct: number;
  water_level_m: number;
  status: 'normal' | 'rising' | 'discharging' | 'critical';
}

export interface ReplayRainStationState {
  id: string;
  rainfall_1h_mm: number;
  rainfall_24h_mm: number;
  alert_status: 'normal' | 'heavy' | 'very_heavy' | 'extreme';
}

export interface ReplayFrame {
  hour: number;
  stepDescription: string;
  stations: Record<string, ReplayStationState>;
  reservoirs: Record<string, ReplayReservoirState>;
  rainStations: Record<string, ReplayRainStationState>;
  isPeakHour: boolean;
}

export class HistoricalReplayEngine {
  private static instance: HistoricalReplayEngine | null = null;
  private events: Map<string, HistoricalFloodEvent> = new Map();
  private activeEventId: string = 'damrey_2017';
  private isLoaded = false;

  public static getInstance(): HistoricalReplayEngine {
    if (!HistoricalReplayEngine.instance) {
      HistoricalReplayEngine.instance = new HistoricalReplayEngine();
    }
    return HistoricalReplayEngine.instance;
  }

  /**
   * Nạp danh mục kịch bản lũ lịch sử từ tệp JSON
   */
  public async loadEvents(url = '/data/flood/historical_flood_events.json'): Promise<void> {
    if (this.isLoaded) return;

    if (typeof window === 'undefined') {
      this.initEmbeddedEvent();
      this.isLoaded = true;
      return;
    }

    try {
      const data = await OfflineCacheService.getOrFetch<{ events: HistoricalFloodEvent[] }>(
        'fvm_historical_flood_events',
        async () => {
          const res = await fetch(url);
          if (!res.ok) {
            throw new Error(`Không thể nạp tệp sự kiện lũ: ${res.status}`);
          }
          return res.json();
        },
        7 * 24 * 60 * 60 * 1000
      );

      if (data && data.events) {
        data.events.forEach((ev) => this.events.set(ev.id, ev));
        this.isLoaded = true;
      }
    } catch (err) {
      console.warn('[HistoricalReplayEngine] Nạp dữ liệu qua mạng lỗi, sử dụng fallback cấu hình sẵn:', err);
      this.initEmbeddedEvent();
      this.isLoaded = true;
    }
  }

  /**
   * Khởi tạo sự kiện Damrey 2017 sẵn có trong RAM khi chạy kiểm thử hoặc offline
   */
  public initEmbeddedEvent(): void {
    const damrey: HistoricalFloodEvent = {
      id: 'damrey_2017',
      year: 2017,
      shortTitle: 'Lũ 2017 (Bão Damrey)',
      name: 'Lũ lịch sử Bão số 12 (Damrey - 11/2017)',
      startDate: '2017-11-03T00:00:00+07:00',
      peakDate: '2017-11-05T06:00:00+07:00',
      durationHours: 72,
      peakHour: 32,
      floodMechanism: 'fluvial_dominant',
      riverSurgeScale: 1.0,
      pluvialIntensityPeak: 0.72,
      summary: 'Trận lũ lịch sử lớn nhất 30 năm qua tại Khánh Hòa; mực nước Đồng Trăng đạt đỉnh 12.18m.',
      dataSourceNote: 'Mốc đỉnh trạm theo số liệu lịch sử công bố (Đồng Trăng 12,18 m, Ninh Hòa 6,92 m); giờ trung gian nội suy 72h.',
      peakWaterLevels: {
        'KH-TV-01': 12.18, 'KH-TV-02': 6.92, 'KH-TV-03': 6.45, 'KH-TV-04': 15.60,
        'NT-TV-01': 39.20, 'NT-TV-02': 4.75, 'NT-TV-03': 12.30, 'KH-TV-05': 3.85, 'KH-TV-06': 33.40
      },
      affectedAreas: [
        {
          id: 'vp_2017',
          name: 'Vĩnh Phương – Hạ lưu Sông Cái',
          district: 'Phường Bắc Nha Trang',
          mechanism: 'combined',
          coordinates: [109.1522, 12.2824],
          cameraZoom: 13.4,
          cameraPitch: 52,
          cameraBearing: -15,
          observedPeakDepthNote: 'Ngập sâu 1,5–3,1 m (đối chứng Sentinel-1 SAR)'
        },
        {
          id: 'vn_2017',
          name: 'Vĩnh Ngọc – Vĩnh Thạnh',
          district: 'Phường Tây Nha Trang',
          mechanism: 'combined',
          coordinates: [109.1650, 12.2650],
          cameraZoom: 13.5,
          cameraPitch: 54,
          cameraBearing: -20,
          observedPeakDepthNote: 'Ngập sâu ven Sông Cái 1,2–2,2 m'
        },
        {
          id: 'dk_2017',
          name: 'Đồng trũng Diên Khánh – Diên Điền',
          district: 'Xã Diên Khánh',
          mechanism: 'river',
          coordinates: [109.0944, 12.2611],
          cameraZoom: 13.1,
          cameraPitch: 50,
          cameraBearing: -10,
          observedPeakDepthNote: 'Nước sông Cái tràn bãi bồi ngập 1,5–2,4 m'
        },
        {
          id: 'nh_2017',
          name: 'Hạ lưu Sông Dinh – Ninh Hòa',
          district: 'Phường Ninh Hòa',
          mechanism: 'river',
          coordinates: [109.1306, 12.4961],
          cameraZoom: 13.0,
          cameraPitch: 52,
          cameraBearing: 0,
          observedPeakDepthNote: 'Trạm Ninh Hòa đạt 6,92 m, ngập đồng bằng hạ lưu'
        }
      ],
      timelineSteps: [
        {
          hour: 0,
          description: 'Mưa rải rác trước bão, mực nước thấp.',
          stationLevels: {
            'KH-TV-01': 4.20, 'KH-TV-02': 2.10, 'KH-TV-03': 2.40, 'KH-TV-04': 5.80,
            'NT-TV-01': 28.50, 'NT-TV-02': 1.20, 'NT-TV-03': 5.20, 'KH-TV-05': 1.00, 'KH-TV-06': 18.20
          },
          reservoirInflows: { 'KH-HO-01': 45, 'KH-HO-02': 22, 'NT-HO-01': 55, 'NT-HO-02': 48 },
          reservoirOutflows: { 'KH-HO-01': 15, 'KH-HO-02': 8, 'NT-HO-01': 20, 'NT-HO-02': 15 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 8.5, KhanhVinh: 12.0, NinhHoa: 6.5, NhaTrang: 5.0, PhanRang: 4.0 }
        },
        {
          hour: 12,
          description: 'Bão áp sát bờ biển, gió giật mạnh, mưa lớn, các sông vượt Báo động 1.',
          stationLevels: {
            'KH-TV-01': 8.25, 'KH-TV-02': 4.65, 'KH-TV-03': 4.35, 'KH-TV-04': 12.20,
            'NT-TV-01': 36.20, 'NT-TV-02': 2.65, 'NT-TV-03': 8.80, 'KH-TV-05': 2.10, 'KH-TV-06': 28.40
          },
          reservoirInflows: { 'KH-HO-01': 210, 'KH-HO-02': 85, 'NT-HO-01': 280, 'NT-HO-02': 220 },
          reservoirOutflows: { 'KH-HO-01': 80, 'KH-HO-02': 35, 'NT-HO-01': 120, 'NT-HO-02': 95 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': false, 'NT-HO-01': true, 'NT-HO-02': true },
          rainIntensity: { HonBa: 32.0, KhanhVinh: 45.0, NinhHoa: 38.0, NhaTrang: 28.0, PhanRang: 18.0 }
        },
        {
          hour: 24,
          description: 'Bão đổ bộ tâm bão qua Khánh Hòa, mưa xối xả, nước sông vượt Báo động 2.',
          stationLevels: {
            'KH-TV-01': 10.60, 'KH-TV-02': 5.85, 'KH-TV-03': 5.40, 'KH-TV-04': 14.20,
            'NT-TV-01': 38.10, 'NT-TV-02': 3.80, 'NT-TV-03': 10.80, 'KH-TV-05': 3.10, 'KH-TV-06': 31.50
          },
          reservoirInflows: { 'KH-HO-01': 450, 'KH-HO-02': 155, 'NT-HO-01': 560, 'NT-HO-02': 440 },
          reservoirOutflows: { 'KH-HO-01': 320, 'KH-HO-02': 95, 'NT-HO-01': 380, 'NT-HO-02': 310 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': true, 'NT-HO-01': true, 'NT-HO-02': true },
          rainIntensity: { HonBa: 58.0, KhanhVinh: 68.0, NinhHoa: 52.0, NhaTrang: 42.0, PhanRang: 29.0 }
        },
        {
          hour: 32,
          description: 'ĐỈNH LŨ LỊCH SỬ: Trạm Đồng Trăng đạt 12.18m (+1.18m trên BĐ3). Hạ lưu ngập sâu.',
          stationLevels: {
            'KH-TV-01': 12.18, 'KH-TV-02': 6.92, 'KH-TV-03': 6.45, 'KH-TV-04': 15.60,
            'NT-TV-01': 39.20, 'NT-TV-02': 4.75, 'NT-TV-03': 12.30, 'KH-TV-05': 3.85, 'KH-TV-06': 33.40
          },
          reservoirInflows: { 'KH-HO-01': 580, 'KH-HO-02': 180, 'NT-HO-01': 680, 'NT-HO-02': 520 },
          reservoirOutflows: { 'KH-HO-01': 480, 'KH-HO-02': 140, 'NT-HO-01': 540, 'NT-HO-02': 410 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': true, 'NT-HO-01': true, 'NT-HO-02': true },
          rainIntensity: { HonBa: 72.0, KhanhVinh: 84.0, NinhHoa: 62.0, NhaTrang: 54.0, PhanRang: 36.0 }
        },
        {
          hour: 48,
          description: 'Lũ thượng nguồn bắt đầu hạ, nước rút chậm tại các xã hạ lưu Nha Trang và Ninh Hòa.',
          stationLevels: {
            'KH-TV-01': 9.80, 'KH-TV-02': 5.60, 'KH-TV-03': 5.10, 'KH-TV-04': 13.00,
            'NT-TV-01': 37.10, 'NT-TV-02': 3.50, 'NT-TV-03': 9.60, 'KH-TV-05': 2.80, 'KH-TV-06': 29.20
          },
          reservoirInflows: { 'KH-HO-01': 220, 'KH-HO-02': 70, 'NT-HO-01': 250, 'NT-HO-02': 190 },
          reservoirOutflows: { 'KH-HO-01': 240, 'KH-HO-02': 80, 'NT-HO-01': 280, 'NT-HO-02': 210 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': true, 'NT-HO-01': true, 'NT-HO-02': true },
          rainIntensity: { HonBa: 15.0, KhanhVinh: 18.0, NinhHoa: 12.0, NhaTrang: 8.0, PhanRang: 5.0 }
        },
        {
          hour: 72,
          description: 'Lũ rút hoàn toàn về mức nền dưới Báo động 1 (mô phỏng).',
          stationLevels: {
            'KH-TV-01': 5.40, 'KH-TV-02': 2.80, 'KH-TV-03': 2.90, 'KH-TV-04': 7.20,
            'NT-TV-01': 30.10, 'NT-TV-02': 1.60, 'NT-TV-03': 5.90, 'KH-TV-05': 1.20, 'KH-TV-06': 20.50
          },
          reservoirInflows: { 'KH-HO-01': 48, 'KH-HO-02': 24, 'NT-HO-01': 60, 'NT-HO-02': 50 },
          reservoirOutflows: { 'KH-HO-01': 20, 'KH-HO-02': 10, 'NT-HO-01': 25, 'NT-HO-02': 20 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 0.5, KhanhVinh: 1.0, NinhHoa: 0.0, NhaTrang: 0.0, PhanRang: 0.0 }
        }
      ]
    };

    this.events.set('damrey_2017', damrey);

    const toraji2018: HistoricalFloodEvent = {
      id: 'toraji_2018',
      year: 2018,
      shortTitle: 'Lũ 2018 (Bão Toraji)',
      name: 'Mưa Lũ Đô Thị Bão số 8 Toraji (11/2018)',
      startDate: '2018-11-17T18:00:00+07:00',
      peakDate: '2018-11-18T12:00:00+07:00',
      durationHours: 72,
      peakHour: 22,
      floodMechanism: 'pluvial_urban',
      riverSurgeScale: 0.45,
      pluvialIntensityPeak: 1.15,
      summary: 'Mưa cực đoan 235 mm/3h (tổng 380 mm) gây ngập úng trũng kín nội đô Nha Trang 0,6–1,0 m dù Đồng Trăng chỉ đạt 8,57 m (> BĐ1).',
      dataSourceNote: 'Mốc thực đo: mưa Nha Trang 235 mm/3h, tổng 380 mm; Đồng Trăng 8,57 m (18/11) & 9,84 m (25/11); Ninh Hòa 5,05 m; hồ Suối Dầu xả 68,2 m³/s.',
      peakWaterLevels: {
        'KH-TV-01': 8.57, 'KH-TV-02': 5.05, 'KH-TV-03': 4.95, 'KH-TV-04': 3.80,
        'NT-TV-01': 4.20, 'NT-TV-02': 7.60, 'NT-TV-03': 3.40, 'KH-TV-05': 2.40, 'KH-TV-06': 26.80
      },
      affectedAreas: [
        {
          id: 'ph_2018',
          name: 'Phước Hải – Phước Long (Trũng nội đô)',
          district: 'Phường Nam Nha Trang',
          mechanism: 'pluvial',
          coordinates: [109.1800, 12.2250],
          cameraZoom: 13.8,
          cameraPitch: 52,
          cameraBearing: -20,
          observedPeakDepthNote: 'Ngập úng trũng kín 0,6–1,0 m do mưa 235 mm/3h không thoát kịp'
        },
        {
          id: 'vt_2018',
          name: 'KĐT Vĩnh Thái – Mỹ Gia',
          district: 'Phường Tây Nha Trang',
          mechanism: 'pluvial',
          coordinates: [109.1670, 12.2380],
          cameraZoom: 13.6,
          cameraPitch: 54,
          cameraBearing: -15,
          observedPeakDepthNote: 'Ngập sâu 0,6–1,0 m tại vùng trũng đô thị hóa'
        },
        {
          id: 'vtr_2018',
          name: 'Phường Vĩnh Trường – Bình Tân',
          district: 'Phường Nam Nha Trang',
          mechanism: 'pluvial',
          coordinates: [109.1930, 12.2080],
          cameraZoom: 13.7,
          cameraPitch: 52,
          cameraBearing: -25,
          observedPeakDepthNote: 'Ngập cục bộ trũng kín ven biển và chân đồi'
        },
        {
          id: 'd2310_2018',
          name: 'Trục 23/10 – Vĩnh Hiệp – Vĩnh Ngọc',
          district: 'Phường Tây Nha Trang',
          mechanism: 'combined',
          coordinates: [109.1520, 12.2510],
          cameraZoom: 13.5,
          cameraPitch: 52,
          cameraBearing: -10,
          observedPeakDepthNote: 'Ngập tuyến 23/10 sâu 0,5–0,9 m, giao thông tê liệt'
        }
      ],
      timelineSteps: [
        {
          hour: 0,
          description: 'Đêm 17/11: Hoàn lưu bão số 8 gây mưa vừa tại Nha Trang, mực nước sông còn dưới BĐ1.',
          stationLevels: { 'KH-TV-01': 4.10, 'KH-TV-02': 2.30, 'KH-TV-03': 2.40, 'KH-TV-04': 1.90, 'NT-TV-01': 2.60, 'NT-TV-02': 4.80, 'NT-TV-03': 2.10, 'KH-TV-05': 1.10, 'KH-TV-06': 19.00 },
          reservoirInflows: { 'KH-HO-01': 35, 'KH-HO-02': 28, 'NT-HO-01': 40, 'NT-HO-02': 32 },
          reservoirOutflows: { 'KH-HO-01': 12, 'KH-HO-02': 10, 'NT-HO-01': 15, 'NT-HO-02': 12 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 18, KhanhVinh: 14, NinhHoa: 15, NhaTrang: 28, PhanRang: 6 }
        },
        {
          hour: 22,
          description: 'ĐỈNH NGẬP ĐÔ THỊ 18/11: Mưa 235 mm/3h (tổng 380 mm), Vĩnh Thái – Phước Hải – Vĩnh Trường ngập 0,6–1,0 m.',
          stationLevels: { 'KH-TV-01': 8.57, 'KH-TV-02': 5.05, 'KH-TV-03': 4.95, 'KH-TV-04': 3.80, 'NT-TV-01': 4.20, 'NT-TV-02': 7.60, 'NT-TV-03': 3.40, 'KH-TV-05': 2.40, 'KH-TV-06': 26.80 },
          reservoirInflows: { 'KH-HO-01': 160, 'KH-HO-02': 110, 'NT-HO-01': 120, 'NT-HO-02': 95 },
          reservoirOutflows: { 'KH-HO-01': 75, 'KH-HO-02': 68.2, 'NT-HO-01': 55, 'NT-HO-02': 42 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': true, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 48, KhanhVinh: 38, NinhHoa: 42, NhaTrang: 86, PhanRang: 16 }
        },
        {
          hour: 48,
          description: 'Mưa ngừng hẳn, nước tại các vùng trũng nội đô rút chậm.',
          stationLevels: { 'KH-TV-01': 5.60, 'KH-TV-02': 3.20, 'KH-TV-03': 3.10, 'KH-TV-04': 2.40, 'NT-TV-01': 3.00, 'NT-TV-02': 5.40, 'NT-TV-03': 2.30, 'KH-TV-05': 1.50, 'KH-TV-06': 21.00 },
          reservoirInflows: { 'KH-HO-01': 52, 'KH-HO-02': 32, 'NT-HO-01': 45, 'NT-HO-02': 35 },
          reservoirOutflows: { 'KH-HO-01': 30, 'KH-HO-02': 20, 'NT-HO-01': 25, 'NT-HO-02': 20 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 1, KhanhVinh: 1, NinhHoa: 0, NhaTrang: 0, PhanRang: 0 }
        },
        {
          hour: 72,
          description: 'Nước rút cạn hoàn toàn khỏi các khu đô thị trũng thấp Nha Trang.',
          stationLevels: { 'KH-TV-01': 4.30, 'KH-TV-02': 2.40, 'KH-TV-03': 2.50, 'KH-TV-04': 1.95, 'NT-TV-01': 2.70, 'NT-TV-02': 4.90, 'NT-TV-03': 2.10, 'KH-TV-05': 1.15, 'KH-TV-06': 19.20 },
          reservoirInflows: { 'KH-HO-01': 36, 'KH-HO-02': 22, 'NT-HO-01': 35, 'NT-HO-02': 28 },
          reservoirOutflows: { 'KH-HO-01': 15, 'KH-HO-02': 10, 'NT-HO-01': 15, 'NT-HO-02': 12 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 0, KhanhVinh: 0, NinhHoa: 0, NhaTrang: 0, PhanRang: 0 }
        }
      ]
    };
    this.events.set('toraji_2018', toraji2018);

    const flood2025: HistoricalFloodEvent = {
      id: 'flood_2025',
      year: 2025,
      shortTitle: 'Lũ 2025 (Kỷ lục 11/2025)',
      name: 'Mưa Lũ Lịch Sử Tháng 11/2025 (Khánh Hòa – Ninh Thuận)',
      startDate: '2025-11-18T18:00:00+07:00',
      peakDate: '2025-11-20T05:00:00+07:00',
      durationHours: 72,
      peakHour: 30,
      floodMechanism: 'extreme_combined',
      riverSurgeScale: 1.24,
      pluvialIntensityPeak: 1.32,
      summary: 'Đỉnh lũ Đồng Trăng 13,14 m (+2,14 m trên BĐ3), Ninh Hòa 6,73 m (vượt mốc 1986), Tân Mỹ 40,25 m; ngập sâu 1–3 m diện rộng trước khi rút 21–22/11.',
      dataSourceNote: 'Mốc thực đo 19–20/11/2025: Đồng Trăng 13,14 m, Ninh Hòa 6,73 m, Tân Mỹ 40,25 m, Phan Rang 4,85 m; Đá Bàn xả 186,5 m³/s, Suối Dầu 74,3 m³/s.',
      peakWaterLevels: {
        'KH-TV-01': 13.14, 'KH-TV-02': 6.73, 'KH-TV-03': 7.65, 'KH-TV-04': 5.85,
        'NT-TV-01': 4.85, 'NT-TV-02': 40.25, 'NT-TV-03': 7.10, 'KH-TV-05': 4.30, 'KH-TV-06': 34.80
      },
      affectedAreas: [
        {
          id: 'tay_nt_2025',
          name: 'Tây Nha Trang (Võ Cang – Võ Cạnh – Lư Cấm)',
          district: 'Phường Tây Nha Trang',
          mechanism: 'combined',
          coordinates: [109.1380, 12.2560],
          cameraZoom: 13.4,
          cameraPitch: 54,
          cameraBearing: -15,
          observedPeakDepthNote: 'Ngập sâu gần 2 m trong đêm 19–20/11'
        },
        {
          id: 'vp_2025',
          name: 'Bắc Nha Trang (Vĩnh Phương – Vĩnh Ngọc)',
          district: 'Phường Bắc Nha Trang',
          mechanism: 'combined',
          coordinates: [109.1522, 12.2824],
          cameraZoom: 13.3,
          cameraPitch: 52,
          cameraBearing: -20,
          observedPeakDepthNote: 'Đồng Trăng đạt đỉnh 13,14 m (+2,14 m BĐ3)'
        },
        {
          id: 'ph_2025',
          name: 'Nam Nha Trang (Phước Hải – Vĩnh Thái – Vĩnh Trường)',
          district: 'Phường Nam Nha Trang',
          mechanism: 'pluvial',
          coordinates: [109.1800, 12.2250],
          cameraZoom: 13.4,
          cameraPitch: 52,
          cameraBearing: -18,
          observedPeakDepthNote: 'Ngập úng đô thị kết hợp mưa lớn và triều cường'
        },
        {
          id: 'nh_2025',
          name: 'Ninh Hòa (Sông Dinh – Vượt mốc 1986)',
          district: 'Phường Ninh Hòa',
          mechanism: 'river',
          coordinates: [109.1306, 12.4961],
          cameraZoom: 13.0,
          cameraPitch: 52,
          cameraBearing: 0,
          observedPeakDepthNote: 'Ninh Hòa đạt 6,73 m (> BĐ3 1,03 m), hồ Đá Bàn xả 186,5 m³/s'
        },
        {
          id: 'pr_2025',
          name: 'Hạ lưu Sông Cái Phan Rang – An Hải',
          district: 'Phường Phan Rang',
          mechanism: 'river',
          coordinates: [109.0150, 11.5580],
          cameraZoom: 13.0,
          cameraPitch: 52,
          cameraBearing: -10,
          observedPeakDepthNote: 'Tân Mỹ đạt 40,25 m, Phan Rang 4,85 m; ngập 1–3 m'
        }
      ],
      timelineSteps: [
        {
          hour: 0,
          description: 'Chiều tối 18/11: Mưa lớn dồn dập từ thượng nguồn, mực nước sông bắt đầu lên.',
          stationLevels: { 'KH-TV-01': 5.60, 'KH-TV-02': 3.10, 'KH-TV-03': 3.20, 'KH-TV-04': 2.40, 'NT-TV-01': 1.90, 'NT-TV-02': 31.20, 'NT-TV-03': 3.10, 'KH-TV-05': 1.35, 'KH-TV-06': 21.50 },
          reservoirInflows: { 'KH-HO-01': 85, 'KH-HO-02': 38, 'NT-HO-01': 180, 'NT-HO-02': 110 },
          reservoirOutflows: { 'KH-HO-01': 35, 'KH-HO-02': 18, 'NT-HO-01': 65, 'NT-HO-02': 45 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': true, 'NT-HO-02': false },
          rainIntensity: { HonBa: 28, KhanhVinh: 34, NinhHoa: 22, NhaTrang: 20, PhanRang: 24 }
        },
        {
          hour: 30,
          description: 'ĐỈNH LŨ KỶ LỤC 20/11: Đồng Trăng 13,14 m, Ninh Hòa 6,73 m, Tân Mỹ 40,25 m, Phan Rang 4,85 m.',
          stationLevels: { 'KH-TV-01': 13.14, 'KH-TV-02': 6.73, 'KH-TV-03': 7.65, 'KH-TV-04': 5.85, 'NT-TV-01': 4.85, 'NT-TV-02': 40.25, 'NT-TV-03': 7.10, 'KH-TV-05': 4.30, 'KH-TV-06': 34.80 },
          reservoirInflows: { 'KH-HO-01': 420, 'KH-HO-02': 165, 'NT-HO-01': 1280, 'NT-HO-02': 580 },
          reservoirOutflows: { 'KH-HO-01': 240, 'KH-HO-02': 95, 'NT-HO-01': 1230, 'NT-HO-02': 460 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': true, 'NT-HO-01': true, 'NT-HO-02': true },
          rainIntensity: { HonBa: 88, KhanhVinh: 96, NinhHoa: 74, NhaTrang: 66, PhanRang: 62 }
        },
        {
          hour: 56,
          description: 'Ngày 21–22/11: Mưa đã ngừng, các hồ giảm xả, nước rút dần khỏi vùng dân cư.',
          stationLevels: { 'KH-TV-01': 8.95, 'KH-TV-02': 4.60, 'KH-TV-03': 4.80, 'KH-TV-04': 3.40, 'NT-TV-01': 2.95, 'NT-TV-02': 34.50, 'NT-TV-03': 4.10, 'KH-TV-05': 2.35, 'KH-TV-06': 26.80 },
          reservoirInflows: { 'KH-HO-01': 95, 'KH-HO-02': 42, 'NT-HO-01': 190, 'NT-HO-02': 130 },
          reservoirOutflows: { 'KH-HO-01': 80, 'KH-HO-02': 35, 'NT-HO-01': 160, 'NT-HO-02': 110 },
          spillwayOpen: { 'KH-HO-01': true, 'KH-HO-02': false, 'NT-HO-01': true, 'NT-HO-02': false },
          rainIntensity: { HonBa: 1, KhanhVinh: 1.5, NinhHoa: 0.5, NhaTrang: 0.5, PhanRang: 0 }
        },
        {
          hour: 72,
          description: 'Cuối ngày 22/11: Lũ rút hoàn toàn về dưới Báo động 1.',
          stationLevels: { 'KH-TV-01': 5.60, 'KH-TV-02': 2.90, 'KH-TV-03': 2.95, 'KH-TV-04': 2.15, 'NT-TV-01': 2.10, 'NT-TV-02': 30.80, 'NT-TV-03': 3.00, 'KH-TV-05': 1.35, 'KH-TV-06': 21.00 },
          reservoirInflows: { 'KH-HO-01': 48, 'KH-HO-02': 24, 'NT-HO-01': 70, 'NT-HO-02': 52 },
          reservoirOutflows: { 'KH-HO-01': 24, 'KH-HO-02': 12, 'NT-HO-01': 32, 'NT-HO-02': 22 },
          spillwayOpen: { 'KH-HO-01': false, 'KH-HO-02': false, 'NT-HO-01': false, 'NT-HO-02': false },
          rainIntensity: { HonBa: 0, KhanhVinh: 0, NinhHoa: 0, NhaTrang: 0, PhanRang: 0 }
        }
      ]
    };
    this.events.set('flood_2025', flood2025);
  }

  public getAllEvents(): HistoricalFloodEvent[] {
    if (!this.isLoaded && this.events.size === 0) {
      this.initEmbeddedEvent();
    }
    return Array.from(this.events.values());
  }

  public getEvent(id = this.activeEventId): HistoricalFloodEvent | undefined {
    return this.events.get(id);
  }

  public setActiveEvent(id: string): void {
    if (this.events.has(id)) {
      this.activeEventId = id;
    }
  }

  /**
   * Trả về hệ số dâng sông & tích tụ mưa trũng kín tại giờ t (0 -> peak -> co rút về 0 tại 72h).
   */
  public getHydrologyCurvesAtHour(hour: number, eventId = this.activeEventId): HistoricalHydrologyCurveState {
    let ev = this.events.get(eventId);
    if (!ev) {
      if (this.events.size === 0) this.initEmbeddedEvent();
      ev = this.events.get(eventId) ?? this.events.get('damrey_2017')!;
    }
    const dur = ev.durationHours || 72;
    const peakH = ev.peakHour ?? (ev.id === 'toraji_2018' ? 22 : ev.id === 'flood_2025' ? 30 : 32);
    const riverMax = ev.riverSurgeScale ?? (ev.id === 'toraji_2018' ? 0.45 : ev.id === 'flood_2025' ? 1.24 : 1.0);
    const pluvialMax = ev.pluvialIntensityPeak ?? (ev.id === 'toraji_2018' ? 1.15 : ev.id === 'flood_2025' ? 1.32 : 0.72);
    const frame = this.interpolateAtHour(hour, ev.id);
    const ntRain = frame.rainStations?.NhaTrang?.rainfall_1h_mm ?? 0;

    if (hour <= 0 || hour >= dur) {
      return {
        eventId: ev.id,
        hour: Math.max(0, Math.min(dur, hour)),
        phase: 'baseline',
        riverRiseFactor: 0,
        pluvialPondingFactor: 0,
        nhaTrangRainMmh: 0,
        stepDescription: frame.stepDescription,
      };
    }

    let riverRatio = 0;
    let pluvialRatio = 0;
    if (hour <= peakH) {
      const u = hour / peakH;
      // Đường cong chữ S dâng chậm ban đầu rồi tăng tốc tới đỉnh
      const smooth = u * u * (3 - 2 * u);
      riverRatio = smooth;
      // Mưa nội đô tích tụ trong trũng kín nhanh hơn nhẹ khi mưa rào cực đoan (2018)
      pluvialRatio = Math.pow(u, ev.id === 'toraji_2018' ? 1.35 : 1.65);
    } else {
      const recU = (hour - peakH) / Math.max(1, dur - peakH);
      // Sau khi mưa ngừng: sông hạ dần, còn trũng kín giữ nước ngắn rồi co rút hoàn toàn về 0 ở 72h
      riverRatio = Math.max(0, 1 - Math.pow(recU, 1.15));
      pluvialRatio = Math.max(0, 1 - Math.pow(recU, 1.45));
    }

    const phase: HistoricalHydrologyCurveState['phase'] =
      Math.abs(hour - peakH) <= 3.0 ? 'peak' : hour < peakH ? 'rising' : 'receding';

    return {
      eventId: ev.id,
      hour,
      phase,
      riverRiseFactor: Math.round(riverRatio * riverMax * 1000) / 1000,
      pluvialPondingFactor: Math.round(pluvialRatio * pluvialMax * 1000) / 1000,
      nhaTrangRainMmh: ntRain,
      stepDescription: frame.stepDescription,
    };
  }

  /**
   * Nội suy trạng thái thực tế tại một mốc giờ bất kỳ (0 <= hour <= durationHours)
   * Sử dụng nội suy tuyến tính có trọng số thời gian giữa 2 bước lân cận.
   */
  public interpolateAtHour(hour: number, eventId = this.activeEventId): ReplayFrame {
    let ev = this.events.get(eventId);
    if (!ev) {
      this.initEmbeddedEvent();
      ev = this.events.get(eventId) ?? this.events.get('damrey_2017')!;
    }

    const steps = ev.timelineSteps;
    const clampedHour = Math.max(0, Math.min(ev.durationHours, hour));

    // Tìm 2 bước lân cận
    let stepA = steps[0];
    let stepB = steps[steps.length - 1];

    for (let i = 0; i < steps.length - 1; i++) {
      if (steps[i].hour <= clampedHour && steps[i + 1].hour >= clampedHour) {
        stepA = steps[i];
        stepB = steps[i + 1];
        break;
      }
    }

    const span = stepB.hour - stepA.hour;
    const t = span === 0 ? 0 : (clampedHour - stepA.hour) / span;

    const stations: Record<string, ReplayStationState> = {};
    const reservoirs: Record<string, ReplayReservoirState> = {};
    const rainStations: Record<string, ReplayRainStationState> = {};

    // 1. Trạm thủy văn
    const allStationKeys = Object.keys(stepA.stationLevels);
    allStationKeys.forEach((key) => {
      const valA = stepA.stationLevels[key] ?? 3.0;
      const valB = stepB.stationLevels[key] ?? 3.0;
      const level = parseFloat((valA + t * (valB - valA)).toFixed(2));
      const trend: 'up' | 'down' | 'stable' = valB > valA + 0.1 ? 'up' : valB < valA - 0.1 ? 'down' : 'stable';

      // Tính lưu lượng dòng theo công thức Manning/Rating curve Q = k * H^1.65
      const flowRate = parseFloat((Math.pow(level, 1.65) * 18.5).toFixed(1));

      // Đánh giá báo động theo ngưỡng trạm chuẩn
      let alertStatus: 'normal' | 'alert1' | 'alert2' | 'alert3' = 'normal';
      if (key === 'KH-TV-01') {
        alertStatus = level >= 11.0 ? 'alert3' : level >= 9.5 ? 'alert2' : level >= 8.0 ? 'alert1' : 'normal';
      } else if (key === 'KH-TV-03') {
        alertStatus = level >= 5.8 ? 'alert3' : level >= 5.0 ? 'alert2' : level >= 4.2 ? 'alert1' : 'normal';
      } else if (key === 'NT-TV-01') {
        alertStatus = level >= 38.5 ? 'alert3' : level >= 37.5 ? 'alert2' : level >= 36.0 ? 'alert1' : 'normal';
      } else {
        alertStatus = level >= 6.5 ? 'alert3' : level >= 5.0 ? 'alert2' : level >= 3.5 ? 'alert1' : 'normal';
      }

      stations[key] = {
        id: key,
        water_level_m: level,
        flow_rate_m3s: flowRate,
        alert_status: alertStatus,
        trend,
      };
    });

    // 2. Hồ chứa
    const allResKeys = Object.keys(stepA.reservoirInflows);
    allResKeys.forEach((key) => {
      const inA = stepA.reservoirInflows[key] ?? 30;
      const inB = stepB.reservoirInflows[key] ?? 30;
      const inflow = parseFloat((inA + t * (inB - inA)).toFixed(1));

      const outA = stepA.reservoirOutflows[key] ?? 15;
      const outB = stepB.reservoirOutflows[key] ?? 15;
      const outflow = parseFloat((outA + t * (outB - outA)).toFixed(1));

      const spillA = stepA.spillwayOpen[key] ?? false;
      const spillB = stepB.spillwayOpen[key] ?? false;
      const spillwayOpen = t < 0.5 ? spillA : spillB;

      // Dung tích hồ theo diễn tiến lũ
      const peakRatio = clampedHour >= 24 && clampedHour <= 44 ? 0.95 : 0.65;
      const capacityPct = parseFloat((peakRatio * 100 * (0.8 + 0.2 * (inflow / 500))).toFixed(1));

      let resStatus: 'normal' | 'rising' | 'discharging' | 'critical' = 'normal';
      if (spillwayOpen && capacityPct >= 92) resStatus = 'critical';
      else if (spillwayOpen) resStatus = 'discharging';
      else if (inflow > outflow + 20) resStatus = 'rising';

      reservoirs[key] = {
        id: key,
        inflow_m3s: inflow,
        outflow_m3s: outflow,
        spillway_open: spillwayOpen,
        capacity_pct: Math.min(100, capacityPct),
        water_level_m: parseFloat((40.0 + capacityPct * 0.25).toFixed(1)),
        status: resStatus,
      };
    });

    // 3. Trạm mưa
    const rainKeys = Object.keys(stepA.rainIntensity || {});
    rainKeys.forEach((key) => {
      const rA = stepA.rainIntensity[key] ?? 0;
      const rB = stepB.rainIntensity[key] ?? 0;
      const r1h = parseFloat((rA + t * (rB - rA)).toFixed(1));
      const r24h = parseFloat((r1h * 6.5).toFixed(1));
      const alertStatus: ReplayRainStationState['alert_status'] =
        r1h >= 50 ? 'extreme' : r1h >= 25 ? 'very_heavy' : r1h >= 10 ? 'heavy' : 'normal';
      rainStations[key] = {
        id: key,
        rainfall_1h_mm: r1h,
        rainfall_24h_mm: r24h,
        alert_status: alertStatus,
      };
    });

    return {
      hour: clampedHour,
      stepDescription: t < 0.5 ? stepA.description : stepB.description,
      stations,
      reservoirs,
      rainStations,
      isPeakHour: clampedHour >= 28 && clampedHour <= 38,
    };
  }
}

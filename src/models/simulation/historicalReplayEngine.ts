/**
 * src/models/simulation/historicalReplayEngine.ts
 * Bộ Mô Phỏng Phát Lại Sự Kiện Lũ Lịch Sử (Historical Flood Event Replay Engine)
 * Tầng Mô Hình & Thuật Toán (Logic Layer) - Thay thế hoàn toàn hàm số ngẫu nhiên Math.random()
 *
 * Cho phép phát lại diễn biến thực tế của Trận lũ lịch sử Bão số 12 (Damrey - 11/2017)
 * theo dòng thời gian Timeline Bar (0h -> 72h) với nội suy mượt mà từng giờ.
 */

import { OfflineCacheService } from '../../data/cache/offlineCache';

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
  name: string;
  startDate: string;
  peakDate: string;
  durationHours: number;
  summary: string;
  peakWaterLevels: Record<string, number>;
  timelineSteps: TimelineStep[];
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
            // Thử đường dẫn phụ
            const altRes = await fetch('/data/hydro/historical_flood_events.json');
            if (!altRes.ok) throw new Error(`Không thể nạp tệp sự kiện lũ: ${res.status}`);
            return altRes.json();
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
      name: 'Lũ lịch sử Bão số 12 (Damrey - 11/2017)',
      startDate: '2017-11-03T00:00:00+07:00',
      peakDate: '2017-11-05T06:00:00+07:00',
      durationHours: 72,
      summary: 'Trận lũ lịch sử lớn nhất 30 năm qua tại Khánh Hòa; mực nước Đồng Trăng đạt đỉnh 12.18m.',
      peakWaterLevels: {
        'KH-TV-01': 12.18, 'KH-TV-02': 6.92, 'KH-TV-03': 6.45, 'KH-TV-04': 15.60,
        'NT-TV-01': 39.20, 'NT-TV-02': 4.75, 'NT-TV-03': 12.30, 'KH-TV-05': 3.85, 'KH-TV-06': 33.40
      },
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
          description: 'Lũ rút hoàn toàn về mức an toàn dưới Báo động 1.',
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
   * Nội suy trạng thái thực tế tại một mốc giờ bất kỳ (0 <= hour <= durationHours)
   * Sử dụng nội suy tuyến tính có trọng số thời gian giữa 2 bước lân cận.
   */
  public interpolateAtHour(hour: number, eventId = this.activeEventId): ReplayFrame {
    let ev = this.events.get(eventId);
    if (!ev) {
      this.initEmbeddedEvent();
      ev = this.events.get('damrey_2017')!;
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

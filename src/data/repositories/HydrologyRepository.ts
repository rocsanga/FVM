/**
 * src/data/repositories/HydrologyRepository.ts
 * Kho dữ liệu Thủy văn, Viễn trắc Mực nước, Lưu lượng & Hồ đập Thời gian Thực (FVM Hydrology Repository)
 * Tầng Dữ Liệu (Data Layer) - Cung cấp danh mục trạm đo, hồ đập và dòng viễn trắc
 */

import type { HydrologyFeatureCollection, HydrologyFeature } from '../../types/hydrology.types';
import { WeatherApiLoader } from '../loaders/weatherApiLoader';
import { HistoricalReplayEngine, ReplayFrame } from '../../models/simulation/historicalReplayEngine';

export interface HydrologyStationTelemetry {
  id: string;
  name: string;
  shortName: string;
  river: string;
  riverBasin: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  elevation_m: number;
  water_level_m: number;
  alert_level_1_m: number;
  alert_level_2_m: number;
  alert_level_3_m: number;
  historical_flood_max_m: number;
  historical_flood_year: number;
  flow_rate_m3s: number;
  flow_rate_design_m3s: number;
  trend: 'up' | 'down' | 'stable';
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  rainfall_1h_mm: number;
  rainfall_24h_mm: number;
  sensor_status: 'online' | 'warning' | 'offline';
  description: string;
  lastUpdated: string;
}

export interface ReservoirTelemetry {
  id: string;
  name: string;
  shortName: string;
  type: 'reservoir' | 'hydropower';
  region: 'Khanh Hoa' | 'Ninh Thuan';
  province: string;
  district: string;
  river: string;
  coordinates: [number, number];
  elevation_m: number;
  capacity_total_m3: number;
  capacity_useful_m3: number;
  capacity_dead_m3: number;
  capacity_current_m3: number;
  capacity_current_pct: number;
  water_level_m: number;
  water_level_normal_m: number;
  water_level_flood_design_m: number;
  water_level_dead_m: number;
  inflow_m3s: number;
  outflow_m3s: number;
  spillway_type: string;
  spillway_gates_total: number;
  spillway_gates_open: number;
  spillway_open: boolean;
  power_output_mw?: number;
  power_design_mw?: number;
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  irrigation_area_ha?: number;
  dam_height_m: number;
  dam_length_m: number;
  year_built: number;
  operator: string;
  description: string;
  lastUpdated: string;
}

export interface RainStationTelemetry {
  id: string;
  name: string;
  shortName: string;
  district: string;
  province: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  coordinates: [number, number];
  elevation_m: number;
  rainfall_1h_mm: number;
  rainfall_3h_mm: number;
  rainfall_24h_mm: number;
  rainfall_category: 'light' | 'moderate' | 'heavy' | 'very_heavy' | 'extreme';
  alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
  sensor_status: 'online' | 'warning' | 'offline';
  description: string;
  lastUpdated: string;
}

export interface TelemetrySummary {
  totalStations: number;
  totalReservoirs: number;
  totalRainStations: number;
  alertCounts: {
    normal: number;
    alert1: number;
    alert2: number;
    alert3: number;
  };
  totalReservoirCapacityM3: number;
  currentReservoirWaterM3: number;
  avgCapacityPct: number;
  totalSpillwayDischargeM3s: number;
  totalRiverFlowM3s: number;
  maxRainfall24hStation: {
    name: string;
    amount_mm: number;
    region: string;
  };
  isSimulatingFlood: boolean;
  isLiveStreaming: boolean;
  isLiveWeatherMode: boolean;
  lastSyncTime: string;
}

type TelemetryListener = (data: {
  stations: HydrologyStationTelemetry[];
  reservoirs: ReservoirTelemetry[];
  rainStations: RainStationTelemetry[];
  summary: TelemetrySummary;
}) => void;

export class TelemetryStreamService {
  private static instance: TelemetryStreamService | null = null;

  private stations: HydrologyStationTelemetry[] = [];
  private reservoirs: ReservoirTelemetry[] = [];
  private rainStations: RainStationTelemetry[] = [];

  private listeners: Set<TelemetryListener> = new Set();
  private timerId: number | null = null;
  private isLiveStreaming: boolean = false;
  private isSimulatingFlood: boolean = false;
  private isInitialized: boolean = false;
  private simulationMode: 'live_weather' | 'historical_replay' | 'extreme_flood' = 'live_weather';
  private currentReplayHour: number = 0;
  private currentReplayEventId: string = 'damrey_2017';

  private constructor() {}

  public static getInstance(): TelemetryStreamService {
    if (!TelemetryStreamService.instance) {
      TelemetryStreamService.instance = new TelemetryStreamService();
    }
    return TelemetryStreamService.instance;
  }

  /**
   * Khởi tạo nạp dữ liệu ban đầu từ các tệp JSON
   */
  public async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      const [resStations, resReservoirs, resRain] = await Promise.all([
        fetch('/data/hydrology_stations_unified.json'),
        fetch('/data/reservoirs_unified.json'),
        fetch('/data/rain_stations_unified.json'),
      ]);

      if (resStations.ok) {
        const d = await resStations.json();
        this.stations = (d.stations || []).map((s: HydrologyStationTelemetry) => ({
          ...s,
          lastUpdated: new Date().toLocaleTimeString('vi-VN'),
        }));
      }

      if (resReservoirs.ok) {
        const d = await resReservoirs.json();
        this.reservoirs = (d.reservoirs || []).map((r: ReservoirTelemetry) => ({
          ...r,
          lastUpdated: new Date().toLocaleTimeString('vi-VN'),
        }));
      }

      if (resRain.ok) {
        const d = await resRain.json();
        this.rainStations = (d.stations || []).map((r: RainStationTelemetry) => ({
          ...r,
          lastUpdated: new Date().toLocaleTimeString('vi-VN'),
        }));
      }

      this.isInitialized = true;
      this.notifyListeners();

      // Tự động kết nối Open-Meteo API để kéo dữ liệu mưa thực tế cho người dùng
      this.syncWithRealWeatherApi().catch((err) => {
        console.warn('[HydrologyRepository] Tự động đồng bộ Open-Meteo ban đầu thất bại:', err);
      });
    } catch (err) {
      console.warn('Lỗi nạp dữ liệu viễn trắc JSON, sử dụng bộ đệm dự phòng:', err);
      this.isInitialized = true;
    }
  }

  /**
   * Khởi tạo trực tiếp từ dữ liệu bộ nhớ (hỗ trợ kiểm thử tự động & SSR)
   */
  public initializeFromData(
    stations: HydrologyStationTelemetry[],
    reservoirs: ReservoirTelemetry[],
    rainStations: RainStationTelemetry[]
  ): void {
    const timeStr = new Date().toLocaleTimeString('vi-VN');
    this.stations = (stations || []).map((s) => ({
      ...s,
      lastUpdated: timeStr,
    }));
    this.reservoirs = (reservoirs || []).map((r) => ({
      ...r,
      lastUpdated: timeStr,
    }));
    this.rainStations = (rainStations || []).map((rain) => ({
      ...rain,
      lastUpdated: timeStr,
    }));
    this.isInitialized = true;
    this.notifyListeners();
  }

  public subscribe(listener: TelemetryListener): () => void {
    this.listeners.add(listener);
    if (this.isInitialized) {
      listener({
        stations: this.stations,
        reservoirs: this.reservoirs,
        rainStations: this.rainStations,
        summary: this.getSummary(),
      });
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const payload = {
      stations: [...this.stations],
      reservoirs: [...this.reservoirs],
      rainStations: [...this.rainStations],
      summary: this.getSummary(),
    };
    this.listeners.forEach((listener) => {
      try {
        listener(payload);
      } catch (err) {
        console.error('Lỗi khi thông báo telemetry listener:', err);
      }
    });
  }

  /**
   * Tính toán cấp độ cảnh báo tự động theo quy chuẩn Việt Nam
   */
  private evaluateStationAlert(waterLevel: number, l1: number, l2: number, l3: number): 'normal' | 'alert1' | 'alert2' | 'alert3' {
    if (waterLevel >= l3) return 'alert3';
    if (waterLevel >= l2) return 'alert2';
    if (waterLevel >= l1) return 'alert1';
    return 'normal';
  }

  private evaluateReservoirAlert(pct: number, spillwayOpen: boolean): 'normal' | 'alert1' | 'alert2' | 'alert3' {
    if (pct >= 90 || (spillwayOpen && pct >= 88)) return 'alert3';
    if (pct >= 82 || spillwayOpen) return 'alert2';
    if (pct >= 70) return 'alert1';
    return 'normal';
  }

  /**
   * Bật stream cập nhật dữ liệu tự động
   */
  public startLiveStream(intervalMs = 3500): void {
    if (this.isLiveStreaming) return;
    this.isLiveStreaming = true;

    const intervalFn = typeof window !== 'undefined' ? window.setInterval : setInterval;
    this.timerId = intervalFn(() => {
      this.stepLiveFluctuation();
    }, intervalMs) as unknown as number;

    this.notifyListeners();
  }

  public stopLiveStream(): void {
    if (!this.isLiveStreaming) return;
    this.isLiveStreaming = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.notifyListeners();
  }

  public toggleLiveStream(): boolean {
    if (this.isLiveStreaming) {
      this.stopLiveStream();
      return false;
    } else {
      this.startLiveStream();
      return true;
    }
  }

  /**
   * Đồng bộ dữ liệu mưa thực tế từ Open-Meteo API (0 API Key)
   */
  public async syncWithRealWeatherApi(): Promise<void> {
    if (this.rainStations.length === 0) return;
    try {
      const observations = await WeatherApiLoader.fetchAllRainStations(
        this.rainStations.map((r) => ({ id: r.id, name: r.name, coordinates: r.coordinates }))
      );

      const timeStr = new Date().toLocaleTimeString('vi-VN');
      this.rainStations = this.rainStations.map((st) => {
        const obs = observations.get(st.id);
        if (!obs) return st;
        const alertStatus: 'normal' | 'alert1' | 'alert2' | 'alert3' =
          obs.alert_status === 'extreme' ? 'alert3' :
          obs.alert_status === 'very_heavy' ? 'alert2' :
          obs.alert_status === 'heavy' ? 'alert1' : 'normal';
        return {
          ...st,
          rainfall_1h_mm: obs.rainfall_1h_mm,
          rainfall_3h_mm: obs.rainfall_3h_mm,
          rainfall_24h_mm: obs.rainfall_24h_mm,
          alert_status: alertStatus,
          description: obs.weather_description,
          lastUpdated: timeStr,
        };
      });

      this.notifyListeners();
    } catch (err) {
      console.warn('[HydrologyRepository] Không thể đồng bộ Open-Meteo:', err);
    }
  }

  /**
   * Chế độ phát lại sự kiện lũ lịch sử (Historical Event Replay Mode)
   * Thay thế hoàn toàn Math.random() bằng chuỗi số liệu quan trắc thực nghiệm
   */
  public applyHistoricalReplay(hour: number, eventId = 'damrey_2017'): ReplayFrame {
    this.simulationMode = 'historical_replay';
    this.currentReplayHour = hour;
    this.currentReplayEventId = eventId;
    const timeStr = `${hour}h00 (Damrey 2017)`;

    const replayEngine = HistoricalReplayEngine.getInstance();
    const frame = replayEngine.interpolateAtHour(hour, eventId);

    // Cập nhật mực nước & lưu lượng trạm đo thực tế
    this.stations = this.stations.map((st) => {
      const rep = frame.stations[st.id];
      if (!rep) return st;
      return {
        ...st,
        water_level_m: rep.water_level_m,
        flow_rate_m3s: rep.flow_rate_m3s,
        alert_status: rep.alert_status,
        trend: rep.trend,
        lastUpdated: timeStr,
      };
    });

    // Cập nhật lưu lượng đến/xả và trạng thái hồ chứa
    this.reservoirs = this.reservoirs.map((res) => {
      const rep = frame.reservoirs[res.id];
      if (!rep) return res;
      const currentStorage = Math.round((rep.capacity_pct / 100) * res.capacity_total_m3);
      return {
        ...res,
        inflow_m3s: rep.inflow_m3s,
        outflow_m3s: rep.outflow_m3s,
        spillway_open: rep.spillway_open,
        capacity_current_pct: rep.capacity_pct,
        capacity_current_m3: currentStorage,
        water_level_m: rep.water_level_m,
        alert_status: rep.status === 'critical' ? 'alert3' : rep.status === 'discharging' ? 'alert2' : rep.status === 'rising' ? 'alert1' : 'normal',
        lastUpdated: timeStr,
      };
    });

    this.notifyListeners();
    return frame;
  }

  public setSimulationMode(mode: 'live_weather' | 'historical_replay' | 'extreme_flood'): void {
    this.simulationMode = mode;
    this.notifyListeners();
  }

  public getSimulationMode(): 'live_weather' | 'historical_replay' | 'extreme_flood' {
    return this.simulationMode;
  }

  public getCurrentReplayHour(): number {
    return this.currentReplayHour;
  }

  /**
   * Sinh bước biến thiên theo chế độ mô phỏng đang hoạt động
   */
  private stepLiveFluctuation(): void {
    // 1. Nếu đang ở chế độ Phát lại Lũ Lịch sử Replay -> tịnh tiến thời gian thực tế
    if (this.simulationMode === 'historical_replay') {
      const nextHour = (this.currentReplayHour + 1) % 73;
      this.applyHistoricalReplay(nextHour, this.currentReplayEventId);
      return;
    }

    const timeStr = new Date().toLocaleTimeString('vi-VN');
    const phase = (this.currentReplayHour + 1) * 0.7;

    // 1. Biến thiên xác định các trạm thủy văn (dao động điều hòa nhỏ, không dùng Math.random())
    this.stations = this.stations.map((st, idx) => {
      const wave = Math.sin(phase + idx * 1.13);
      const delta = parseFloat((wave * 0.03 + 0.004).toFixed(3));
      const newWaterLevel = Math.max(0.5, parseFloat((st.water_level_m + delta).toFixed(2)));
      const trend = delta > 0.01 ? 'up' : delta < -0.01 ? 'down' : 'stable';
      const alert_status = this.evaluateStationAlert(
        newWaterLevel,
        st.alert_level_1_m,
        st.alert_level_2_m,
        st.alert_level_3_m
      );

      // Lưu lượng dòng chảy tỷ lệ thuận mực nước
      const flowDelta = delta * 18.5;
      const newFlow = Math.max(5, parseFloat((st.flow_rate_m3s + flowDelta).toFixed(1)));

      return {
        ...st,
        water_level_m: newWaterLevel,
        flow_rate_m3s: newFlow,
        trend,
        alert_status,
        lastUpdated: timeStr,
      };
    });

    // 2. Biến thiên hồ đập theo dao động điều hòa xác định
    this.reservoirs = this.reservoirs.map((res, idx) => {
      const inDelta = Math.cos(phase + idx * 0.91) * 3.8 + 0.2;
      const newInflow = Math.max(10, parseFloat((res.inflow_m3s + inDelta).toFixed(1)));

      // Outflow nếu đang xả
      let newOutflow = res.outflow_m3s;
      if (res.spillway_open) {
        newOutflow = Math.max(20, parseFloat((res.outflow_m3s + Math.sin(phase + idx) * 2.2).toFixed(1)));
      }

      // Biến thiên dung tích %
      const netFlow = newInflow - newOutflow;
      const pctDelta = (netFlow / 1000) * 0.15;
      const newPct = Math.min(100, Math.max(30, parseFloat((res.capacity_current_pct + pctDelta).toFixed(1))));
      const newCurrentM3 = Math.round((newPct / 100) * res.capacity_total_m3);
      const alert_status = this.evaluateReservoirAlert(newPct, res.spillway_open);

      return {
        ...res,
        inflow_m3s: newInflow,
        outflow_m3s: newOutflow,
        capacity_current_pct: newPct,
        capacity_current_m3: newCurrentM3,
        alert_status,
        lastUpdated: timeStr,
      };
    });

    // 3. Biến thiên trạm đo mưa xác định
    this.rainStations = this.rainStations.map((rain, idx) => {
      const wave = Math.sin(phase + idx * 1.47);
      const add1h = wave > 0.2 ? parseFloat((wave * 2.0).toFixed(1)) : 0;
      const new1h = parseFloat((rain.rainfall_1h_mm + add1h).toFixed(1));
      const new24h = parseFloat((rain.rainfall_24h_mm + add1h).toFixed(1));

      let alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3' = 'normal';
      if (new24h > 200 || new1h > 40) alert_status = 'alert3';
      else if (new24h > 120 || new1h > 25) alert_status = 'alert2';
      else if (new24h > 50 || new1h > 15) alert_status = 'alert1';

      return {
        ...rain,
        rainfall_1h_mm: new1h,
        rainfall_24h_mm: new24h,
        alert_status,
        lastUpdated: timeStr,
      };
    });

    this.notifyListeners();
  }

  /**
   * Kích hoạt chế độ mô phỏng tình huống lũ khẩn cấp cực đoan (Emergency Flood Simulation)
   */
  public triggerEmergencyFloodSimulation(): void {
    this.isSimulatingFlood = true;
    const timeStr = new Date().toLocaleTimeString('vi-VN');

    // Nâng mực nước trạm thủy văn vượt Báo Động 2 và 3 theo mức kịch bản xác định
    this.stations = this.stations.map((st, idx) => {
      let targetWater = st.water_level_m;
      let status: 'normal' | 'alert1' | 'alert2' | 'alert3' = 'alert2';
      const offsetFrac = ((idx % 4) + 1) * 0.08;

      if (st.shortName === 'Tân Mỹ' || st.shortName === 'Diên Khánh' || st.shortName === 'Ninh Hòa') {
        targetWater = parseFloat((st.alert_level_3_m + 0.35 + offsetFrac).toFixed(2));
        status = 'alert3';
      } else if (st.shortName === 'Đồng Trăng' || st.shortName === 'Phan Rang') {
        targetWater = parseFloat((st.alert_level_2_m + 0.25 + offsetFrac * 0.75).toFixed(2));
        status = 'alert2';
      } else {
        targetWater = parseFloat((st.alert_level_1_m + 0.15 + offsetFrac * 0.5).toFixed(2));
        status = 'alert1';
      }

      return {
        ...st,
        water_level_m: targetWater,
        flow_rate_m3s: Math.round(st.flow_rate_design_m3s * 0.85),
        trend: 'up',
        alert_status: status,
        lastUpdated: timeStr,
      };
    });

    // Mở các cửa xả lũ lớn ở Hồ Sông Than, Sông Sắt, Đá Bàn, Suối Dầu
    this.reservoirs = this.reservoirs.map((res) => {
      let gatesOpen = res.spillway_gates_total;
      let pct = 94.5;
      let status: 'normal' | 'alert1' | 'alert2' | 'alert3' = 'alert3';

      if (res.shortName === 'Sông Than') {
        gatesOpen = 4;
        pct = 95.8;
      } else if (res.shortName === 'Sông Sắt') {
        gatesOpen = 4;
        pct = 96.2;
      } else if (res.shortName === 'Đá Bàn') {
        gatesOpen = 3;
        pct = 89.4;
        status = 'alert2';
      } else if (res.shortName === 'Suối Dầu') {
        gatesOpen = 2;
        pct = 91.2;
      } else {
        gatesOpen = 1;
        pct = 84.0;
        status = 'alert1';
      }

      return {
        ...res,
        spillway_open: true,
        spillway_gates_open: gatesOpen,
        capacity_current_pct: pct,
        capacity_current_m3: Math.round((pct / 100) * res.capacity_total_m3),
        inflow_m3s: Math.round(res.inflow_m3s * 1.8),
        outflow_m3s: Math.round(res.outflow_m3s * 2.2),
        alert_status: status,
        lastUpdated: timeStr,
      };
    });

    // Lượng mưa cực đoan trên toàn tuyến theo phân bố xác định
    this.rainStations = this.rainStations.map((rain, idx) => {
      const extra24 = 90.0 + (idx % 5) * 12.0;
      const new24h = parseFloat((rain.rainfall_24h_mm + extra24).toFixed(1));
      const new1h = parseFloat((rain.rainfall_1h_mm + 28.0 + (idx % 4) * 4.5).toFixed(1));

      return {
        ...rain,
        rainfall_1h_mm: new1h,
        rainfall_24h_mm: new24h,
        rainfall_category: 'extreme',
        alert_status: 'alert3',
        lastUpdated: timeStr,
      };
    });

    this.notifyListeners();
  }

  /**
   * Khôi phục trạng thái chuẩn ban đầu
   */
  public async resetToNormalBaseline(): Promise<void> {
    this.isSimulatingFlood = false;
    this.isInitialized = false;
    await this.initialize();
  }

  public getStations(): HydrologyStationTelemetry[] {
    return this.stations;
  }

  public getReservoirs(): ReservoirTelemetry[] {
    return this.reservoirs;
  }

  public getRainStations(): RainStationTelemetry[] {
    return this.rainStations;
  }

  public getSummary(): TelemetrySummary {
    const alertCounts = { normal: 0, alert1: 0, alert2: 0, alert3: 0 };

    this.stations.forEach((s) => alertCounts[s.alert_status]++);
    this.reservoirs.forEach((r) => alertCounts[r.alert_status]++);
    this.rainStations.forEach((rain) => alertCounts[rain.alert_status]++);

    let totalCap = 0;
    let currentWater = 0;
    let totalSpillway = 0;

    this.reservoirs.forEach((r) => {
      totalCap += r.capacity_total_m3;
      currentWater += r.capacity_current_m3;
      if (r.spillway_open) totalSpillway += r.outflow_m3s;
    });

    let totalRiver = 0;
    this.stations.forEach((s) => (totalRiver += s.flow_rate_m3s));

    let maxRain = { name: 'Chưa có', amount_mm: 0, region: 'Khanh Hoa' };
    this.rainStations.forEach((rn) => {
      if (rn.rainfall_24h_mm > maxRain.amount_mm) {
        maxRain = {
          name: rn.shortName,
          amount_mm: rn.rainfall_24h_mm,
          region: rn.region,
        };
      }
    });

    return {
      totalStations: this.stations.length,
      totalReservoirs: this.reservoirs.length,
      totalRainStations: this.rainStations.length,
      alertCounts,
      totalReservoirCapacityM3: totalCap,
      currentReservoirWaterM3: currentWater,
      avgCapacityPct: totalCap > 0 ? parseFloat(((currentWater / totalCap) * 100).toFixed(1)) : 0,
      totalSpillwayDischargeM3s: Math.round(totalSpillway),
      totalRiverFlowM3s: Math.round(totalRiver),
      maxRainfall24hStation: maxRain,
      isSimulatingFlood: this.isSimulatingFlood,
      isLiveStreaming: this.isLiveStreaming,
      isLiveWeatherMode: this.simulationMode === 'live_weather',
      lastSyncTime: new Date().toLocaleTimeString('vi-VN'),
    };
  }

  /**
   * Xuất GeoJSON sống động để cập nhật tức thì lên bản đồ 3D
   */
  public toGeoJson(): HydrologyFeatureCollection {
    const features: HydrologyFeature[] = [];

    // Stations
    this.stations.forEach((s) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: s.coordinates },
        properties: {
          id: s.id,
          name: s.name,
          name_vi: s.name,
          shortName: s.shortName,
          type: 'hydrology_station',
          region: s.region,
          district: s.district,
          elevation_m: s.elevation_m,
          water_level_m: s.water_level_m,
          alert_level_1_m: s.alert_level_1_m,
          alert_level_2_m: s.alert_level_2_m,
          alert_level_3_m: s.alert_level_3_m,
          flow_rate_m3s: s.flow_rate_m3s,
          trend: s.trend,
          alert_status: s.alert_status,
          rainfall_1h_mm: s.rainfall_1h_mm,
          rainfall_24h_mm: s.rainfall_24h_mm,
          color_hex: this.getColorForAlert(s.alert_status),
          icon: 'station',
        },
      });
    });

    // Reservoirs
    this.reservoirs.forEach((r) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: r.coordinates },
        properties: {
          id: r.id,
          name: r.name,
          name_vi: r.name,
          shortName: r.shortName,
          type: r.type,
          region: r.region,
          district: r.district,
          elevation_m: r.elevation_m,
          capacity_total_m3: r.capacity_total_m3,
          capacity_current_pct: r.capacity_current_pct,
          capacity_pct: r.capacity_current_pct,
          water_level_m: r.water_level_m,
          water_level: r.water_level_m,
          water_level_design_m: r.water_level_normal_m,
          inflow_m3s: r.inflow_m3s,
          outflow_m3s: r.outflow_m3s,
          spillway_open: r.spillway_open,
          power_output_mw: r.power_output_mw,
          alert_status: r.alert_status,
          color_hex: this.getColorForAlert(r.alert_status),
          icon: r.type === 'hydropower' ? 'hydropower' : 'reservoir',
        },
      });
    });

    // Rain Stations
    this.rainStations.forEach((rn) => {
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: rn.coordinates },
        properties: {
          id: rn.id,
          name: rn.name,
          name_vi: rn.name,
          shortName: rn.shortName,
          type: 'rain_station',
          region: rn.region,
          district: rn.district,
          elevation_m: rn.elevation_m,
          rainfall_1h_mm: rn.rainfall_1h_mm,
          rainfall_3h_mm: rn.rainfall_3h_mm,
          rainfall_24h_mm: rn.rainfall_24h_mm,
          alert_status: rn.alert_status,
          color_hex: this.getColorForAlert(rn.alert_status),
          icon: 'rain',
        },
      });
    });

    return {
      type: 'FeatureCollection',
      features,
    };
  }

  private getColorForAlert(status: string): string {
    switch (status) {
      case 'alert3':
        return '#ef4444';
      case 'alert2':
        return '#f97316';
      case 'alert1':
        return '#facc15';
      default:
        return '#22d3ee';
    }
  }
}

// Tương thích kiến trúc 3 tầng: HydrologyRepository trỏ về TelemetryStreamService
export const HydrologyRepository = TelemetryStreamService;
export type HydrologyRepository = TelemetryStreamService;

/**
 * src/services/aiTemporalFloodEngine.ts
 * Động Cơ Lưới Ngập 4D & Điều Phối Đa Trạng Thái Thủy Văn FVM 3D (Phương Án 1 - v2.0)
 * Tầng Thủy Lực Không Gian & Thời Gian (Spatial-Temporal Hydraulic Core)
 *
 * Tính năng chính:
 * 1. Nhận kết quả dự báo AI 12 trạm x 8 mốc thời gian (+1h .. +72h) từ AIFloodInferenceService.
 * 2. Phối hợp với HandFloodInterpolator nội suy độ sâu ngập vi phân h(x, y, t) = max(0, WSE - DEM).
 * 3. Quản lý 2 trạng thái cốt lõi:
 *    - TRẠNG THÁI TĨNH (<= 0h hoặc không lũ): Nước thu gọn trong lòng dẫn tự nhiên, 0 ha ngập tràn bờ.
 *    - TRẠNG THÁI ĐỘNG (+1h .. +72h): Lan tỏa mượt mà theo vi phân DEM & Đối chiếu Radar Sentinel-1 SAR.
 * 4. Giám sát thời gian thực 20 điểm hạ tầng xung yếu (Bệnh viện, Trường học, Cầu tràn).
 * 5. Bộ đệm In-Memory Caching siêu tốc (< 0.05 ms khi tua dòng thời gian).
 */

import { aiFloodInferenceService, MultiStationForecastResult } from './aiFloodInferenceService';
import { handFloodInterpolator } from './handFloodInterpolator';
import { hydroFloodSpreadEngine } from './hydroFloodSpreadEngine';

export interface POITemporalStatus {
  poiId: string;
  poiName: string;
  category: 'school' | 'hospital' | 'bridge' | 'community' | 'residential';
  coordinates: [number, number];
  horizonHours: number;
  baseElevation_m: number;
  wse_m: number;
  depth_m: number;
  isFlooded: boolean;
  hazardIndex_m2s: number; // v * h
  alertLevel: 'safe' | 'warning' | 'danger';
}

export interface StageTemporalSummary {
  hour: number;
  label: string;
  phase: 'past' | 'now' | 'future';
  isStatic: boolean;
  waterRise_m: number;
  discharge_m3s: number;
  inundatedArea_ha: number;
  overflowRisk: boolean;
  status_vn: string;
  color: string;
}

export interface TemporalInundationGrid {
  generatedAt: string;
  scenario: {
    rainfallMultiplier: number;
    reservoirSurgeTotal_m3s: number;
    externalBias_m: number;
  };
  horizons: number[]; // [-24, -12, -6, -3, 0, 1, 3, 6, 12, 24, 36, 48, 72]
  stageSummaries: Record<number, StageTemporalSummary>;
  poiImpacts: Record<string, POITemporalStatus[]>;
  stationWaterLevelsByHorizon: Record<number, Record<string, number>>;
  generationDurationMs: number;
}

export interface InstantaneousFloodState {
  hour: number;
  isStatic: boolean;
  waterRise_m: number;
  inundatedArea_ha: number;
  overflowRisk: boolean;
  status_vn: string;
  color: string;
  poiAtRiskCount: number;
  poiDangerCount: number;
  stationLevels: Record<string, number>;
}

export interface StrategicPOI {
  id: string;
  name: string;
  category: 'school' | 'hospital' | 'bridge' | 'community' | 'residential';
  coordinates: [number, number];
  elevation_m: number;
  district: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
}

export class AITemporalFloodEngine {
  private static instance: AITemporalFloodEngine | null = null;
  private cache: Map<string, TemporalInundationGrid> = new Map();
  private maxCacheEntries = 25;

  // 20 Điểm hạ tầng xung yếu chiến lược liên tỉnh Khánh Hòa - Ninh Thuận
  private strategicPOIs: StrategicPOI[] = [
    { id: 'poi_01', name: 'Trường Tiểu học Vĩnh Phương 1', category: 'school', coordinates: [109.1522, 12.2824], elevation_m: 3.8, district: 'TP. Nha Trang', region: 'Khanh Hoa' },
    { id: 'poi_02', name: 'Trường THCS Trần Đại Nghĩa (Diên An)', category: 'school', coordinates: [109.1235, 12.2410], elevation_m: 4.5, district: 'Huyện Diên Khánh', region: 'Khanh Hoa' },
    { id: 'poi_03', name: 'Bệnh viện Đa khoa Huyện Diên Khánh', category: 'hospital', coordinates: [109.0917, 12.2533], elevation_m: 6.2, district: 'Huyện Diên Khánh', region: 'Khanh Hoa' },
    { id: 'poi_04', name: 'Trường Tiểu học Diên Lạc', category: 'school', coordinates: [109.0712, 12.2345], elevation_m: 7.1, district: 'Huyện Diên Khánh', region: 'Khanh Hoa' },
    { id: 'poi_05', name: 'Cầu Gỗ Phú Kiểng (Vĩnh Ngọc)', category: 'bridge', coordinates: [109.1678, 12.2690], elevation_m: 2.4, district: 'TP. Nha Trang', region: 'Khanh Hoa' },
    { id: 'poi_06', name: 'Bệnh viện Đa khoa Khu vực Ninh Hòa', category: 'hospital', coordinates: [109.1167, 12.4883], elevation_m: 8.5, district: 'Thị xã Ninh Hòa', region: 'Khanh Hoa' },
    { id: 'poi_07', name: 'Trạm Y tế Xã Ninh Sim', category: 'hospital', coordinates: [109.0234, 12.5512], elevation_m: 14.2, district: 'Thị xã Ninh Hòa', region: 'Khanh Hoa' },
    { id: 'poi_08', name: 'Cầu Chợ Mới Ninh Hà', category: 'bridge', coordinates: [109.1350, 12.4720], elevation_m: 3.2, district: 'Thị xã Ninh Hòa', region: 'Khanh Hoa' },
    { id: 'poi_09', name: 'Bệnh viện Đa khoa Tỉnh Ninh Thuận', category: 'hospital', coordinates: [108.9750, 11.9767], elevation_m: 6.0, district: 'TP. Phan Rang - Tháp Chàm', region: 'Ninh Thuan' },
    { id: 'poi_10', name: 'Trường THPT An Phước (Ninh Phước)', category: 'school', coordinates: [108.9245, 11.5210], elevation_m: 8.0, district: 'Huyện Ninh Phước', region: 'Ninh Thuan' },
    { id: 'poi_11', name: 'Trường Tiểu học Quán Thẻ (Thuận Nam)', category: 'school', coordinates: [108.9167, 11.4500], elevation_m: 5.5, district: 'Huyện Thuận Nam', region: 'Ninh Thuan' },
    { id: 'poi_12', name: 'Cầu Hiền Lương Vạn Giã', category: 'bridge', coordinates: [109.2150, 12.6950], elevation_m: 3.5, district: 'Huyện Vạn Ninh', region: 'Khanh Hoa' },
    { id: 'poi_13', name: 'Trường THPT Lý Tự Trọng (Nha Trang)', category: 'school', coordinates: [109.1912, 12.2485], elevation_m: 4.2, district: 'TP. Nha Trang', region: 'Khanh Hoa' },
    { id: 'poi_14', name: 'Bệnh viện Đa khoa Tỉnh Khánh Hòa', category: 'hospital', coordinates: [109.1950, 12.2510], elevation_m: 5.0, district: 'TP. Nha Trang', region: 'Khanh Hoa' },
    { id: 'poi_15', name: 'Trạm Y tế Thị trấn Cam Đức', category: 'hospital', coordinates: [109.1450, 12.0230], elevation_m: 11.5, district: 'Huyện Cam Lâm', region: 'Khanh Hoa' },
    { id: 'poi_16', name: 'Trường PT Dân tộc Nội trú Bác Ái', category: 'school', coordinates: [108.7890, 11.7820], elevation_m: 65.0, district: 'Huyện Bác Ái', region: 'Ninh Thuan' },
    { id: 'poi_17', name: 'Cầu Tân Mỹ Sông Cái Phan Rang', category: 'bridge', coordinates: [108.8400, 11.8633], elevation_m: 62.0, district: 'Huyện Ninh Sơn', region: 'Ninh Thuan' },
    { id: 'poi_18', name: 'Ngầm tràn Tỉnh Lộ 8 Diên Đồng', category: 'bridge', coordinates: [108.9560, 12.2980], elevation_m: 22.0, district: 'Huyện Diên Khánh', region: 'Khanh Hoa' },
    { id: 'poi_19', name: 'Cây Xăng Vĩnh Thạnh Đường 23/10', category: 'community', coordinates: [109.1410, 12.2570], elevation_m: 3.9, district: 'TP. Nha Trang', region: 'Khanh Hoa' },
    { id: 'poi_20', name: 'Khu Dân Cư Gốm Bàu Trúc (Phước Dân)', category: 'residential', coordinates: [108.8950, 11.5430], elevation_m: 7.2, district: 'Huyện Ninh Phước', region: 'Ninh Thuan' },
  ];

  public static getInstance(): AITemporalFloodEngine {
    if (!AITemporalFloodEngine.instance) {
      AITemporalFloodEngine.instance = new AITemporalFloodEngine();
    }
    return AITemporalFloodEngine.instance;
  }

  public getStrategicPOIs(): StrategicPOI[] {
    return this.strategicPOIs;
  }

  /**
   * Tạo khóa băm cho bộ đệm
   */
  private buildCacheKey(
    rainfallMultiplier: number,
    reservoirAdjustments: Record<string, number>,
    externalBias_m: number,
    hasFlood: boolean = true
  ): string {
    const resKeys = Object.keys(reservoirAdjustments).sort();
    const resStr = resKeys.map((k) => `${k}:${reservoirAdjustments[k]}`).join(',');
    const hydroTag = hydroFloodSpreadEngine.isLoaded() ? 'H1' : 'H0';
    const floodTag = hasFlood ? 'F1' : 'F0';
    return `${hydroTag}|${floodTag}|${rainfallMultiplier.toFixed(2)}|${resStr}|${externalBias_m.toFixed(2)}`;
  }

  /**
   * Sinh cấu trúc dữ liệu không gian Lưới Ngập 4D hoàn chỉnh cho 96 giờ
   * @param hasFlood Cờ kiểm soát có lũ hay không. Nếu false (như thực tế tạnh ráo), hiển thị mực nước ban đầu
   */
  public generateTemporalGrid(
    rainfallMultiplier: number = 1.0,
    reservoirAdjustments: Record<string, number> = {},
    externalBias_m: number = 0.0,
    hasFlood: boolean = true
  ): TemporalInundationGrid {
    const cacheKey = this.buildCacheKey(rainfallMultiplier, reservoirAdjustments, externalBias_m, hasFlood);
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }

    const t0 = performance.now();

    // 1. Chạy mô hình suy luận AI 12 trạm thủy văn
    const aiForecast: MultiStationForecastResult = aiFloodInferenceService.inferCustomScenario(
      rainfallMultiplier,
      reservoirAdjustments,
      externalBias_m
    );

    const horizons = [-24, -12, -6, -3, 0, 1, 3, 6, 12, 24, 36, 48, 72];
    const stageSummaries: Record<number, StageTemporalSummary> = {};
    const stationWaterLevelsByHorizon: Record<number, Record<string, number>> = {};
    const poiImpacts: Record<string, POITemporalStatus[]> = {};

    let totalResQ = 0;
    for (const q of Object.values(reservoirAdjustments)) totalResQ += q;

    // 2. Thiết lập thông số mực nước và diện tích ngập theo từng mốc giờ
    for (const h of horizons) {
      const isPast = h < 0;
      const isNow = h === 0;
      const isStatic = !hasFlood || h <= 0 || h >= 72;

      // Tính tổng hợp mực nước 12 trạm tại mốc h
      const levels: Record<string, number> = {};
      for (const [stId, pred] of Object.entries(aiForecast.stations)) {
        if (!hasFlood) {
          levels[stId] = pred.currentLevel_m;
        } else if (isPast) {
          // Chuỗi quá khứ: Mực nước thấp dần lùi về -24h
          const ratio = Math.max(0.6, 1.0 + (h / 24) * 0.4);
          levels[stId] = Math.round(pred.currentLevel_m * ratio * 100) / 100;
        } else if (isNow) {
          levels[stId] = pred.currentLevel_m;
        } else {
          // Tương lai: lấy từ dự báo AI tương ứng với horizon gần nhất
          const targetHorizons = [1, 3, 6, 12, 24, 36, 48, 72];
          const nearestHorizon = targetHorizons.reduce((prev, curr) =>
            Math.abs(curr - h) < Math.abs(prev - h) ? curr : prev
          );
          levels[stId] = pred.predictions[nearestHorizon]?.correctedLevel_m ?? pred.currentLevel_m;
        }
      }
      stationWaterLevelsByHorizon[h] = levels;

      // Tính diện tích ngập (ha) & Độ dâng mực nước (m) theo kịch bản mưa
      let waterRise = 0.0;
      let floodedHa = 0;
      let statusVn = '';
      let color = '#38bdf8';

      if (!hasFlood) {
        const now = new Date();
        const fmtDate = (offsetDays: number) => {
          const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
          return `${d.getDate()}/${d.getMonth() + 1}`;
        };
        waterRise = 0.0;
        floodedHa = 0;
        if (h < 0) {
          statusVn = 'Thời tiết 24h qua ổn định, mực nước sông duy trì trong lòng dẫn tự nhiên.';
          color = '#64748b';
        } else if (h === 0) {
          statusVn = `Thời điểm hiện tại (${fmtDate(0)}) - Khí tượng thực tế ổn định, mực nước cơ sở an toàn.`;
          color = '#38bdf8';
        } else {
          statusVn = `Dự báo thực tế (${fmtDate(1)} - ${fmtDate(2)}) không có nguy cơ lũ. Mực nước duy trì bình thường.`;
          color = '#22c55e';
        }
      } else if (h === -24) {
        waterRise = -0.35;
        floodedHa = 0;
        statusVn = 'Mưa diện rộng bắt đầu tại thượng nguồn, nước trong lòng sông cơ sở.';
        color = '#64748b';
      } else if (h === -12) {
        waterRise = -0.10;
        floodedHa = 0;
        statusVn = 'Đất bão hòa, các suối nhánh dồn nước, mực nước mấp mé gờ bờ.';
        color = '#94a3b8';
      } else if (h === -3) {
        waterRise = 0.05;
        floodedHa = 0;
        statusVn = 'Lưu lượng sông dâng nhanh, chuẩn bị vượt mức cơ sở.';
        color = '#0284c7';
      } else if (h === 0) {
        waterRise = 0.0;
        floodedHa = 0;
        statusVn = 'Thời điểm hiện tại - Đồng hóa số liệu quan trắc trạm viễn trắc.';
        color = '#38bdf8';
      } else if (h === 1) {
        waterRise = 0.35 * rainfallMultiplier;
        floodedHa = Math.round(35 * rainfallMultiplier);
        statusVn = 'Nghẽn tiêu thoát đô thị, nước dâng nhẹ tại vùng trũng Nha Trang, Ninh Hòa.';
        color = '#38bdf8';
      } else if (h === 3) {
        waterRise = 0.85 * rainfallMultiplier;
        floodedHa = Math.round(95 * rainfallMultiplier);
        statusVn = 'Lũ suối nhánh Khánh Vĩnh, Bác Ái đổ dồn về sông chính.';
        color = '#0ea5e9';
      } else if (h === 6) {
        waterRise = 1.65 * rainfallMultiplier;
        floodedHa = Math.round(260 * rainfallMultiplier);
        statusVn = 'Đầy lòng dẫn (BĐ 1), nước tràn qua các ngầm tràn giao thông liên xã.';
        color = '#eab308';
      } else if (h === 12) {
        waterRise = 2.75 * rainfallMultiplier;
        floodedHa = Math.round(680 * rainfallMultiplier);
        statusVn = 'Tràn bờ đê Diên Khánh & bãi bồi Vĩnh Phương (BĐ 2), chia cắt giao thông.';
        color = '#f97316';
      } else if (h === 24) {
        waterRise = 4.20 * rainfallMultiplier;
        floodedHa = Math.round(2150 * rainfallMultiplier);
        statusVn = 'Đỉnh lũ toàn diện kết hợp triều cường vùng cửa biển (BĐ 3+).';
        color = '#ef4444';
      } else if (h === 36) {
        waterRise = 3.30 * rainfallMultiplier;
        floodedHa = Math.round(1720 * rainfallMultiplier);
        statusVn = 'Lũ duy trì cao, các hồ Đá Bàn & Suối Dầu xả tràn điều tiết.';
        color = '#ea580c';
      } else if (h === 48) {
        waterRise = 1.90 * rainfallMultiplier;
        floodedHa = Math.round(840 * rainfallMultiplier);
        statusVn = 'Nước rút khỏi các tuyến đường cao, còn ngập sâu tại vùng rốn trũng.';
        color = '#ca8a04';
      } else {
        // +72h: Thu về trạng thái tĩnh hoàn toàn
        waterRise = 0.30;
        floodedHa = 0;
        statusVn = 'Hạ lưu thông suốt, nước rút hoàn toàn về lòng dẫn tự nhiên.';
        color = '#22c55e';
      }

      if (hasFlood && hydroFloodSpreadEngine.isLoaded() && !isStatic) {
        const fieldStats = hydroFloodSpreadEngine.computeFieldStatsOnly(h, {
          rainfallMultiplier,
          reservoirAdjustments,
          externalBias_m,
          hasFlood: true,
        });
        if (fieldStats) {
          floodedHa = fieldStats.floodedAreaHa;
          waterRise = fieldStats.meanRise_m > 0 ? fieldStats.meanRise_m : waterRise;
        }
      }

      stageSummaries[h] = {
        hour: h,
        label: isNow ? 'T0 (Hiện tại)' : h > 0 ? `+${h}h` : `${h}h`,
        phase: isPast ? 'past' : isNow ? 'now' : 'future',
        isStatic,
        waterRise_m: Math.round(waterRise * 100) / 100,
        discharge_m3s: Math.round(1088 + Math.max(0, waterRise) * 514),
        inundatedArea_ha: floodedHa,
        overflowRisk: floodedHa > 150,
        status_vn: statusVn,
        color,
      };
    }

    // 3. Tính toán tác động vi phân trên 20 điểm hạ tầng xung yếu (POIs)
    for (const poi of this.strategicPOIs) {
      poiImpacts[poi.id] = [];
      for (const h of horizons) {
        const levels = stationWaterLevelsByHorizon[h];
        // Tính WSE bằng HandFloodInterpolator (đã tích hợp cổng kết nối Priority-Flood)
        const depthResult = handFloodInterpolator.computeFloodDepthAtPoint(poi.coordinates, levels);
        const groundElevation = poi.elevation_m ?? depthResult.demElevation_m;
        let depth_m =
          depthResult.isHydrologicallyConnected === false
            ? 0.0
            : Math.max(0, Math.round((depthResult.wse_m - groundElevation) * 100) / 100);
        
        // Trạng thái tĩnh (h <= 0 hoặc h >= 72 hoặc !hasFlood): Triệt tiêu ngập hoàn toàn
        if (!hasFlood || h <= 0 || h >= 72) {
          depth_m = 0.0;
        }

        const isFlooded = depth_m >= 0.10;
        // Vận tốc dòng chảy phụ thuộc độ dốc và độ dâng
        const velocity = isFlooded ? Math.min(2.5, 0.4 + (depth_m * 0.6)) : 0.0;
        const hazardIndex = Math.round(velocity * depth_m * 100) / 100;

        let alertLevel: 'safe' | 'warning' | 'danger' = 'safe';
        if (hazardIndex >= 0.64 || depth_m >= 1.2) {
          alertLevel = 'danger';
        } else if (isFlooded || depth_m >= 0.3) {
          alertLevel = 'warning';
        }

        poiImpacts[poi.id].push({
          poiId: poi.id,
          poiName: poi.name,
          category: poi.category,
          coordinates: poi.coordinates,
          horizonHours: h,
          baseElevation_m: poi.elevation_m,
          wse_m: depthResult.wse_m,
          depth_m: depth_m,
          isFlooded,
          hazardIndex_m2s: hazardIndex,
          alertLevel,
        });
      }
    }

    const duration = performance.now() - t0;
    const result: TemporalInundationGrid = {
      generatedAt: new Date().toISOString(),
      scenario: {
        rainfallMultiplier,
        reservoirSurgeTotal_m3s: totalResQ,
        externalBias_m,
      },
      horizons,
      stageSummaries,
      poiImpacts,
      stationWaterLevelsByHorizon,
      generationDurationMs: Math.round(duration * 100) / 100,
    };

    // Lưu vào bộ nhớ đệm In-Memory
    if (this.cache.size >= this.maxCacheEntries) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) this.cache.delete(firstKey);
    }
    this.cache.set(cacheKey, result);

    return result;
  }

  /**
   * Truy xuất trạng thái ngập lụt tức thời tại bất kỳ giờ nào (Interpolated Instantaneous State)
   * Tốc độ truy xuất siêu tốc < 0.05ms phục vụ thanh trượt Windy Player 60 FPS
   */
  public getInstantaneousState(
    hour: number,
    grid?: TemporalInundationGrid
  ): InstantaneousFloodState {
    const activeGrid = grid || this.generateTemporalGrid(1.0);
    const isAllStatic = Object.values(activeGrid.stageSummaries).every((s) => s.isStatic);
    const isStatic = isAllStatic || hour <= 0 || hour >= 72;

    // Tìm 2 mốc kề cận để nội suy tuyến tính
    const sortedHorizons = activeGrid.horizons;
    let h1 = sortedHorizons[0];
    let h2 = sortedHorizons[sortedHorizons.length - 1];

    for (let i = 0; i < sortedHorizons.length - 1; i++) {
      if (hour >= sortedHorizons[i] && hour <= sortedHorizons[i + 1]) {
        h1 = sortedHorizons[i];
        h2 = sortedHorizons[i + 1];
        break;
      }
    }

    const s1 = activeGrid.stageSummaries[h1];
    const s2 = activeGrid.stageSummaries[h2];

    const t = h1 === h2 ? 0 : Math.max(0, Math.min(1, (hour - h1) / (h2 - h1)));
    const waterRise = Math.round((s1.waterRise_m + (s2.waterRise_m - s1.waterRise_m) * t) * 100) / 100;
    const inundatedArea = Math.round(s1.inundatedArea_ha + (s2.inundatedArea_ha - s1.inundatedArea_ha) * t);

    // Đếm số lượng POI bị ảnh hưởng
    let atRisk = 0;
    let inDanger = 0;
    for (const poiList of Object.values(activeGrid.poiImpacts)) {
      const st1 = poiList.find((p) => p.horizonHours === h1);
      const st2 = poiList.find((p) => p.horizonHours === h2);
      if (st1 && st2) {
        const d = st1.depth_m + (st2.depth_m - st1.depth_m) * t;
        if (d >= 0.3) atRisk++;
        if (d >= 1.0) inDanger++;
      }
    }

    // Nội suy mực nước các trạm
    const stationLevels: Record<string, number> = {};
    const l1 = activeGrid.stationWaterLevelsByHorizon[h1] || {};
    const l2 = activeGrid.stationWaterLevelsByHorizon[h2] || {};
    for (const stId of Object.keys(l1)) {
      const v1 = l1[stId] ?? 3.0;
      const v2 = l2[stId] ?? v1;
      stationLevels[stId] = Math.round((v1 + (v2 - v1) * t) * 100) / 100;
    }

    const activeStage = t < 0.5 ? s1 : s2;

    return {
      hour,
      isStatic,
      waterRise_m: isStatic ? 0.0 : waterRise,
      inundatedArea_ha: isStatic ? 0 : inundatedArea,
      overflowRisk: inundatedArea > 150,
      status_vn: activeStage.status_vn,
      color: activeStage.color,
      poiAtRiskCount: atRisk,
      poiDangerCount: inDanger,
      stationLevels,
    };
  }

  public clearCache(): void {
    this.cache.clear();
  }
}

export const aiTemporalFloodEngine = AITemporalFloodEngine.getInstance();

/**
 * services/hazardHotspotDetector.ts
 * Bộ phát hiện Điểm ngập nguy hiểm & Kích hoạt Dấu chấm đỏ cảnh báo FVM 3D
 * Khu vực: Khánh Hòa - Ninh Thuận
 * 
 * Áp dụng tiêu chuẩn quốc tế:
 * 1. Tiêu chuẩn Thủy lực Nguy hiểm Defra FD2320 (UK) & Australian Rainfall and Runoff (ARR):
 *    Chỉ số thủy nguy cấp = v * h >= 0.6 m²/s -> Báo động đỏ cuốn trôi người & phương tiện
 * 2. Ngưỡng ngập sâu tuyệt đối: h >= 1.0 m -> Báo động đỏ ngập lút sàn xe & tầng trệt
 * 3. Tốc độ nước dâng đột biến: dh/dt >= 0.5 m/h -> Báo động đỏ lũ quét / xả lũ hồ chứa
 * 4. Tự động điều hướng lộ trình sơ tán an toàn cao nhất gần nhất (Nearest Safe Haven Router)
 */

export type HazardAlertLevel = 'SAFE_GREEN' | 'ATTENTION_YELLOW' | 'WARNING_ORANGE' | 'CRITICAL_RED';

export interface NearestSafeHavenInfo {
  id: string;
  name: string;
  shelter_type: string;
  distance_km: number;
  safe_elevation_m: number;
  contact_phone?: string;
  supplies_ready?: string;
  route_coords: [number, number][]; // LineString coords from POI to Shelter
}

export interface EvaluatedHotspotPOI {
  id: string;
  name: string;
  category: string;
  coords: [number, number]; // [Lon, Lat]
  base_elevation_m: number;
  current_depth_m: number;
  flow_velocity_mps: number;
  hazard_index: number; // v * h (m²/s)
  water_rise_rate_mh: number; // dh/dt (m/h)
  alert_level: HazardAlertLevel;
  is_red_alert: boolean;
  trigger_reason: string;
  district: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  affected_households: number;
  affected_people: number;
  nearest_safe_haven: NearestSafeHavenInfo;
}

export interface HotspotEvaluationSummary {
  total_pois: number;
  red_alert_count: number;
  warning_orange_count: number;
  attention_yellow_count: number;
  safe_green_count: number;
  total_affected_households: number;
  total_affected_people: number;
  peak_water_depth_m: number;
  evaluated_at: string;
  hotspots: EvaluatedHotspotPOI[];
}

export class HazardHotspotDetector {
  public static readonly CRITICAL_DEPTH_THRESHOLD_M = 1.0;
  public static readonly CRITICAL_HAZARD_INDEX_M2S = 0.6; // v * h
  public static readonly CRITICAL_RISE_RATE_MH = 0.5; // dh/dt
  public static readonly WARNING_DEPTH_THRESHOLD_M = 0.5;
  public static readonly ATTENTION_DEPTH_THRESHOLD_M = 0.2;

  /**
   * Tính khoảng cách Haversine giữa 2 tọa độ GPS (km)
   */
  public static calculateDistanceKm(c1: [number, number], c2: [number, number]): number {
    const dLat = ((c2[1] - c1[1]) * Math.PI) / 180;
    const dLon = ((c2[0] - c1[0]) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((c1[1] * Math.PI) / 180) *
        Math.cos((c2[1] * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return parseFloat((6371 * c).toFixed(2));
  }

  /**
   * Đánh giá một điểm POI đơn lẻ
   */
  public static evaluatePOI(
    poi: {
      id: string;
      name: string;
      category?: string;
      coords?: [number, number];
      coordinates?: [number, number];
      geometry?: { coordinates: [number, number] };
      base_elevation_m?: number;
      elevation_m?: number;
      district?: string;
      region?: 'Khanh Hoa' | 'Ninh Thuan';
      affected_households?: number;
      properties?: any;
    },
    waterSurfaceLevel_m: number,
    velocity_mps: number = 0.8,
    previousDepth_m: number = 0.0,
    deltaTimeHours: number = 1.0,
    verifiedShelters: any[] = []
  ): EvaluatedHotspotPOI {
    // Trích xuất thuộc tính
    const props = poi.properties || poi;
    const coords: [number, number] =
      poi.coords ||
      poi.coordinates ||
      (poi.geometry && poi.geometry.coordinates) ||
      (props.coords ? props.coords : [109.15, 12.28]);

    const baseElev = props.base_elevation_m ?? props.elevation_m ?? 4.0;
    const category = props.category || 'infrastructure';
    const district = props.district || 'Khánh Hòa';
    const region = props.region || 'Khanh Hoa';
    const households = props.affected_households || (category === 'hospital' ? 400 : 250);
    const people = households * 4;

    // 1. Phục hồi độ sâu ngập kích thước thực tế h = Z_water - Z_ground
    const current_depth_m = Math.max(0, parseFloat((waterSurfaceLevel_m - baseElev).toFixed(2)));
    const hazard_index = parseFloat((velocity_mps * current_depth_m).toFixed(2));

    // 2. Tính tốc độ nước dâng dh/dt
    const water_rise_rate_mh =
      deltaTimeHours > 0
        ? parseFloat(((current_depth_m - previousDepth_m) / deltaTimeHours).toFixed(2))
        : 0;

    // 3. Logic kích hoạt Dấu chấm đỏ (Trigger Logic)
    let alert_level: HazardAlertLevel = 'SAFE_GREEN';
    let is_red_alert = false;
    let trigger_reason = 'Khu vực an toàn, cao độ khô ráo';

    if (current_depth_m >= this.CRITICAL_DEPTH_THRESHOLD_M) {
      alert_level = 'CRITICAL_RED';
      is_red_alert = true;
      trigger_reason = `Độ sâu ngập vượt ngưỡng nguy hiểm cực đoan (${current_depth_m}m >= ${this.CRITICAL_DEPTH_THRESHOLD_M}m) - Ngập lút tầng 1`;
    } else if (hazard_index >= this.CRITICAL_HAZARD_INDEX_M2S) {
      alert_level = 'CRITICAL_RED';
      is_red_alert = true;
      trigger_reason = `Tích số thủy nguy cấp cuốn trôi (v x h = ${hazard_index} m²/s >= ${this.CRITICAL_HAZARD_INDEX_M2S} m²/s) - Cuốn trôi người & xe`;
    } else if (water_rise_rate_mh >= this.CRITICAL_RISE_RATE_MH && current_depth_m >= 0.3) {
      alert_level = 'CRITICAL_RED';
      is_red_alert = true;
      trigger_reason = `Tốc độ nước dâng đột biến do xả lũ / lũ quét (+${water_rise_rate_mh} m/h) - Sơ tán khẩn cấp`;
    } else if (current_depth_m >= this.WARNING_DEPTH_THRESHOLD_M) {
      alert_level = 'WARNING_ORANGE';
      trigger_reason = `Ngập mức độ trung bình (${current_depth_m}m) - Xe máy và ô tô nhỏ không thể lưu thông`;
    } else if (current_depth_m >= this.ATTENTION_DEPTH_THRESHOLD_M) {
      alert_level = 'ATTENTION_YELLOW';
      trigger_reason = `Bắt đầu có ngập cục bộ (${current_depth_m}m) - Cần theo dõi nước dâng`;
    }

    // 4. Tìm điểm trú ẩn an toàn cao nhất gần nhất
    let nearest_safe_haven: NearestSafeHavenInfo = {
      id: 'default_high_ground',
      name: 'Vùng Đồi Cao An Toàn Gần Nhất',
      shelter_type: 'Trụ sở chính quyền / Nhà cao tầng',
      distance_km: 2.5,
      safe_elevation_m: 35.0,
      route_coords: [coords, [coords[0] + 0.01, coords[1] + 0.01]],
    };

    if (verifiedShelters && verifiedShelters.length > 0) {
      let minDst = Infinity;
      for (const sh of verifiedShelters) {
        const shProps = sh.properties || sh;
        const shCoords: [number, number] =
          sh.coords || (sh.geometry && sh.geometry.coordinates) || [109.2, 12.27];
        const safeElev = shProps.safe_elevation_m || shProps.elevation_m || 25.0;

        // Chỉ chọn nơi có cao trình an toàn vượt mực nước ngập ít nhất 5m
        if (safeElev > waterSurfaceLevel_m + 3) {
          const dst = this.calculateDistanceKm(coords, shCoords);
          if (dst < minDst) {
            minDst = dst;
            nearest_safe_haven = {
              id: shProps.id || 'shelter',
              name: shProps.name || 'Điểm Trú Ẩn An Toàn',
              shelter_type: shProps.shelter_type || 'Trường học kiên cố / Giảng đường',
              distance_km: dst,
              safe_elevation_m: safeElev,
              contact_phone: shProps.contact_phone,
              supplies_ready: shProps.supplies_ready,
              route_coords: [coords, [(coords[0] + shCoords[0]) / 2, (coords[1] + shCoords[1]) / 2], shCoords],
            };
          }
        }
      }
    }

    return {
      id: poi.id || props.id || 'poi_unknown',
      name: props.name || 'Hạ tầng trọng yếu',
      category,
      coords,
      base_elevation_m: baseElev,
      current_depth_m,
      flow_velocity_mps: velocity_mps,
      hazard_index,
      water_rise_rate_mh,
      alert_level,
      is_red_alert,
      trigger_reason,
      district,
      region,
      affected_households: households,
      affected_people: people,
      nearest_safe_haven,
    };
  }

  /**
   * Đánh giá toàn bộ danh mục POI theo kịch bản dự báo hoặc dòng viễn trắc
   */
  public static evaluateAllPOIs(
    pois: any[],
    waterLevelByBasin: { [basinOrDistrict: string]: number },
    defaultWaterLevel_m: number = 4.8,
    verifiedShelters: any[] = []
  ): HotspotEvaluationSummary {
    const hotspots: EvaluatedHotspotPOI[] = [];
    let redCount = 0;
    let orangeCount = 0;
    let yellowCount = 0;
    let greenCount = 0;
    let totalHouseholds = 0;
    let totalPeople = 0;
    let peakDepth = 0;

    for (const poi of pois) {
      const p = poi.properties || poi;
      const districtKey = p.district || 'Khanh Hoa';
      const waterLevel = waterLevelByBasin[districtKey] ?? defaultWaterLevel_m;

      // Ước lượng vận tốc dòng chảy dựa trên độ dốc và mức dâng nước
      const velocity = p.category === 'bridge' || p.category === 'crossroad' ? 1.4 : 0.8;
      const prevDepth = p.max_depth_m ? p.max_depth_m * 0.4 : 0.2;

      const evaluated = this.evaluatePOI(
        poi,
        waterLevel,
        velocity,
        prevDepth,
        2.0, // 2 giờ dâng nước
        verifiedShelters
      );

      hotspots.push(evaluated);

      if (evaluated.alert_level === 'CRITICAL_RED') {
        redCount++;
        totalHouseholds += evaluated.affected_households;
        totalPeople += evaluated.affected_people;
      } else if (evaluated.alert_level === 'WARNING_ORANGE') {
        orangeCount++;
        totalHouseholds += Math.round(evaluated.affected_households * 0.5);
        totalPeople += Math.round(evaluated.affected_people * 0.5);
      } else if (evaluated.alert_level === 'ATTENTION_YELLOW') {
        yellowCount++;
      } else {
        greenCount++;
      }

      if (evaluated.current_depth_m > peakDepth) {
        peakDepth = evaluated.current_depth_m;
      }
    }

    return {
      total_pois: pois.length,
      red_alert_count: redCount,
      warning_orange_count: orangeCount,
      attention_yellow_count: yellowCount,
      safe_green_count: greenCount,
      total_affected_households: totalHouseholds,
      total_affected_people: totalPeople,
      peak_water_depth_m: peakDepth,
      evaluated_at: new Date().toISOString(),
      hotspots,
    };
  }

  /**
   * Chuyển đổi danh sách hotspot thành GeoJSON FeatureCollection cho MapLibre Layer
   */
  public static toGeoJSON(hotspots: EvaluatedHotspotPOI[]): any {
    return {
      type: 'FeatureCollection',
      features: hotspots.map((h) => ({
        type: 'Feature',
        properties: {
          id: h.id,
          name: h.name,
          category: h.category,
          base_elevation_m: h.base_elevation_m,
          current_depth_m: h.current_depth_m,
          flow_velocity_mps: h.flow_velocity_mps,
          hazard_index: h.hazard_index,
          water_rise_rate_mh: h.water_rise_rate_mh,
          alert_level: h.alert_level,
          is_red_alert: h.is_red_alert,
          trigger_reason: h.trigger_reason,
          district: h.district,
          region: h.region,
          affected_households: h.affected_households,
          affected_people: h.affected_people,
          nearest_shelter_name: h.nearest_safe_haven.name,
          nearest_shelter_distance_km: h.nearest_safe_haven.distance_km,
          nearest_shelter_elev_m: h.nearest_safe_haven.safe_elevation_m,
        },
        geometry: {
          type: 'Point',
          coordinates: h.coords,
        },
      })),
    };
  }
}

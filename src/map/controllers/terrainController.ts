/**
 * src/map/controllers/terrainController.ts
 * Điều khiển Địa hình 3D, Chiếu sáng Mặt trời Thời gian thực & Đổ bóng Hillshade FVM 3D
 * Tầng Hiển thị 3D (3D Map Engine) - Quản lý góc chiếu, độ tương phản và ánh sáng tự nhiên
 */

import type { SolarPosition, DynamicHillshadeLighting } from '../../types/hydrology.types';

export type { SolarPosition, DynamicHillshadeLighting };

export class TerrainController {
  // Tọa độ trung tâm vùng dự án Tỉnh Khánh Hòa
  private static readonly DEFAULT_LAT = 12.0;
  private static readonly DEFAULT_LON = 109.0;

  /**
   * Tính toán vị trí góc mặt trời gần đúng theo tọa độ và thời gian
   */
  public static calculateSunPosition(
    date: Date = new Date(),
    lat: number = this.DEFAULT_LAT,
    lon: number = this.DEFAULT_LON
  ): SolarPosition {
    const hours = date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;

    // Ngày trong năm (1 - 365)
    const startOfYear = new Date(date.getFullYear(), 0, 1);
    const dayOfYear =
      Math.floor((date.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    // Góc nghiêng xích đạo (Declination) theo độ
    const declination = 23.45 * Math.sin(((284 + dayOfYear) / 365) * 2 * Math.PI);
    const declinationRad = (declination * Math.PI) / 180;
    const latRad = (lat * Math.PI) / 180;

    // Giờ mặt trời địa phương (Solar hour angle)
    // Kinh tuyến chuẩn VN UTC+7 là 105 độ. Tỉnh Khánh Hòa ở ~109 độ -> lệch khoảng +16 phút
    const solarTimeCorr = ((lon - 105.0) * 4) / 60; // giờ
    const localSolarTime = hours + solarTimeCorr;
    const hourAngle = (localSolarTime - 12) * 15; // 15 độ/giờ
    const hourAngleRad = (hourAngle * Math.PI) / 180;

    // Góc nâng mặt trời (Altitude)
    const sinAltitude =
      Math.sin(latRad) * Math.sin(declinationRad) +
      Math.cos(latRad) * Math.cos(declinationRad) * Math.cos(hourAngleRad);
    const altitudeRad = Math.asin(Math.max(-1, Math.min(1, sinAltitude)));
    const altitude = (altitudeRad * 180) / Math.PI;

    // Góc phương vị (Azimuth): tính từ phía Bắc (0°) theo chiều kim đồng hồ
    const cosAzimuth =
      (Math.sin(declinationRad) - Math.sin(latRad) * Math.sin(altitudeRad)) /
      (Math.cos(latRad) * Math.cos(altitudeRad) + 1e-6);
    let azimuth = (Math.acos(Math.max(-1, Math.min(1, cosAzimuth))) * 180) / Math.PI;
    if (hourAngle > 0) {
      azimuth = 360 - azimuth;
    }

    const isDaylight = altitude > -4; // Bao gồm cả rạng đông / chạng vạng
    const timeLabel = date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

    return {
      azimuth: Math.round(azimuth),
      altitude: Math.round(altitude * 10) / 10,
      isDaylight,
      timeLabel,
    };
  }

  /**
   * Chuyển đổi vị trí mặt trời thành thông số ánh sáng tối ưu cho Hillshade MapLibre
   */
  public static getHillshadeSettings(date: Date = new Date()): DynamicHillshadeLighting {
    const sun = this.calculateSunPosition(date);
    const hours = date.getHours() + date.getMinutes() / 60;

    // MapLibre hillshade-illumination-direction quy ước hướng nguồn sáng chiếu đến
    let illuminationDirection = sun.azimuth;

    let exaggeration = 0.55;
    let shadowColor = '#475569';
    let highlightColor = '#ffffff';
    let timeDescription = 'Ban ngày (Nắng tiêu chuẩn)';

    if (hours >= 5.5 && hours < 7.5) {
      // Bình minh (Đông - Đông Nam)
      timeDescription = 'Bình minh rạng đông (Ánh vàng ấm)';
      exaggeration = 0.7;
      shadowColor = '#334155';
      highlightColor = '#fed7aa'; // Cam vàng ấm
    } else if (hours >= 7.5 && hours < 11.5) {
      // Buổi sáng
      timeDescription = 'Buổi sáng (Ánh sáng trong rõ)';
      exaggeration = 0.58;
      shadowColor = '#475569';
      highlightColor = '#ffffff';
    } else if (hours >= 11.5 && hours < 13.5) {
      // Trưa đỉnh đầu
      timeDescription = 'Giữa trưa (Đỉnh đầu, bóng ngắn)';
      exaggeration = 0.4;
      shadowColor = '#64748b';
      highlightColor = '#ffffff';
    } else if (hours >= 13.5 && hours < 16.5) {
      // Chiều
      timeDescription = 'Buổi chiều (Góc chiếu Tây Nam)';
      exaggeration = 0.6;
      shadowColor = '#334155';
      highlightColor = '#fef08a'; // Vàng dịu
    } else if (hours >= 16.5 && hours < 18.5) {
      // Hoàng hôn
      timeDescription = 'Hoàng hôn (Bóng đổ dài tím hồng)';
      exaggeration = 0.75;
      shadowColor = '#1e1b4b'; // Xanh chàm tím
      highlightColor = '#fbcfe8'; // Hồng nhạt
    } else {
      // Ban đêm
      timeDescription = 'Ban đêm (Mô phỏng ánh trăng huyền ảo)';
      illuminationDirection = 315;
      exaggeration = 0.45;
      shadowColor = '#020617'; // Tối sâu
      highlightColor = '#94a3b8'; // Bạc dịu
    }

    return {
      illuminationDirection,
      exaggeration,
      shadowColor,
      highlightColor,
      timeDescription,
    };
  }
}

// Tương thích ngược: SolarLightingService trỏ về TerrainController
export const SolarLightingService = TerrainController;
export type SolarLightingService = TerrainController;

/**
 * src/models/riverEditor/splineSmoothingService.ts
 * Bộ Nội Suy & Làm Mượt Đường Cong Sông Suối (Catmull-Rom / Chaikin Spline)
 * Phân hệ: FVM River Editor Studio
 */

import type { RiverVertex, SplineSmoothingOptions } from '../../types/riverEditor.types';

export class SplineSmoothingService {
  /**
   * Tính khoảng cách Haversine giữa 2 tọa độ (đơn vị: km)
   */
  public static calculateHaversineDistanceKm(
    p1: [number, number],
    p2: [number, number]
  ): number {
    const R = 6371.0; // Bán kính Trái Đất (km)
    const dLat = ((p2[1] - p1[1]) * Math.PI) / 180;
    const dLon = ((p2[0] - p1[0]) * Math.PI) / 180;
    const lat1 = (p1[1] * Math.PI) / 180;
    const lat2 = (p2[1] * Math.PI) / 180;

    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.sin(dLon / 2) * Math.sin(dLon / 2) * Math.cos(lat1) * Math.cos(lat2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }

  /**
   * Tính tổng chiều dài tuyến sông (đơn vị: km)
   */
  public static calculateTotalLengthKm(vertices: RiverVertex[]): number {
    if (!vertices || vertices.length < 2) return 0;
    let totalKm = 0;
    for (let i = 0; i < vertices.length - 1; i++) {
      totalKm += this.calculateHaversineDistanceKm(
        [vertices[i][0], vertices[i][1]],
        [vertices[i + 1][0], vertices[i + 1][1]]
      );
    }
    return Math.round(totalKm * 100) / 100;
  }

  /**
   * Tính độ dốc trung bình của tuyến sông (đơn vị: độ / degree)
   */
  public static calculateAverageSlopeDeg(
    vertices: RiverVertex[],
    totalLengthKm: number
  ): number {
    if (!vertices || vertices.length < 2 || totalLengthKm <= 0) return 0;
    const zStart = vertices[0][2];
    const zEnd = vertices[vertices.length - 1][2];
    const deltaZ = Math.abs(zStart - zEnd);
    const lengthM = totalLengthKm * 1000;
    const slopeRad = Math.atan2(deltaZ, lengthM);
    const slopeDeg = (slopeRad * 180) / Math.PI;
    return Math.round(slopeDeg * 100) / 100;
  }

  /**
   * Đánh giá 1 điểm nội suy Catmull-Rom giữa 4 điểm kiểm soát P0, P1, P2, P3 tại tham số t in [0, 1]
   */
  private static catmullRomPoint(
    p0: RiverVertex,
    p1: RiverVertex,
    p2: RiverVertex,
    p3: RiverVertex,
    t: number
  ): RiverVertex {
    const t2 = t * t;
    const t3 = t2 * t;

    // Hệ số ma trận Catmull-Rom (Tension = 0.5)
    const f1 = -0.5 * t3 + t2 - 0.5 * t;
    const f2 = 1.5 * t3 - 2.5 * t2 + 1.0;
    const f3 = -1.5 * t3 + 2.0 * t2 + 0.5 * t;
    const f4 = 0.5 * t3 - 0.5 * t2;

    const lon = p0[0] * f1 + p1[0] * f2 + p2[0] * f3 + p3[0] * f4;
    const lat = p0[1] * f1 + p1[1] * f2 + p2[1] * f3 + p3[1] * f4;
    // Cao độ Z nội suy tuyến tính theo khoảng cách t để bảo toàn cao trình đáy sông
    const ele = p1[2] * (1 - t) + p2[2] * t;

    return [
      Math.round(lon * 100000) / 100000,
      Math.round(lat * 100000) / 100000,
      Math.round(ele * 10) / 10
    ];
  }

  /**
   * Tạo đường cong mượt Catmull-Rom Spline từ danh sách đỉnh kiểm soát
   */
  public static smoothSpline(
    controlPoints: RiverVertex[],
    options: SplineSmoothingOptions = { enabled: true, resolutionFactor: 6, tension: 0.5 }
  ): RiverVertex[] {
    if (!options.enabled || !controlPoints || controlPoints.length < 3) {
      return [...controlPoints];
    }

    const n = controlPoints.length;
    const result: RiverVertex[] = [];

    // Tạo điểm ảo mở rộng ở 2 đầu (ghost endpoints)
    const pStartGhost: RiverVertex = [
      2 * controlPoints[0][0] - controlPoints[1][0],
      2 * controlPoints[0][1] - controlPoints[1][1],
      controlPoints[0][2]
    ];
    const pEndGhost: RiverVertex = [
      2 * controlPoints[n - 1][0] - controlPoints[n - 2][0],
      2 * controlPoints[n - 1][1] - controlPoints[n - 2][1],
      controlPoints[n - 1][2]
    ];

    const extendedPoints = [pStartGhost, ...controlPoints, pEndGhost];
    const segments = controlPoints.length - 1;
    const numSubdivisions = Math.max(2, Math.min(16, options.resolutionFactor));

    for (let i = 0; i < segments; i++) {
      const p0 = extendedPoints[i];
      const p1 = extendedPoints[i + 1];
      const p2 = extendedPoints[i + 2];
      const p3 = extendedPoints[i + 3];

      for (let step = 0; step < numSubdivisions; step++) {
        const t = step / numSubdivisions;
        result.push(this.catmullRomPoint(p0, p1, p2, p3, t));
      }
    }

    // Đảm bảo đỉnh cuối cùng khớp chính xác với controlPoints[n-1]
    result.push([...controlPoints[n - 1]]);

    return result;
  }
}

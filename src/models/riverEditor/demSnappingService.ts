/**
 * src/models/riverEditor/demSnappingService.ts
 * Dịch vụ Bắt dính Địa hình DEM (Valley Snapping) & Đỉnh Nút Mạng Thủy Văn (Topology Snapping)
 * Phân hệ: FVM River Editor Studio
 */

import { ElevationService } from '../../data/repositories/DemRepository';
import type { RiverVertex, SnappingOptions } from '../../types/riverEditor.types';

export class DemSnappingService {
  private static instance: DemSnappingService | null = null;
  private elevationService: ElevationService;

  private constructor() {
    this.elevationService = ElevationService.getInstance();
  }

  public static getInstance(): DemSnappingService {
    if (!this.instance) {
      this.instance = new DemSnappingService();
    }
    return this.instance;
  }

  /**
   * Lấy cao độ tức thời tại tọa độ [lon, lat]
   */
  public sampleElevation(lon: number, lat: number): number {
    const res = this.elevationService.getElevationAt(lon, lat);
    return Math.round(res.elevation * 10) / 10;
  }

  /**
   * Tự động dò tìm điểm có cao độ thấp nhất (đáy lòng suối/thung lũng)
   * trong bán kính cục bộ (Valley Snapping)
   */
  public snapToValley(
    lon: number,
    lat: number,
    radiusMeters: number = 45
  ): RiverVertex {
    const centerEle = this.sampleElevation(lon, lat);

    // 1 độ vĩ tuyến ~ 111,000 mét; 1 độ kinh tuyến tại 12 độ Bắc ~ 108,500 mét
    const deltaLat = radiusMeters / 111000;
    const deltaLon = radiusMeters / 108500;

    let minEle = centerEle;
    let bestLon = lon;
    let bestLat = lat;

    // Quét lưới 3x3 và 8 góc hướng xung quanh điểm click
    const steps = [-1, -0.5, 0, 0.5, 1];
    for (const sx of steps) {
      for (const sy of steps) {
        if (sx === 0 && sy === 0) continue;
        const testLon = lon + sx * deltaLon;
        const testLat = lat + sy * deltaLat;
        const ele = this.sampleElevation(testLon, testLat);

        if (ele < minEle) {
          minEle = ele;
          bestLon = testLon;
          bestLat = testLat;
        }
      }
    }

    return [
      Math.round(bestLon * 100000) / 100000,
      Math.round(bestLat * 100000) / 100000,
      minEle
    ];
  }

  /**
   * Tự động bắt dính vào điểm đầu/cuối của các nhánh sông lân cận (Topology Snapping)
   */
  public snapToTopology(
    lon: number,
    lat: number,
    existingNodes: RiverVertex[],
    toleranceMeters: number = 25
  ): RiverVertex | null {
    if (!existingNodes || existingNodes.length === 0) return null;

    const deltaLatTolerance = toleranceMeters / 111000;
    const deltaLonTolerance = toleranceMeters / 108500;

    let closestNode: RiverVertex | null = null;
    let minDistanceSq = Infinity;

    for (const node of existingNodes) {
      const dLon = (node[0] - lon) / deltaLonTolerance;
      const dLat = (node[1] - lat) / deltaLatTolerance;
      const distSq = dLon * dLon + dLat * dLat;

      if (distSq <= 1.0 && distSq < minDistanceSq) {
        minDistanceSq = distSq;
        closestNode = node;
      }
    }

    return closestNode;
  }

  /**
   * Tổng hợp giải thuật Snapping (Thung lũng + Nút mạng)
   */
  public resolveSnappedVertex(
    rawLon: number,
    rawLat: number,
    existingNodes: RiverVertex[] = [],
    options: SnappingOptions = { enabled: true, searchRadiusMeters: 45, snapToTopology: true }
  ): { vertex: RiverVertex; snappedType: 'none' | 'valley' | 'topology' } {
    const rawEle = this.sampleElevation(rawLon, rawLat);

    if (!options.enabled) {
      return {
        vertex: [rawLon, rawLat, rawEle],
        snappedType: 'none'
      };
    }

    // 1. Ưu tiên Topology Snapping nếu ở gần một nút sông sẵn có
    if (options.snapToTopology && existingNodes.length > 0) {
      const topoSnapped = this.snapToTopology(rawLon, rawLat, existingNodes, 25);
      if (topoSnapped) {
        return {
          vertex: [topoSnapped[0], topoSnapped[1], topoSnapped[2]],
          snappedType: 'topology'
        };
      }
    }

    // 2. Kế đến là Valley Snapping vào đáy địa hình thung lũng
    const valleySnapped = this.snapToValley(rawLon, rawLat, options.searchRadiusMeters);
    const isValleyShifted = Math.abs(valleySnapped[0] - rawLon) > 0.00005 || Math.abs(valleySnapped[1] - rawLat) > 0.00005;

    return {
      vertex: valleySnapped,
      snappedType: isValleyShifted ? 'valley' : 'none'
    };
  }
}

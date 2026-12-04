/**
 * src/data/loaders/spatialDataLoader.ts
 * Bộ nạp & chuẩn hóa các tập dữ liệu không gian GeoJSON từ thư mục /data/hydro/
 * Tầng Dữ Liệu (Data Layer)
 */

import { OfflineCacheService } from '../cache/offlineCache';

export class SpatialDataLoader {
  /**
   * Nạp tập dữ liệu GeoJSON có lưu đệm ngoại tuyến
   */
  public static async loadGeoJson<T = any>(url: string, cacheKey?: string, ttlMs = 24 * 60 * 60 * 1000): Promise<T> {
    const key = cacheKey || `fvm_geojson_${url.replace(/[^a-zA-Z0-9]/g, '_')}`;
    return OfflineCacheService.getOrFetch<T>(
      key,
      async () => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`[SpatialDataLoader] Không thể tải dữ liệu từ ${url} (HTTP ${response.status})`);
        }
        return response.json();
      },
      ttlMs
    );
  }

  /**
   * Nạp lớp mặt nước hợp nhất
   */
  public static async loadWaterSurface() {
    return this.loadGeoJson('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson');
  }

  /**
   * Nạp lớp mạng lưới sông ngòi RiverATLAS
   */
  public static async loadRiverAtlas() {
    return this.loadGeoJson('/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson');
  }

  /**
   * Nạp hồ chứa LakeATLAS
   */
  public static async loadLakeAtlas() {
    return this.loadGeoJson('/data/hydro/lakeatlas_khanhhoa_ninhthuan.geojson');
  }

  /**
   * Nạp vết ngập viễn thám Sentinel-1 SAR
   */
  public static async loadSentinel1Flood() {
    return this.loadGeoJson('/data/flood/sentinel1_flood_groundtruth_2017.geojson');
  }
}

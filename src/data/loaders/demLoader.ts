/**
 * src/data/loaders/demLoader.ts
 * Bộ nạp & giải mã dữ liệu độ cao DEM nén (Int16Array Base64)
 * Tầng Dữ Liệu (Data Layer)
 */

import { OfflineCacheService } from '../cache/offlineCache';
import type { DemGridPayload } from '../../types/dem.types';

export class DemLoader {
  private static readonly DEM_CACHE_KEY = 'fvm_dem_grid_30m';
  private static readonly DEFAULT_URL = '/data/khanhhoa_ninhthuan_dem_grid.json';

  /**
   * Tải dữ liệu ma trận DEM từ URL hoặc Cache
   */
  public static async load(url = this.DEFAULT_URL): Promise<DemGridPayload> {
    return OfflineCacheService.getOrFetch<DemGridPayload>(
      this.DEM_CACHE_KEY,
      async () => {
        const response = await fetch(url);
        if (!response.ok) {
          throw new Error(`[DemLoader] Không thể tải dữ liệu DEM từ ${url} (HTTP ${response.status})`);
        }
        return response.json();
      },
      7 * 24 * 60 * 60 * 1000 // Cache 7 ngày
    );
  }
}

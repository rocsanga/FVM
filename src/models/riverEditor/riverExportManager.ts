/**
 * src/models/riverEditor/riverExportManager.ts
 * Quản Lý Lưu Trữ, Nạp Chồng & Xuất Bản Tuyến Sông (Storage, Export & Hot-Reload Manager)
 * Phân hệ: FVM River Editor Studio
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type {
  CustomRiverFeature,
  CustomRiverFeatureCollection
} from '../../types/riverEditor.types';
import { RIVER_SOURCES } from '../../map/controllers/riverLayersController';

const STORAGE_KEY = 'fvm_custom_rivers_catalog_v1';

export class RiverExportManager {
  private static instance: RiverExportManager | null = null;
  private memoryCache: Map<number, CustomRiverFeature> = new Map();

  private constructor() {
    this.loadFromStorage();
  }

  public static getInstance(): RiverExportManager {
    if (!this.instance) {
      this.instance = new RiverExportManager();
    }
    return this.instance;
  }

  private loadFromStorage(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CustomRiverFeatureCollection;
          if (parsed && Array.isArray(parsed.features)) {
            for (const f of parsed.features) {
              if (f.properties && f.properties.hyriv_id) {
                this.memoryCache.set(f.properties.hyriv_id, f);
              }
            }
          }
        }
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể nạp từ localStorage:', err);
    }
  }

  private syncToStorage(): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const col = this.toFeatureCollection();
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(col));
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể ghi vào localStorage:', err);
    }
  }

  /**
   * Lấy danh sách toàn bộ các tuyến sông đã lưu
   */
  public getSavedRivers(): CustomRiverFeature[] {
    return Array.from(this.memoryCache.values());
  }

  /**
   * Lưu hoặc cập nhật một tuyến sông
   */
  public saveRiver(feature: CustomRiverFeature): void {
    if (!feature || !feature.properties || !feature.properties.hyriv_id) return;
    this.memoryCache.set(feature.properties.hyriv_id, feature);
    this.syncToStorage();
  }

  /**
   * Xóa một tuyến sông theo ID
   */
  public deleteRiver(hyrivId: number): boolean {
    const existed = this.memoryCache.delete(hyrivId);
    if (existed) {
      this.syncToStorage();
    }
    return existed;
  }

  /**
   * Đóng gói toàn bộ tuyến sông đã chỉnh sửa thành FeatureCollection GeoJSON chuẩn
   */
  public toFeatureCollection(): CustomRiverFeatureCollection {
    return {
      type: 'FeatureCollection',
      name: 'khanhhoa_ninhthuan_custom_rivers',
      crs: {
        type: 'name',
        properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' }
      },
      features: Array.from(this.memoryCache.values())
    };
  }

  /**
   * Xuất chuỗi định dạng JSON chuẩn bị tải xuống
   */
  public exportToGeoJsonString(): string {
    const col = this.toFeatureCollection();
    return JSON.stringify(col, null, 2);
  }

  /**
   * Nhập (Import) tập tin GeoJSON từ bên ngoài vào thư viện
   */
  public importFromGeoJsonString(jsonStr: string): { success: boolean; count: number; error?: string } {
    try {
      const parsed = JSON.parse(jsonStr);
      let importedCount = 0;

      if (parsed.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
        for (const f of parsed.features) {
          if (f.geometry && f.geometry.type === 'LineString' && Array.isArray(f.geometry.coordinates)) {
            const hyrivId = f.properties?.hyriv_id || Math.floor(950000 + Math.random() * 40000);
            const standardizedFeature: CustomRiverFeature = {
              type: 'Feature',
              properties: {
                hyriv_id: hyrivId,
                name: f.properties?.name || `Sông Nhập Khẩu #${hyrivId}`,
                river_system: f.properties?.river_system || 'Sông Cái Nha Trang',
                basin_name: f.properties?.basin_name || 'Lưu Vực Tỉnh',
                province: f.properties?.province || 'Khánh Hòa',
                strahler: f.properties?.strahler || 3,
                length_km: f.properties?.length_km || 0,
                width_m: f.properties?.width_m || 25,
                depth_m: f.properties?.depth_m || 2.0,
                dis_av_cms: f.properties?.dis_av_cms || 10.0,
                dis_max_cms: f.properties?.dis_max_cms || 80.0,
                slope_deg: f.properties?.slope_deg || 0.1,
                is_custom_edited: true,
                edited_timestamp: new Date().toISOString(),
                ...f.properties
              },
              geometry: {
                type: 'LineString',
                coordinates: f.geometry.coordinates
              }
            };
            this.memoryCache.set(hyrivId, standardizedFeature);
            importedCount++;
          }
        }
        this.syncToStorage();
        return { success: true, count: importedCount };
      } else {
        return { success: false, count: 0, error: 'Định dạng GeoJSON không hợp lệ (cần FeatureCollection LineString)' };
      }
    } catch (err: unknown) {
      return { success: false, count: 0, error: err instanceof Error ? err.message : 'Lỗi phân tích cú pháp JSON' };
    }
  }

  /**
   * Nạp chồng trực tiếp (Hot-Reload) các tuyến sông mới vào bản đồ MapLibre đang chạy
   */
  public async applyToRuntimeMap(map: MapLibreMap): Promise<boolean> {
    if (!map) return false;

    try {
      const customFeatures = this.getSavedRivers();
      if (customFeatures.length === 0) return false;

      // 1. Kiểm tra nguồn dữ liệu sông đang có trên bản đồ
      const riverSource = map.getSource(RIVER_SOURCES.RIVERS) as any;
      if (riverSource && typeof riverSource.setData === 'function') {
        // Tải dữ liệu sông gốc nếu cần merge
        try {
          const res = await fetch('/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson');
          if (res.ok) {
            const baseGeoJson = await res.json();
            const mergedGeoJson = {
              ...baseGeoJson,
              features: [...(baseGeoJson.features || []), ...customFeatures]
            };
            riverSource.setData(mergedGeoJson);
            return true;
          }
        } catch {
          // Fallback nếu không tải được base
          const fallbackGeoJson = this.toFeatureCollection();
          riverSource.setData(fallbackGeoJson);
          return true;
        }
      }
      return false;
    } catch (err) {
      console.warn('[RiverExportManager] Lỗi áp dụng hot-reload lên Map:', err);
      return false;
    }
  }
}

/**
 * src/models/riverEditor/riverExportManager.ts
 * Quản Lý Lưu Trữ, Nạp Chồng & Xuất Bản Tuyến Sông & Tẩy Xóa Hồ Sông (Storage, Export, Eraser & Hot-Reload Manager)
 * Phân hệ: FVM River Editor Studio
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type {
  CustomRiverFeature,
  CustomRiverFeatureCollection,
  DeletedFeatureItem,
  CustomLakeFeature
} from '../../types/riverEditor.types';
import { RIVER_SOURCES, RiverLayersController } from '../../map/controllers/riverLayersController';
import { hydroFloodSpreadEngine } from '../../services/hydroFloodSpreadEngine';

const STORAGE_KEY = 'fvm_custom_rivers_catalog_v1';
const DELETED_STORAGE_KEY = 'fvm_deleted_hydro_features_v1';
const LAKES_STORAGE_KEY = 'fvm_custom_lakes_v1';

export class RiverExportManager {
  private static instance: RiverExportManager | null = null;
  private memoryCache: Map<number, CustomRiverFeature> = new Map();
  private deletedCache: Map<string | number, DeletedFeatureItem> = new Map();
  private lakesCache: Map<number, CustomLakeFeature> = new Map();

  // Cache dữ liệu gốc để không phải fetch lại mạng mỗi lần tẩy xóa
  private cachedBaseRivers: any = null;
  private cachedBaseWaterPoly: any = null;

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
        // 1. Tải danh sách sông đã tạo/chỉnh sửa
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as CustomRiverFeatureCollection;
          if (parsed && Array.isArray(parsed.features)) {
            this.memoryCache.clear();
            for (const f of parsed.features) {
              if (f.properties && f.properties.hyriv_id) {
                this.memoryCache.set(f.properties.hyriv_id, f);
              }
            }
          }
        }

        // 2. Tải danh sách đối tượng sông/hồ đã tẩy xóa
        const deletedRaw = window.localStorage.getItem(DELETED_STORAGE_KEY);
        if (deletedRaw) {
          const parsedDeleted = JSON.parse(deletedRaw) as DeletedFeatureItem[];
          if (Array.isArray(parsedDeleted)) {
            this.deletedCache.clear();
            for (const item of parsedDeleted) {
              this.deletedCache.set(item.id, item);
            }
          }
        }

        // 3. Tải danh sách hồ đã tạo
        const lakesRaw = window.localStorage.getItem(LAKES_STORAGE_KEY);
        if (lakesRaw) {
          const parsedLakes = JSON.parse(lakesRaw) as CustomLakeFeature[];
          if (Array.isArray(parsedLakes)) {
            this.lakesCache.clear();
            for (const l of parsedLakes) {
              if (l.properties && l.properties.lake_id) {
                this.lakesCache.set(l.properties.lake_id, l);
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

        const deletedList = Array.from(this.deletedCache.values());
        window.localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedList));

        const lakesList = Array.from(this.lakesCache.values());
        window.localStorage.setItem(LAKES_STORAGE_KEY, JSON.stringify(lakesList));
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể ghi vào localStorage:', err);
    }
    this.notifyChange();
  }

  /**
   * Phát sự kiện đồng bộ tự động đến tất cả các cửa sổ / components đang lắng nghe
   */
  private notifyChange(): void {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('fvm:river-data-updated', { detail: { timestamp: Date.now() } }));
      window.dispatchEvent(new CustomEvent('fvm:apply-river-to-main', { detail: { timestamp: Date.now() } }));
    }
  }

  /**
   * Lấy danh sách toàn bộ các hồ đã lưu
   */
  public getSavedLakes(): CustomLakeFeature[] {
    return Array.from(this.lakesCache.values());
  }

  /**
   * Lấy một hồ chứa cụ thể theo ID
   */
  public getLakeById(lakeId: number): CustomLakeFeature | undefined {
    return this.lakesCache.get(lakeId);
  }

  /**
   * Lưu hoặc cập nhật một hồ chứa / mặt nước
   */
  public saveLake(lake: CustomLakeFeature): void {
    if (!lake || !lake.properties || !lake.properties.lake_id) return;
    this.lakesCache.set(lake.properties.lake_id, lake);
    this.syncToStorage();
  }

  /**
   * Cập nhật thông tin đè lên một hồ chứa sẵn có
   */
  public updateLake(lake: CustomLakeFeature): void {
    this.saveLake(lake);
  }

  /**
   * Cập nhật nhanh tên hoặc các thuộc tính của hồ chứa
   */
  public updateLakeProperties(lakeId: number, props: Partial<import('../../types/riverEditor.types').LakeFeatureProperties>): boolean {
    const existing = this.lakesCache.get(lakeId);
    if (!existing) return false;
    existing.properties = {
      ...existing.properties,
      ...props,
      edited_timestamp: new Date().toISOString()
    };
    this.saveLake(existing);
    return true;
  }

  /**
   * Xóa một hồ chứa khỏi thư viện đã lưu theo ID
   */
  public deleteLake(lakeId: number): boolean {
    const existed = this.lakesCache.delete(lakeId);
    if (existed) {
      this.syncToStorage();
    }
    return existed;
  }

  /**
   * Lấy danh sách toàn bộ các tuyến sông đã lưu
   */
  public getSavedRivers(): CustomRiverFeature[] {
    return Array.from(this.memoryCache.values());
  }

  /**
   * Lấy một tuyến sông cụ thể theo ID
   */
  public getRiverById(hyrivId: number): CustomRiverFeature | undefined {
    return this.memoryCache.get(hyrivId);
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
   * Cập nhật đè lên một tuyến sông sẵn có trong bộ nhớ
   */
  public updateRiver(feature: CustomRiverFeature): void {
    this.saveRiver(feature);
  }

  /**
   * Xóa một tuyến sông khỏi thư viện đã lưu theo ID
   */
  public deleteRiver(hyrivId: number): boolean {
    const existed = this.memoryCache.delete(hyrivId);
    if (existed) {
      this.syncToStorage();
    }
    return existed;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // PHÂN HỆ TẨY XÓA (ERASER) SÔNG & HỒ TRỰC TIẾP TRÊN BẢN ĐỒ
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Tẩy xóa một đối tượng sông hoặc hồ có sẵn
   */
  public eraseFeature(
    id: string | number,
    name: string,
    type: 'river' | 'lake',
    originalFeature?: any
  ): void {
    this.deletedCache.set(id, {
      id,
      name,
      type,
      deletedAt: new Date().toISOString(),
      originalFeature
    });
    // Nếu đối tượng cũng nằm trong memoryCache của sông tự vẽ, loại bỏ luôn
    if (typeof id === 'number') {
      this.memoryCache.delete(id);
    }
    this.syncToStorage();
  }

  /**
   * Khôi phục một đối tượng sông hoặc hồ đã bị xóa
   */
  public restoreFeature(id: string | number): boolean {
    const existed = this.deletedCache.delete(id);
    if (existed) {
      this.syncToStorage();
    }
    return existed;
  }

  /**
   * Khôi phục toàn bộ các đối tượng sông/hồ đã bị xóa về nguyên trạng
   */
  public restoreAllFeatures(): void {
    this.deletedCache.clear();
    this.syncToStorage();
  }

  /**
   * Lấy danh sách các đối tượng đã bị tẩy xóa
   */
  public getDeletedFeatures(): DeletedFeatureItem[] {
    return Array.from(this.deletedCache.values());
  }

  /**
   * Kiểm tra xem 1 ID đối tượng có đang ở trạng thái bị xóa không
   */
  public isFeatureDeleted(id: string | number): boolean {
    return this.deletedCache.has(id);
  }

  // ───────────────────────────────────────────────────────────────────────────
  // XUẤT BẢN & ĐÓNG GÓI GEOJSON
  // ───────────────────────────────────────────────────────────────────────────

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
        let importSeq = 0;
        for (const f of parsed.features) {
          if (f.geometry && f.geometry.type === 'LineString' && Array.isArray(f.geometry.coordinates)) {
            importSeq += 1;
            const hyrivId = f.properties?.hyriv_id || (950000 + (Date.now() % 30000) + importSeq);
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

  // ───────────────────────────────────────────────────────────────────────────
  // NẠP CHỒNG TỨC THỜI (HOT-RELOAD) VÀO BẢN ĐỒ MAPLIBRE ĐANG CHẠY
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Nạp chồng trực tiếp (Hot-Reload) các tuyến sông mới & lọc bỏ các sông/hồ đã tẩy xóa
   */
  public async applyToRuntimeMap(map: MapLibreMap): Promise<boolean> {
    if (!map) return false;

    // Luôn đảm bảo nạp dữ liệu mới nhất từ bộ nhớ localStorage
    this.loadFromStorage();

    const customFeatures = this.getSavedRivers();
    const savedLakes = this.getSavedLakes();

    // Tối ưu khởi động: Nếu không có sông/hồ tùy biến hoặc đối tượng đã xóa, bỏ qua việc tải lại 1.6MB GeoJSON
    if (customFeatures.length === 0 && savedLakes.length === 0 && this.deletedCache.size === 0) {
      return false;
    }

    let appliedRivers = false;
    let appliedWaterPoly = false;

    try {

      // 1. Cập nhật Mạng Lưới Sông (RIVERS)
      const riverSource = map.getSource(RIVER_SOURCES.RIVERS) as any;
      if (riverSource && typeof riverSource.setData === 'function') {
        if (!this.cachedBaseRivers) {
          try {
            const res = await fetch('/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson');
            if (res.ok) this.cachedBaseRivers = await res.json();
          } catch (err) {
            console.warn('[RiverExportManager] Không thể tải base rivers:', err);
          }
        }

        const baseFeatures = this.cachedBaseRivers?.features || [];
        // Lọc bỏ những sông đã bị tẩy xóa (kiểm tra theo hyriv_id, id hoặc name)
        const filteredBaseRivers = baseFeatures.filter((f: any) => {
          const hyId = f.properties?.hyriv_id;
          const strId = f.properties?.id;
          const name = f.properties?.name;
          if (hyId && this.deletedCache.has(hyId)) return false;
          if (strId && this.deletedCache.has(strId)) return false;
          if (name && this.deletedCache.has(name)) return false;
          if (f.properties?.strahler === 5 || f.properties?.name?.includes('nắn vệ tinh')) return false;
          return true;
        });

        const mergedRiversGeoJson = {
          type: 'FeatureCollection',
          name: 'khanhhoa_ninhthuan_rivers_merged',
          features: [...filteredBaseRivers, ...customFeatures]
        };
        riverSource.setData(mergedRiversGeoJson);
        appliedRivers = true;
      }

      // 2. Cập nhật Mặt Nước & Hồ Chứa (WATER_POLY)
      const waterSource = map.getSource(RIVER_SOURCES.WATER_POLY) as any;
      if (waterSource && typeof waterSource.setData === 'function') {
        if (!this.cachedBaseWaterPoly) {
          try {
            const res = await fetch('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson');
            if (res.ok) this.cachedBaseWaterPoly = await res.json();
          } catch (err) {
            console.warn('[RiverExportManager] Không thể tải base water poly:', err);
          }
        }

        const baseWaterFeatures = this.cachedBaseWaterPoly?.features || [];
        // Lọc bỏ những hồ chứa/mặt nước đã bị tẩy xóa
        const filteredWaterPoly = baseWaterFeatures.filter((f: any) => {
          const strId = f.properties?.id;
          const name = f.properties?.name;
          const code = f.properties?.reservoir_code;
          if (strId && this.deletedCache.has(strId)) return false;
          if (name && this.deletedCache.has(name)) return false;
          if (code && this.deletedCache.has(code)) return false;
          return true;
        });

        // Chuẩn hóa thuộc tính hồ tùy biến để các lớp fill, line và label hiển thị chuẩn xác
        const customLakes = this.getSavedLakes().map((l) => ({
          ...l,
          properties: {
            ...l.properties,
            id: `custom_lake_${l.properties.lake_id}`,
            name: l.properties.name || `Hồ #${l.properties.lake_id}`,
            water_body_type: l.properties.lake_type === 'reservoir' ? 'Hồ Chứa Thủy Lợi' : 'Hồ Tự Nhiên',
            volume_mcm: l.properties.capacity_million_m3 || ((l.properties.area_km2 || 1.2) * (l.properties.avg_depth_m || 5.0)),
            area_km2: l.properties.area_km2 || 1.2,
            depth_m: l.properties.avg_depth_m || 5.0,
          }
        }));

        const updatedWaterGeoJson = {
          type: 'FeatureCollection',
          name: 'khanhhoa_ninhthuan_water_poly_filtered',
          features: [...filteredWaterPoly, ...customLakes]
        };
        waterSource.setData(updatedWaterGeoJson);
        appliedWaterPoly = true;
      }

      // 3. Đồng bộ nguồn sông/hồ tùy biến vào động cơ mặt nước WebGL 3D
      if (hydroFloodSpreadEngine.isLoaded() && (customFeatures.length > 0 || this.getSavedLakes().length > 0)) {
        hydroFloodSpreadEngine.applyCustomHydroFeatures(customFeatures, this.getSavedLakes());
        RiverLayersController.refreshWaterSurfaceGeometry(map);
      }

      if (typeof map.triggerRepaint === 'function') {
        map.triggerRepaint();
      }

      return appliedRivers || appliedWaterPoly;
    } catch (err) {
      console.warn('[RiverExportManager] Lỗi áp dụng hot-reload lên Map:', err);
      return false;
    }
  }
}

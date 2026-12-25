/**
 * src/models/riverEditor/riverExportManager.ts
 * Quản Lý Lưu Trữ, Nạp Chồng & Xuất Bản Tuyến Sông & Tẩy Xóa Hồ Sông (Storage, Export, Eraser & Hot-Reload Manager)
 * Phân hệ: FVM River Editor Studio
 *
 * Lưu trữ 2 tầng an toàn:
 * 1. Tầng trình duyệt: localStorage (tách riêng từng key, lọc gọn dữ liệu tránh tràn hạn mức 5MB).
 * 2. Tầng dự án: /api/river-studio/catalog <-> public/data/hydro/river_studio_custom_catalog.json
 *    giúp dữ liệu sông/hồ đã chỉnh sửa không bao giờ mất khi đổi cổng, đổi trình duyệt hay build lại.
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
const PROJECT_CATALOG_API_URL = '/api/river-studio/catalog';
const PROJECT_CATALOG_STATIC_URL = '/data/hydro/river_studio_custom_catalog.json';

interface ProjectHydroCatalogPayload {
  version?: number;
  updatedAt?: string | null;
  rivers?: CustomRiverFeature[];
  lakes?: CustomLakeFeature[];
  deleted?: DeletedFeatureItem[];
  purgedIds?: string[];
}

function sanitizeDeletedItem(item: DeletedFeatureItem): DeletedFeatureItem {
  return {
    id: item.id,
    name: item.name,
    type: item.type,
    deletedAt: item.deletedAt || new Date().toISOString(),
  };
}

export class RiverExportManager {
  private static instance: RiverExportManager | null = null;
  private memoryCache: Map<number, CustomRiverFeature> = new Map();
  private deletedCache: Map<string | number, DeletedFeatureItem> = new Map();
  private lakesCache: Map<number, CustomLakeFeature> = new Map();
  private purgedIds: Set<string> = new Set();
  private pendingClearedRivers: any[] = [];
  private pendingClearedLakes: any[] = [];

  // Cache dữ liệu gốc để không phải fetch lại mạng mỗi lần tẩy xóa
  private cachedBaseRivers: any = null;
  private cachedBaseWaterPoly: any = null;
  private hasAppliedToRuntime = false;
  private mutationVersion = 1;
  private appliedVersionByMap = new WeakMap<MapLibreMap, number>();
  private inFlightApplyByMap = new WeakMap<MapLibreMap, Promise<boolean>>();
  private engineSyncedVersion = 0;
  private pendingDeletedBaseRiversForEngine: any[] = [];
  private pendingDeletedBaseLakesForEngine: any[] = [];

  // Trạng thái đồng bộ catalog tầng dự án
  private projectCatalogLoaded = false;
  private projectCatalogLoadPromise: Promise<boolean> | null = null;
  private projectSyncTimer: ReturnType<typeof setTimeout> | null = null;
  private lastPersistMode: 'idle' | 'project_api' | 'local_only' = 'idle';

  public getLastPersistMode(): 'idle' | 'project_api' | 'local_only' {
    return this.lastPersistMode;
  }

  private static simplifyDenseCoords(
    pts: Array<[number, number, number?]>,
    eps: number = 1e-5
  ): Array<[number, number, number?]> {
    if (!Array.isArray(pts) || pts.length <= 2500) return pts;
    const dedup: Array<[number, number, number?]> = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const prev = dedup[dedup.length - 1];
      if (pts[i][0] !== prev[0] || pts[i][1] !== prev[1]) {
        dedup.push(pts[i]);
      }
    }
    if (dedup.length <= 2500) return dedup;
    const stack: Array<[number, number]> = [[0, dedup.length - 1]];
    const keep = new Uint8Array(dedup.length);
    keep[0] = 1;
    keep[dedup.length - 1] = 1;
    while (stack.length > 0) {
      const [s, e] = stack.pop()!;
      let maxD = 0;
      let idx = s;
      const ax = dedup[s][0];
      const ay = dedup[s][1];
      const bx = dedup[e][0];
      const by = dedup[e][1];
      const dx = bx - ax;
      const dy = by - ay;
      const len2 = dx * dx + dy * dy;
      for (let i = s + 1; i < e; i++) {
        let dist: number;
        if (len2 === 0) {
          dist = Math.hypot(dedup[i][0] - ax, dedup[i][1] - ay);
        } else {
          const t = Math.max(0, Math.min(1, ((dedup[i][0] - ax) * dx + (dedup[i][1] - ay) * dy) / len2));
          dist = Math.hypot(dedup[i][0] - (ax + t * dx), dedup[i][1] - (ay + t * dy));
        }
        if (dist > maxD) {
          maxD = dist;
          idx = i;
        }
      }
      if (maxD > eps) {
        keep[idx] = 1;
        if (idx - s > 1) stack.push([s, idx]);
        if (e - idx > 1) stack.push([idx, e]);
      }
    }
    const out: Array<[number, number, number?]> = [];
    for (let i = 0; i < dedup.length; i++) {
      if (keep[i]) out.push(dedup[i]);
    }
    return out;
  }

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
    if (typeof window === 'undefined' || !window.localStorage) return;

    // 1. Tải danh sách sông đã tạo/chỉnh sửa
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CustomRiverFeatureCollection;
        if (parsed && Array.isArray(parsed.features)) {
          this.memoryCache.clear();
          for (const f of parsed.features) {
            if (f.properties && f.properties.hyriv_id) {
              if (Array.isArray(f.geometry?.coordinates) && f.geometry.coordinates.length > 2500) {
                f.geometry.coordinates = RiverExportManager.simplifyDenseCoords(f.geometry.coordinates) as any;
              }
              this.memoryCache.set(Number(f.properties.hyriv_id), f);
            }
          }
        }
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể nạp danh sách sông từ localStorage:', err);
    }

    // 2. Tải danh sách đối tượng sông/hồ đã tẩy xóa (loại bỏ originalFeature nặng nếu có từ bản cũ)
    try {
      const deletedRaw = window.localStorage.getItem(DELETED_STORAGE_KEY);
      if (deletedRaw) {
        const parsedDeleted = JSON.parse(deletedRaw) as DeletedFeatureItem[];
        if (Array.isArray(parsedDeleted)) {
          this.deletedCache.clear();
          let hadBloatedOriginal = false;
          for (const item of parsedDeleted) {
            if (item && item.id !== undefined && item.id !== null) {
              if (item.originalFeature !== undefined) hadBloatedOriginal = true;
              this.deletedCache.set(item.id, sanitizeDeletedItem(item));
            }
          }
          if (hadBloatedOriginal) {
            window.localStorage.setItem(
              DELETED_STORAGE_KEY,
              JSON.stringify(Array.from(this.deletedCache.values()))
            );
          }
        }
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể nạp danh sách tẩy xóa từ localStorage:', err);
    }

    // 3. Tải danh sách hồ đã tạo
    try {
      const lakesRaw = window.localStorage.getItem(LAKES_STORAGE_KEY);
      if (lakesRaw) {
        const parsedLakes = JSON.parse(lakesRaw) as CustomLakeFeature[];
        if (Array.isArray(parsedLakes)) {
          this.lakesCache.clear();
          for (const l of parsedLakes) {
            if (l.properties && l.properties.lake_id) {
              this.lakesCache.set(Number(l.properties.lake_id), l);
            }
          }
        }
      }
    } catch (err) {
      console.warn('[RiverExportManager] Không thể nạp danh sách hồ từ localStorage:', err);
    }
  }

  private writeCachesToLocalStorage(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;

    // Ghi tách biệt từng key để lỗi ở 1 key không bao giờ làm mất 2 key còn lại
    try {
      const col = this.toFeatureCollection();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(col));
    } catch (err) {
      console.warn('[RiverExportManager] Không thể ghi danh sách sông vào localStorage:', err);
    }

    try {
      const deletedList = Array.from(this.deletedCache.values()).map(sanitizeDeletedItem);
      window.localStorage.setItem(DELETED_STORAGE_KEY, JSON.stringify(deletedList));
    } catch (err) {
      console.warn('[RiverExportManager] Không thể ghi danh sách tẩy xóa vào localStorage:', err);
    }

    try {
      const lakesList = Array.from(this.lakesCache.values());
      window.localStorage.setItem(LAKES_STORAGE_KEY, JSON.stringify(lakesList));
    } catch (err) {
      console.warn('[RiverExportManager] Không thể ghi danh sách hồ vào localStorage:', err);
    }
  }

  /**
   * Nạp dữ liệu sông/hồ tùy biến từ file dự án (public/data/hydro/river_studio_custom_catalog.json)
   * và hợp nhất với localStorage để không bao giờ bị mất khi đổi cổng hoặc trình duyệt.
   */
  public async ensureProjectCatalogLoaded(forceReload = false): Promise<boolean> {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return false;
    }
    if (this.projectCatalogLoaded && !forceReload) {
      return false;
    }
    if (this.projectCatalogLoadPromise && !forceReload) {
      return this.projectCatalogLoadPromise;
    }

    this.projectCatalogLoadPromise = (async () => {
      try {
        let payload: ProjectHydroCatalogPayload | null = null;
        for (const url of [PROJECT_CATALOG_API_URL, PROJECT_CATALOG_STATIC_URL]) {
          try {
            const res = await fetch(url, { cache: 'no-store' });
            if (res.ok) {
              const contentType = res.headers.get('content-type') || '';
              if (contentType.includes('json') || url.endsWith('.json')) {
                payload = (await res.json()) as ProjectHydroCatalogPayload;
                break;
              }
            }
          } catch {
            // Thử URL kế tiếp
          }
        }

        this.projectCatalogLoaded = true;
        if (!payload || typeof payload !== 'object') {
          return false;
        }

        const projectRivers = Array.isArray(payload.rivers) ? payload.rivers : [];
        const projectLakes = Array.isArray(payload.lakes) ? payload.lakes : [];
        const projectDeleted = Array.isArray(payload.deleted) ? payload.deleted : [];
        const projectPurgedIds = Array.isArray(payload.purgedIds) ? payload.purgedIds : [];

        let mergedAny = false;

        // Dọn dẹp triệt để các đối tượng đã bị xóa vĩnh viễn khỏi dữ liệu gốc (không cho hiện lại từ localStorage cũ)
        if (projectPurgedIds.length > 0) {
          for (const rawPid of projectPurgedIds) {
            if (rawPid === undefined || rawPid === null) continue;
            const pid = String(rawPid);
            this.purgedIds.add(pid);

            // Gỡ khỏi deletedCache cũ nếu đã được dọn sạch khỏi file nền
            if (this.deletedCache.delete(pid)) mergedAny = true;
            const numPid = Number(pid);
            if (!Number.isNaN(numPid) && this.deletedCache.delete(numPid)) mergedAny = true;

            // Gỡ khỏi custom rivers / lakes nếu trùng ID đã bị xóa vĩnh viễn
            if (!Number.isNaN(numPid)) {
              if (this.memoryCache.delete(numPid)) mergedAny = true;
              if (this.lakesCache.delete(numPid)) mergedAny = true;
            }
            if (pid.startsWith('custom_lake_')) {
              const lid = Number(pid.replace('custom_lake_', ''));
              if (!Number.isNaN(lid) && this.lakesCache.delete(lid)) mergedAny = true;
            }
          }
        }

        const localWasEmpty =
          this.memoryCache.size === 0 &&
          this.lakesCache.size === 0 &&
          this.deletedCache.size === 0;
        const projectIsEmpty =
          projectRivers.length === 0 &&
          projectLakes.length === 0 &&
          projectDeleted.length === 0 &&
          projectPurgedIds.length === 0;

        // Nếu trình duyệt đang có dữ liệu cũ nhưng file dự án đang trống -> tự động sao lưu vào dự án
        if (!localWasEmpty && projectIsEmpty) {
          this.scheduleProjectCatalogSync();
          return false;
        }

        for (const del of projectDeleted) {
          if (del && del.id !== undefined && del.id !== null && !this.deletedCache.has(del.id)) {
            this.deletedCache.set(del.id, sanitizeDeletedItem(del));
            mergedAny = true;
          }
        }
        for (const river of projectRivers) {
          const id = Number(river?.properties?.hyriv_id);
          const isDel =
            this.deletedCache.has(id) ||
            this.deletedCache.has(String(id)) ||
            this.purgedIds.has(String(id)) ||
            (river?.properties?.name ? this.deletedCache.has(river.properties.name) : false);
          if (id && !isDel && !this.memoryCache.has(id)) {
            if (Array.isArray(river.geometry?.coordinates) && river.geometry.coordinates.length > 2500) {
              river.geometry.coordinates = RiverExportManager.simplifyDenseCoords(river.geometry.coordinates) as any;
            }
            this.memoryCache.set(id, river);
            mergedAny = true;
          }
        }
        for (const lake of projectLakes) {
          const id = Number(lake?.properties?.lake_id);
          const isDel =
            this.deletedCache.has(id) ||
            this.deletedCache.has(String(id)) ||
            this.deletedCache.has(`custom_lake_${id}`) ||
            this.purgedIds.has(String(id)) ||
            this.purgedIds.has(`custom_lake_${id}`);
          if (id && !isDel && !this.lakesCache.has(id)) {
            this.lakesCache.set(id, lake);
            mergedAny = true;
          }
        }

        if (mergedAny) {
          this.mutationVersion++;
          this.writeCachesToLocalStorage();
        }
        return mergedAny;
      } catch (err) {
        console.warn('[RiverExportManager] Không thể nạp catalog tầng dự án:', err);
        this.projectCatalogLoaded = true;
        return false;
      } finally {
        this.projectCatalogLoadPromise = null;
      }
    })();

    return this.projectCatalogLoadPromise;
  }

  /**
   * Đồng bộ ngầm danh mục sông/hồ tùy biến xuống tệp dự án (chỉ hoạt động khi chạy Vite dev server)
   */
  private scheduleProjectCatalogSync(): void {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;

    if (this.projectSyncTimer !== null) {
      clearTimeout(this.projectSyncTimer);
    }

    this.projectSyncTimer = setTimeout(() => {
      this.projectSyncTimer = null;
      void this.persistToProjectFileNow();
    }, 150);
  }

  public async persistToProjectFileNow(): Promise<boolean> {
    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      this.lastPersistMode = 'local_only';
      return false;
    }
    try {
      const payload: ProjectHydroCatalogPayload = {
        version: 2,
        updatedAt: new Date().toISOString(),
        rivers: Array.from(this.memoryCache.values()),
        lakes: Array.from(this.lakesCache.values()),
        deleted: Array.from(this.deletedCache.values()).map(sanitizeDeletedItem),
        purgedIds: Array.from(this.purgedIds),
      };
      const res = await fetch(PROJECT_CATALOG_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) {
        this.lastPersistMode = 'local_only';
        return false;
      }
      const data = (await res.json()) as { ok?: boolean };
      const ok = Boolean(data && data.ok);
      this.lastPersistMode = ok ? 'project_api' : 'local_only';
      return ok;
    } catch {
      // Môi trường build tĩnh (Vercel/CDN) không có dev middleware -> lưu cục bộ localStorage an toàn
      this.lastPersistMode = 'local_only';
      return false;
    }
  }

  private syncToStorage(): void {
    this.mutationVersion++;
    this.writeCachesToLocalStorage();
    this.scheduleProjectCatalogSync();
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
    const existing = this.lakesCache.get(lakeId);
    const existed = this.lakesCache.delete(lakeId);
    if (existed) {
      if (existing) this.pendingClearedLakes.push(existing);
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
    const existing = this.memoryCache.get(hyrivId);
    const existed = this.memoryCache.delete(hyrivId);
    if (existed) {
      if (existing) this.pendingClearedRivers.push(existing);
      this.syncToStorage();
    }
    return existed;
  }

  // ───────────────────────────────────────────────────────────────────────────
  // PHÂN HỆ TẨY XÓA (ERASER) SÔNG & HỒ TRỰC TIẾP TRÊN BẢN ĐỒ
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Tẩy xóa một đối tượng sông hoặc hồ có sẵn
   * Lưu ý: Không lưu nguyên object MapLibre GeoJSONFeature vào localStorage để tránh tràn quota 5MB
   */
  public eraseFeature(
    id: string | number,
    name: string,
    type: 'river' | 'lake',
    _originalFeature?: any
  ): void {
    this.deletedCache.set(id, sanitizeDeletedItem({
      id,
      name,
      type,
      deletedAt: new Date().toISOString(),
    }));
    // Nếu đối tượng cũng nằm trong memoryCache của sông tự vẽ, loại bỏ luôn
    const numericRiverId = typeof id === 'number' ? id : Number(id);
    if (type === 'river' && !Number.isNaN(numericRiverId)) {
      const existingRiv = this.memoryCache.get(numericRiverId);
      if (existingRiv) this.pendingClearedRivers.push(existingRiv);
      this.memoryCache.delete(numericRiverId);
    }
    if (type === 'lake') {
      const numericLakeId = typeof id === 'number'
        ? id
        : typeof id === 'string' && id.startsWith('custom_lake_')
        ? Number(id.replace('custom_lake_', ''))
        : Number(id);
      if (!Number.isNaN(numericLakeId)) {
        const existingLake = this.lakesCache.get(numericLakeId);
        if (existingLake) this.pendingClearedLakes.push(existingLake);
        this.lakesCache.delete(numericLakeId);
      }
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
  // XUẤT BẢN & ĐÓNG GÓI GEOJSON (ĐẦY ĐỦ SÔNG + HỒ + DANH SÁCH TẨY XÓA)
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
   * Xuất chuỗi định dạng JSON đầy đủ (gồm tuyến sông, hồ chứa và đối tượng đã tẩy xóa)
   */
  public exportToGeoJsonString(): string {
    const baseCol = this.toFeatureCollection();
    const bundle = {
      ...baseCol,
      features: [
        ...baseCol.features,
        ...Array.from(this.lakesCache.values()),
      ],
      deletedFeatures: Array.from(this.deletedCache.values()).map(sanitizeDeletedItem),
    };
    return JSON.stringify(bundle, null, 2);
  }

  /**
   * Nhập (Import) tập tin GeoJSON hoặc catalog phục hồi (hỗ trợ cả sông LineString, hồ Polygon & danh sách tẩy xóa)
   */
  public importFromGeoJsonString(jsonStr: string): { success: boolean; count: number; error?: string } {
    try {
      const parsed = JSON.parse(jsonStr);
      let importedCount = 0;
      let importSeq = 0;

      const importRiverFeature = (f: any) => {
        if (!f?.geometry || f.geometry.type !== 'LineString' || !Array.isArray(f.geometry.coordinates)) {
          return;
        }
        importSeq += 1;
        const hyrivId = Number(f.properties?.hyriv_id) || (950000 + (Date.now() % 30000) + importSeq);
        const standardizedFeature: CustomRiverFeature = {
          type: 'Feature',
          properties: {
            ...f.properties,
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
          },
          geometry: {
            type: 'LineString',
            coordinates: f.geometry.coordinates
          }
        };
        this.memoryCache.set(hyrivId, standardizedFeature);
        importedCount++;
      };

      const importLakeFeature = (f: any) => {
        if (!f?.geometry || f.geometry.type !== 'Polygon' || !Array.isArray(f.geometry.coordinates)) {
          return;
        }
        importSeq += 1;
        const lakeId = Number(f.properties?.lake_id) || (850000 + (Date.now() % 30000) + importSeq);
        const standardizedLake: CustomLakeFeature = {
          type: 'Feature',
          properties: {
            ...f.properties,
            lake_id: lakeId,
            name: f.properties?.name || `Hồ Nhập Khẩu #${lakeId}`,
            lake_type: f.properties?.lake_type || 'reservoir',
            basin_name: f.properties?.basin_name || 'Lưu Vực Tỉnh',
            province: f.properties?.province || 'Khánh Hòa',
            area_km2: Number(f.properties?.area_km2) || 1.2,
            perimeter_km: Number(f.properties?.perimeter_km) || 0,
            avg_depth_m: Number(f.properties?.avg_depth_m ?? f.properties?.depth_m) || 5.0,
            capacity_million_m3: Number(f.properties?.capacity_million_m3 ?? f.properties?.volume_mcm) || 0,
            is_custom_edited: true,
            edited_timestamp: new Date().toISOString(),
          },
          geometry: {
            type: 'Polygon',
            coordinates: f.geometry.coordinates
          }
        };
        this.lakesCache.set(lakeId, standardizedLake);
        importedCount++;
      };

      const importDeletedList = (list: any) => {
        if (!Array.isArray(list)) return;
        for (const item of list) {
          if (item && item.id !== undefined && item.id !== null) {
            this.deletedCache.set(item.id, sanitizeDeletedItem({
              id: item.id,
              name: item.name || `Đối tượng #${item.id}`,
              type: item.type === 'lake' ? 'lake' : 'river',
              deletedAt: item.deletedAt || new Date().toISOString(),
            }));
          }
        }
      };

      if (parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
        for (const f of parsed.features) {
          if (f?.geometry?.type === 'LineString') {
            importRiverFeature(f);
          } else if (f?.geometry?.type === 'Polygon') {
            importLakeFeature(f);
          }
        }
        importDeletedList(parsed.deletedFeatures || parsed.deleted);
        this.syncToStorage();
        return { success: true, count: importedCount };
      }

      // Hỗ trợ định dạng catalog dự án / bản sao lưu localStorage ({ rivers, lakes, deleted })
      if (parsed && typeof parsed === 'object' && (Array.isArray(parsed.rivers) || Array.isArray(parsed.lakes) || Array.isArray(parsed.deleted))) {
        const rawRivers = Array.isArray(parsed.rivers)
          ? parsed.rivers
          : Array.isArray(parsed.rivers?.features)
          ? parsed.rivers.features
          : [];
        for (const f of rawRivers) importRiverFeature(f);
        if (Array.isArray(parsed.lakes)) {
          for (const l of parsed.lakes) importLakeFeature(l);
        }
        importDeletedList(parsed.deleted || parsed.deletedFeatures);
        this.syncToStorage();
        return { success: true, count: importedCount };
      }

      return { success: false, count: 0, error: 'Định dạng GeoJSON không hợp lệ (cần FeatureCollection LineString/Polygon hoặc Catalog River Studio)' };
    } catch (err: unknown) {
      return { success: false, count: 0, error: err instanceof Error ? err.message : 'Lỗi phân tích cú pháp JSON' };
    }
  }

  // ───────────────────────────────────────────────────────────────────────────
  // NẠP CHỒNG TỨC THỜI (HOT-RELOAD) VÀO BẢN ĐỒ MAPLIBRE ĐANG CHẠY
  // ───────────────────────────────────────────────────────────────────────────

  /**
   * Nạp chồng trực tiếp (Hot-Reload) các tuyến sông mới & lọc bỏ các sông/hồ đã tẩy xóa
   * trên toàn bộ các lớp bản đồ (Vector 2D + Mặt Nước 3D WebGL).
   */
  private isRiverDeleted(props: any): boolean {
    const hyId = props?.hyriv_id;
    const strId = props?.id;
    const name = props?.name;
    if (
      hyId !== undefined &&
      (this.deletedCache.has(hyId) ||
        this.deletedCache.has(String(hyId)) ||
        this.purgedIds.has(String(hyId)))
    ) {
      return true;
    }
    if (
      strId !== undefined &&
      (this.deletedCache.has(strId) ||
        this.deletedCache.has(String(strId)) ||
        this.purgedIds.has(String(strId)))
    ) {
      return true;
    }
    if (name && this.deletedCache.has(name)) return true;
    return false;
  }

  private isLakeDeleted(props: any): boolean {
    const strId = props?.id;
    const lakeId = props?.lake_id;
    const code = props?.reservoir_code;
    const name = props?.name;
    if (
      strId !== undefined &&
      (this.deletedCache.has(strId) ||
        this.deletedCache.has(String(strId)) ||
        this.purgedIds.has(String(strId)))
    ) {
      return true;
    }
    if (
      lakeId !== undefined &&
      (this.deletedCache.has(lakeId) ||
        this.deletedCache.has(String(lakeId)) ||
        this.deletedCache.has(`custom_lake_${lakeId}`) ||
        this.purgedIds.has(String(lakeId)) ||
        this.purgedIds.has(`custom_lake_${lakeId}`))
    ) {
      return true;
    }
    if (code && (this.deletedCache.has(code) || this.deletedCache.has(String(code)))) return true;
    if (name && this.deletedCache.has(name)) return true;
    return false;
  }

  /**
   * Tra cứu hình học đầy đủ (không bị cắt lát tile) của một tuyến sông nền
   */
  public async getBaseRiverFeature(
    hyrivId?: number | string,
    strId?: string,
    name?: string
  ): Promise<any | null> {
    if (!this.cachedBaseRivers && typeof fetch === 'function') {
      try {
        const res = await fetch('/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson');
        if (res.ok) this.cachedBaseRivers = await res.json();
      } catch {
        // Bỏ qua
      }
    }
    const features: any[] = this.cachedBaseRivers?.features || [];
    if (features.length === 0) return null;
    return (
      features.find((f) => {
        const p = f?.properties || {};
        if (hyrivId !== undefined && hyrivId !== null && String(p.hyriv_id) === String(hyrivId)) return true;
        if (strId && String(p.id) === String(strId)) return true;
        if (name && p.name === name) return true;
        return false;
      }) || null
    );
  }

  /**
   * Tra cứu hình học đầy đủ (không bị cắt lát tile) của một hồ/đầm nền
   */
  public async getBaseLakeFeature(
    id?: string | number,
    name?: string
  ): Promise<any | null> {
    if (!this.cachedBaseWaterPoly && typeof fetch === 'function') {
      try {
        const res = await fetch('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson');
        if (res.ok) this.cachedBaseWaterPoly = await res.json();
      } catch {
        // Bỏ qua
      }
    }
    const features: any[] = this.cachedBaseWaterPoly?.features || [];
    if (features.length === 0) return null;
    return (
      features.find((f) => {
        const p = f?.properties || {};
        if (id !== undefined && id !== null && String(p.id) === String(id)) return true;
        if (name && p.name === name) return true;
        return false;
      }) || null
    );
  }

  /**
   * Hợp nhất 1 lượt (1-pass) danh sách sông nền + lọc bỏ sông đã tẩy/purge + ghép sông tự vẽ.
   * Dùng ngay lúc khởi tạo bản đồ để không phải tải đúp riveratlas 1.58MB hay gọi setData 2 lần.
   */
  public applyOverlayToRiverFeatures(baseFeatures: any[]): {
    features: any[];
    deletedBaseRivers: any[];
  } {
    const deletedBaseRivers: any[] = [];
    const customFeatures = this.getSavedRivers().filter((r) => !this.isRiverDeleted(r.properties));
    const customIdSet = new Set<string>(
      customFeatures
        .map((r) => r.properties?.hyriv_id)
        .filter((id) => id !== undefined && id !== null)
        .map((id) => String(id))
    );

    const filteredBase = (baseFeatures || []).filter((f: any) => {
      if (this.isRiverDeleted(f?.properties)) {
        deletedBaseRivers.push(f);
        return false;
      }
      if (f?.properties?.strahler === 5 || f?.properties?.name?.includes('nắn vệ tinh')) {
        return false;
      }
      // Nếu tuyến này đã có bản tùy biến cùng hyriv_id thì ưu tiên bản tùy biến
      const hid = f?.properties?.hyriv_id;
      if (hid !== undefined && hid !== null && customIdSet.has(String(hid))) {
        return false;
      }
      return true;
    });

    if (deletedBaseRivers.length > 0) {
      this.pendingDeletedBaseRiversForEngine.push(...deletedBaseRivers);
    }

    return {
      features: [...filteredBase, ...customFeatures],
      deletedBaseRivers,
    };
  }

  /**
   * Hợp nhất 1 lượt (1-pass) danh sách hồ/mặt nước nền + lọc bỏ hồ đã tẩy/purge + ghép hồ tự vẽ.
   */
  public applyOverlayToWaterFeatures(baseWaterFeatures: any[]): {
    features: any[];
    deletedBaseLakes: any[];
  } {
    const deletedBaseLakes: any[] = [];
    const savedLakes = this.getSavedLakes().filter((l) => !this.isLakeDeleted(l.properties));

    const filteredWaterPoly = (baseWaterFeatures || []).filter((f: any) => {
      if (this.isLakeDeleted(f?.properties)) {
        deletedBaseLakes.push(f);
        return false;
      }
      return true;
    });

    const customLakes = savedLakes.map((l) => ({
      ...l,
      properties: {
        ...l.properties,
        id: `custom_lake_${l.properties.lake_id}`,
        name: l.properties.name || `Hồ #${l.properties.lake_id}`,
        water_body_type: l.properties.lake_type === 'reservoir' ? 'Hồ Chứa Thủy Lợi' : 'Hồ Tự Nhiên',
        volume_mcm:
          l.properties.capacity_million_m3 ||
          (l.properties.area_km2 || 1.2) * (l.properties.avg_depth_m || 5.0),
        area_km2: l.properties.area_km2 || 1.2,
        depth_m: l.properties.avg_depth_m || 5.0,
        is_custom_edited: true,
      },
    }));

    if (deletedBaseLakes.length > 0) {
      this.pendingDeletedBaseLakesForEngine.push(...deletedBaseLakes);
    }

    return {
      features: [...filteredWaterPoly, ...customLakes],
      deletedBaseLakes,
    };
  }

  /**
   * Đồng bộ sông/hồ tùy biến & đã xóa vào hydroFloodSpreadEngine (chạy 1 lần trước khi build WebGL mesh)
   */
  public syncCustomHydroToEngine(force = false): boolean {
    if (!hydroFloodSpreadEngine.isLoaded()) return false;
    const hasPendingDeleted =
      this.pendingClearedRivers.length > 0 ||
      this.pendingClearedLakes.length > 0 ||
      this.pendingDeletedBaseRiversForEngine.length > 0 ||
      this.pendingDeletedBaseLakesForEngine.length > 0;

    if (!force && this.engineSyncedVersion === this.mutationVersion && !hasPendingDeleted) {
      return false;
    }

    const customFeatures = this.getSavedRivers().filter((r) => !this.isRiverDeleted(r.properties));
    const savedLakes = this.getSavedLakes().filter((l) => !this.isLakeDeleted(l.properties));
    const deletedRivers = [...this.pendingClearedRivers, ...this.pendingDeletedBaseRiversForEngine];
    const deletedLakes = [...this.pendingClearedLakes, ...this.pendingDeletedBaseLakesForEngine];

    let changed = false;
    if (deletedRivers.length > 0 || deletedLakes.length > 0) {
      if (hydroFloodSpreadEngine.clearDeletedHydroFeatures(deletedRivers, deletedLakes)) {
        changed = true;
      }
    }
    if (customFeatures.length > 0 || savedLakes.length > 0) {
      hydroFloodSpreadEngine.applyCustomHydroFeatures(customFeatures, savedLakes);
      changed = true;
    }

    this.pendingClearedRivers = [];
    this.pendingClearedLakes = [];
    this.pendingDeletedBaseRiversForEngine = [];
    this.pendingDeletedBaseLakesForEngine = [];
    this.engineSyncedVersion = this.mutationVersion;
    return changed;
  }

  /**
   * Đánh dấu map này đã được áp overlay phiên bản hiện tại (tránh applyToRuntimeMap chạy thừa lần 2)
   */
  public markAppliedForMap(map: MapLibreMap): void {
    this.hasAppliedToRuntime =
      this.memoryCache.size > 0 || this.lakesCache.size > 0 || this.deletedCache.size > 0;
    this.appliedVersionByMap.set(map, this.mutationVersion);
  }

  public async applyToRuntimeMap(
    map: MapLibreMap,
    options: { force?: boolean } = {}
  ): Promise<boolean> {
    if (!map) return false;
    const force = Boolean(options.force);

    // Chờ lượt áp dụng đang chạy trên cùng map (nếu có) để tránh xung đột setData đồng thời
    const prevInFlight = this.inFlightApplyByMap.get(map);
    if (prevInFlight) {
      await prevInFlight.catch(() => false);
    }

    const runPromise = this.applyToRuntimeMapInternal(map, force).finally(() => {
      if (this.inFlightApplyByMap.get(map) === runPromise) {
        this.inFlightApplyByMap.delete(map);
      }
    });
    this.inFlightApplyByMap.set(map, runPromise);
    return runPromise;
  }

  private async applyToRuntimeMapInternal(map: MapLibreMap, force: boolean): Promise<boolean> {
    if (!map) return false;

    // Tránh đọc lại localStorage & cập nhật lại MapLibre nếu dữ liệu không đổi trên cùng instance map (trừ khi force=true)
    await this.ensureProjectCatalogLoaded();
    if (!force && this.appliedVersionByMap.get(map) === this.mutationVersion) {
      return false;
    }

    const customFeatures = this.getSavedRivers().filter((r) => !this.isRiverDeleted(r.properties));
    const savedLakes = this.getSavedLakes().filter((l) => !this.isLakeDeleted(l.properties));

    // Chỉ bỏ qua khi khởi động lần đầu hoàn toàn trống và không force
    if (
      !force &&
      customFeatures.length === 0 &&
      savedLakes.length === 0 &&
      this.deletedCache.size === 0 &&
      this.pendingClearedRivers.length === 0 &&
      this.pendingClearedLakes.length === 0 &&
      !this.hasAppliedToRuntime
    ) {
      return false;
    }

    let appliedRivers = false;
    let appliedWaterPoly = false;
    const deletedBaseRivers: any[] = [...this.pendingClearedRivers];
    const deletedBaseLakes: any[] = [...this.pendingClearedLakes];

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
          if (this.isRiverDeleted(f.properties)) {
            deletedBaseRivers.push(f);
            return false;
          }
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
        if (!this.cachedBaseWaterPoly && typeof window !== 'undefined' && typeof fetch === 'function') {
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
          if (this.isLakeDeleted(f.properties)) {
            deletedBaseLakes.push(f);
            return false;
          }
          return true;
        });

        // Chuẩn hóa thuộc tính hồ tùy biến để các lớp fill, line và label hiển thị chuẩn xác
        const customLakes = savedLakes.map((l) => ({
          ...l,
          properties: {
            ...l.properties,
            id: `custom_lake_${l.properties.lake_id}`,
            name: l.properties.name || `Hồ #${l.properties.lake_id}`,
            water_body_type: l.properties.lake_type === 'reservoir' ? 'Hồ Chứa Thủy Lợi' : 'Hồ Tự Nhiên',
            volume_mcm: l.properties.capacity_million_m3 || ((l.properties.area_km2 || 1.2) * (l.properties.avg_depth_m || 5.0)),
            area_km2: l.properties.area_km2 || 1.2,
            depth_m: l.properties.avg_depth_m || 5.0,
            is_custom_edited: true,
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

      // 3. Đồng bộ nguồn sông/hồ tùy biến & danh sách tẩy xóa vào động cơ mặt nước WebGL 3D (kể cả khi raster đang tải ngầm)
      if (
        force ||
        customFeatures.length > 0 ||
        savedLakes.length > 0 ||
        deletedBaseRivers.length > 0 ||
        deletedBaseLakes.length > 0
      ) {
        const syncHydro3D = (rivers: CustomRiverFeature[], lakes: CustomLakeFeature[]) => {
          const cleared = hydroFloodSpreadEngine.clearDeletedHydroFeatures(
            deletedBaseRivers,
            deletedBaseLakes
          );
          if (rivers.length > 0 || lakes.length > 0) {
            hydroFloodSpreadEngine.applyCustomHydroFeatures(rivers, lakes);
          }
          if (force || cleared || rivers.length > 0 || lakes.length > 0) {
            RiverLayersController.refreshWaterSurfaceGeometry(map);
          }
        };

        if (hydroFloodSpreadEngine.isLoaded()) {
          syncHydro3D(customFeatures, savedLakes);
        } else {
          hydroFloodSpreadEngine
            .ensureLoaded()
            .then(() => {
              const latestRivers = this.getSavedRivers().filter((r) => !this.isRiverDeleted(r.properties));
              const latestLakes = this.getSavedLakes().filter((l) => !this.isLakeDeleted(l.properties));
              syncHydro3D(latestRivers, latestLakes);
            })
            .catch(() => {
              // Bỏ qua nếu môi trường không hỗ trợ tải raster
            });
        }
      }

      this.pendingClearedRivers = [];
      this.pendingClearedLakes = [];

      if (appliedRivers || appliedWaterPoly) {
        this.hasAppliedToRuntime =
          customFeatures.length > 0 || savedLakes.length > 0 || this.deletedCache.size > 0;
        this.appliedVersionByMap.set(map, this.mutationVersion);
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

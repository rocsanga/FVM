/**
 * src/data/cache/offlineCache.ts
 * FVM Spatial Offline Cache Service (IndexedDB)
 * Tầng Dữ Liệu (Data Layer) - Bộ đệm ngoại tuyến IndexedDB & In-Memory Fallback
 */

const DB_NAME = 'FVM_Spatial_Cache_v1';
const STORE_NAME = 'spatial_store';
const DB_VERSION = 1;

export interface CacheEntry<T> {
  key: string;
  data: T;
  timestamp: number;
  expiresAt?: number;
}

export class OfflineCacheService {
  private static memoryFallback = new Map<string, CacheEntry<any>>();
  private static dbPromise: Promise<IDBDatabase | null> | null = null;

  private static getDB(): Promise<IDBDatabase | null> {
    if (typeof window === 'undefined' || !window.indexedDB) {
      return Promise.resolve(null);
    }
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME, { keyPath: 'key' });
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => {
          console.warn('[OfflineCache] Lỗi khởi tạo IndexedDB, chuyển sang in-memory cache.');
          resolve(null);
        };
      } catch (err) {
        console.warn('[OfflineCache] Trình duyệt không hỗ trợ IndexedDB:', err);
        resolve(null);
      }
    });

    return this.dbPromise;
  }

  public static async get<T>(key: string): Promise<T | null> {
    const db = await this.getDB();
    if (!db) {
      const entry = this.memoryFallback.get(key);
      if (!entry) return null;
      if (entry.expiresAt && Date.now() > entry.expiresAt) {
        this.memoryFallback.delete(key);
        return null;
      }
      return entry.data;
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          const entry = req.result as CacheEntry<T> | undefined;
          if (!entry) {
            resolve(null);
            return;
          }
          if (entry.expiresAt && Date.now() > entry.expiresAt) {
            this.delete(key).catch(() => {});
            resolve(null);
            return;
          }
          resolve(entry.data);
        };
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }

  public static async set<T>(key: string, data: T, ttlMs?: number): Promise<void> {
    const entry: CacheEntry<T> = {
      key,
      data,
      timestamp: Date.now(),
      expiresAt: ttlMs ? Date.now() + ttlMs : undefined,
    };

    const db = await this.getDB();
    if (!db) {
      this.memoryFallback.set(key, entry);
      return;
    }

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(entry);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        this.memoryFallback.set(key, entry);
        resolve();
      }
    });
  }

  public static async delete(key: string): Promise<void> {
    this.memoryFallback.delete(key);
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(key);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  public static async clear(): Promise<void> {
    this.memoryFallback.clear();
    const db = await this.getDB();
    if (!db) return;

    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
      } catch {
        resolve();
      }
    });
  }

  /**
   * Đọc từ Cache trước (Fast-read < 10ms); nếu rỗng thì fetch từ network rồi lưu cache
   */
  public static async getOrFetch<T>(
    key: string,
    fetchFn: () => Promise<T>,
    ttlMs: number = 24 * 60 * 60 * 1000 // 24 giờ
  ): Promise<T> {
    try {
      const cached = await this.get<T>(key);
      if (cached) {
        return cached;
      }
    } catch (err) {
      console.warn(`[OfflineCache] Lỗi đọc cache '${key}':`, err);
    }

    const freshData = await fetchFn();
    try {
      await this.set(key, freshData, ttlMs);
    } catch (err) {
      console.warn(`[OfflineCache] Lỗi ghi cache '${key}':`, err);
    }

    return freshData;
  }
}

export const offlineCache = OfflineCacheService;

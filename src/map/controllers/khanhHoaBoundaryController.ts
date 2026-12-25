/**
 * src/map/controllers/khanhHoaBoundaryController.ts
 * Điều Khiển Ranh Giới Liên Tỉnh Khánh Hòa & Ninh Thuận, Mặt Nạ Che Vùng Ngoài & Masking Độ Cao DEM 3D
 * Tầng Hiển Thị 3D (Presentation Layer)
 *
 * Chức năng:
 * 1. Tắt mô phỏng độ cao 3D của các khu vực ngoài phạm vi liên tỉnh Khánh Hòa - Ninh Thuận (đưa độ cao về 0m)
 * 2. Đăng ký MapLibre Custom Protocol 'khanhhoa-dem://' xử lý tile Terrarium phẳng
 * 3. Hiển thị đường ranh giới liên tỉnh dạ quang (neon glow) & ranh giới 15 huyện thị
 * 4. Tạo lớp mặt nạ che phủ ngoài tỉnh (Inverted Mask) làm nổi bật sa bàn 3D
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import khanhHoaSimplifiedData from '../../data/khanhhoa_boundary_simplified.json';
import { SpatialDataLoader } from '../../data/loaders/spatialDataLoader';
import { OfflineCacheService } from '../../data/cache/offlineCache';

// Bounding box toàn vùng liên tỉnh Khánh Hòa & Ninh Thuận (15 ĐVHC cấp huyện)
export const KHANHHOA_BBOX = {
  minLon: 108.552,
  minLat: 11.306,
  maxLon: 109.470,
  maxLat: 12.868,
} as const;

// Margin an toàn (độ) để tránh cắt xén đột ngột
const BBOX_SAFETY_MARGIN = 0.02;

// Mã Base64 của ảnh PNG 256x256 phẳng (độ cao 0m chuẩn Terrarium: RGB 128, 0, 0)
// Kích thước nén chuẩn: 853 bytes
export const FLAT_DEM_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAQAAAAEACAYAAABccqhmAAADHElEQVR4nO3UoQEAIADDsJ3O53AGohHxVd3ZLtC03wHAPwYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQYAYQ9QmxZywEi7rgAAAABJRU5ErkJggg==';

let cachedFlatBuffer: ArrayBuffer | null = null;

/**
 * Trả về ArrayBuffer của Tile DEM phẳng 0m (RGB 128, 0, 0)
 */
export function getFlatDemTileArrayBuffer(): ArrayBuffer {
  if (cachedFlatBuffer) {
    return cachedFlatBuffer.slice(0);
  }
  if (typeof atob !== 'undefined') {
    const binary = atob(FLAT_DEM_PNG_BASE64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    cachedFlatBuffer = bytes.buffer;
  } else {
    // Node.js fallback
    cachedFlatBuffer = Buffer.from(FLAT_DEM_PNG_BASE64, 'base64').buffer;
  }
  return cachedFlatBuffer.slice(0);
}

export interface TileBBox {
  lonMin: number;
  latMin: number;
  lonMax: number;
  latMax: number;
}

/**
 * Tính Bounding Box (Kinh/Vĩ độ) cho tile tọa độ (z, x, y)
 */
export function calculateTileBBox(z: number, x: number, y: number): TileBBox {
  const n = Math.pow(2, z);
  const lonMin = (x / n) * 360 - 180;
  const lonMax = ((x + 1) / n) * 360 - 180;
  const latRad1 = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n)));
  const latRad2 = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const latMin = (latRad1 * 180) / Math.PI;
  const latMax = (latRad2 * 180) / Math.PI;
  return { lonMin, latMin, lonMax, latMax };
}

/**
 * Kiểm tra xem Tile có giao cắt với vùng Bounding Box mở rộng của Tỉnh Khánh Hòa không
 */
export function isTileIntersectingKhanhHoa(z: number, x: number, y: number): boolean {
  const tile = calculateTileBBox(z, x, y);
  const minLon = KHANHHOA_BBOX.minLon - BBOX_SAFETY_MARGIN;
  const maxLon = KHANHHOA_BBOX.maxLon + BBOX_SAFETY_MARGIN;
  const minLat = KHANHHOA_BBOX.minLat - BBOX_SAFETY_MARGIN;
  const maxLat = KHANHHOA_BBOX.maxLat + BBOX_SAFETY_MARGIN;

  if (
    tile.lonMax < minLon ||
    tile.lonMin > maxLon ||
    tile.latMax < minLat ||
    tile.latMin > maxLat
  ) {
    return false;
  }
  return true;
}

/**
 * Mảng đa giác đơn giản hóa của Tỉnh Khánh Hòa phục vụ vẽ mask nhanh
 */
const khanhHoaRings: number[][][] = khanhHoaSimplifiedData.coordinates as number[][][];

interface RingWithBBox {
  ring: number[][];
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

let landMinLon = Infinity;
let landMinLat = Infinity;
let landMaxLon = -Infinity;
let landMaxLat = -Infinity;

const khanhHoaRingsWithBBox: RingWithBBox[] = khanhHoaRings.map((ring) => {
  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const lon = ring[i][0];
    const lat = ring[i][1];
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  if (minLon < landMinLon) landMinLon = minLon;
  if (maxLon > landMaxLon) landMaxLon = maxLon;
  if (minLat < landMinLat) landMinLat = minLat;
  if (maxLat > landMaxLat) landMaxLat = maxLat;
  return { ring, minLon, minLat, maxLon, maxLat };
});

function isPointInPolygonRing(lon: number, lat: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Rào cản không gian: kiểm tra tọa độ [lon, lat] có nằm trong khu vực đất liền / đảo
 * thuộc phạm vi Khánh Hòa – Ninh Thuận hay không (loại trừ vùng biển & ngoài tỉnh).
 */
export function isPointInKhanhHoaNinhThuanRegion(lon: number, lat: number): boolean {
  if (!Number.isFinite(lon) || !Number.isFinite(lat)) return false;

  if (
    lon < landMinLon ||
    lon > landMaxLon ||
    lat < landMinLat ||
    lat > landMaxLat
  ) {
    return false;
  }

  ensureRegionAccelGrid();
  if (regionAccelGrid) {
    const gc = Math.min(REGION_GRID_N - 1, Math.max(0, ((lon - landMinLon) * regionInvLonSpan) | 0));
    const gr = Math.min(REGION_GRID_N - 1, Math.max(0, ((lat - landMinLat) * regionInvLatSpan) | 0));
    const state = regionAccelGrid[gr * REGION_GRID_N + gc];
    if (state === 1) return true;
    if (state === 2) return false;
  }

  for (let i = 0; i < khanhHoaRingsWithBBox.length; i++) {
    const entry = khanhHoaRingsWithBBox[i];
    if (
      lon < entry.minLon ||
      lon > entry.maxLon ||
      lat < entry.minLat ||
      lat > entry.maxLat
    ) {
      continue;
    }
    if (isPointInPolygonRing(lon, lat, entry.ring)) {
      return true;
    }
  }

  return false;
}

// Bộ đệm LRU in-memory cho các tile đã mask
const maskedTileCache = new Map<string, ArrayBuffer>();
const MAX_CACHE_TILES = 512;
const IDB_TILE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

// Web Worker Pool cho DEM Tile Masking (0ms chặn main thread khi zoom/load)
interface PendingMaskJob {
  id: number;
  rawBuffer: ArrayBuffer;
  z: number;
  x: number;
  y: number;
  signal?: AbortSignal;
  resolve: (buf: ArrayBuffer) => void;
  reject: (err: unknown) => void;
}

class DemMaskWorkerPool {
  private workers: Worker[] = [];
  private idleWorkers: Worker[] = [];
  private queue: PendingMaskJob[] = [];
  private inflight = new Map<number, PendingMaskJob>();
  private nextId = 1;
  private initialized = false;
  private supported = true;

  private ensureInit(): boolean {
    if (!this.supported) return false;
    if (this.initialized) return this.workers.length > 0;
    this.initialized = true;

    if (
      typeof window === 'undefined' ||
      typeof Worker === 'undefined' ||
      typeof OffscreenCanvas === 'undefined' ||
      typeof createImageBitmap === 'undefined'
    ) {
      this.supported = false;
      return false;
    }

    try {
      const cores = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
      const poolSize = Math.min(4, Math.max(2, cores - 1));
      for (let i = 0; i < poolSize; i++) {
        const w = new Worker(new URL('../../workers/demMask.worker.ts', import.meta.url), {
          type: 'module',
        });
        w.onmessage = (ev: MessageEvent<any>) => {
          const { id, ok, resultBuffer, rawBuffer, error } = ev.data || {};
          const job = this.inflight.get(id);
          this.inflight.delete(id);
          this.idleWorkers.push(w);
          this.pump();
          if (!job) return;
          if (ok && resultBuffer) {
            job.resolve(resultBuffer);
          } else {
            job.reject(new Error(error || 'Worker DEM mask failed', { cause: rawBuffer }));
          }
        };
        w.onerror = () => {
          // Không làm sập ứng dụng; fallback xuống main thread nếu worker lỗi
          this.supported = false;
        };
        this.workers.push(w);
        this.idleWorkers.push(w);
      }
      return this.workers.length > 0;
    } catch {
      this.supported = false;
      return false;
    }
  }

  private pump(): void {
    while (this.idleWorkers.length > 0 && this.queue.length > 0) {
      const job = this.queue.shift()!;
      if (job.signal?.aborted) {
        job.reject(new DOMException('Aborted', 'AbortError'));
        continue;
      }
      const w = this.idleWorkers.pop()!;
      this.inflight.set(job.id, job);
      try {
        w.postMessage(
          { id: job.id, rawBuffer: job.rawBuffer, z: job.z, x: job.x, y: job.y },
          [job.rawBuffer]
        );
      } catch (err) {
        this.inflight.delete(job.id);
        this.idleWorkers.push(w);
        job.reject(err);
      }
    }
  }

  public mask(
    rawBuffer: ArrayBuffer,
    z: number,
    x: number,
    y: number,
    signal?: AbortSignal
  ): Promise<ArrayBuffer> | null {
    if (!this.ensureInit()) return null;
    if (signal?.aborted) {
      return Promise.reject(new DOMException('Aborted', 'AbortError'));
    }
    const id = this.nextId++;
    return new Promise<ArrayBuffer>((resolve, reject) => {
      this.queue.push({ id, rawBuffer, z, x, y, signal, resolve, reject });
      this.pump();
    });
  }
}

const demMaskWorkerPool = new DemMaskWorkerPool();

function cacheMaskedTile(cacheKey: string, buffer: ArrayBuffer): void {
  if (maskedTileCache.size >= MAX_CACHE_TILES) {
    const firstKey = maskedTileCache.keys().next().value;
    if (firstKey) maskedTileCache.delete(firstKey);
  }
  maskedTileCache.set(cacheKey, buffer);
}

// Kiểm tra đoạn thẳng [x1,y1]-[x2,y2] có cắt hình chữ nhật [minX,minY,maxX,maxY] không (Cohen-Sutherland / Liang-Barsky nhanh)
function segmentIntersectsRect(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): boolean {
  if ((x1 < minX && x2 < minX) || (x1 > maxX && x2 > maxX) || (y1 < minY && y2 < minY) || (y1 > maxY && y2 > maxY)) {
    return false;
  }
  if ((x1 >= minX && x1 <= maxX && y1 >= minY && y1 <= maxY) || (x2 >= minX && x2 <= maxX && y2 >= minY && y2 <= maxY)) {
    return true;
  }
  let t0 = 0;
  let t1 = 1;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const checks: [number, number][] = [
    [-dx, x1 - minX],
    [dx, maxX - x1],
    [-dy, y1 - minY],
    [dy, maxY - y1],
  ];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0];
    const q = checks[i][1];
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

function classifyRectAgainstKhanhHoa(
  minLon: number,
  minLat: number,
  maxLon: number,
  maxLat: number
): 'inside' | 'outside' | 'border' {
  if (maxLon < landMinLon || minLon > landMaxLon || maxLat < landMinLat || minLat > landMaxLat) {
    return 'outside';
  }
  for (let r = 0; r < khanhHoaRingsWithBBox.length; r++) {
    const entry = khanhHoaRingsWithBBox[r];
    if (maxLon < entry.minLon || minLon > entry.maxLon || maxLat < entry.minLat || minLat > entry.maxLat) {
      continue;
    }
    const ring = entry.ring;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      if (segmentIntersectsRect(ring[j][0], ring[j][1], ring[i][0], ring[i][1], minLon, minLat, maxLon, maxLat)) {
        return 'border';
      }
    }
  }
  const cx = (minLon + maxLon) * 0.5;
  const cy = (minLat + maxLat) * 0.5;
  for (let i = 0; i < khanhHoaRingsWithBBox.length; i++) {
    const entry = khanhHoaRingsWithBBox[i];
    if (cx >= entry.minLon && cx <= entry.maxLon && cy >= entry.minLat && cy <= entry.maxLat) {
      if (isPointInPolygonRing(cx, cy, entry.ring)) {
        return 'inside';
      }
    }
  }
  return 'outside';
}

// Lưới gia tốc không gian 64x64 cho isPointInKhanhHoaNinhThuanRegion (0 = border, 1 = inside, 2 = outside)
const REGION_GRID_N = 64;
let regionAccelGrid: Uint8Array | null = null;
let regionInvLonSpan = 0;
let regionInvLatSpan = 0;

function ensureRegionAccelGrid(): void {
  if (regionAccelGrid) return;
  const grid = new Uint8Array(REGION_GRID_N * REGION_GRID_N);
  const lonSpan = landMaxLon - landMinLon;
  const latSpan = landMaxLat - landMinLat;
  regionInvLonSpan = lonSpan > 0 ? REGION_GRID_N / lonSpan : 0;
  regionInvLatSpan = latSpan > 0 ? REGION_GRID_N / latSpan : 0;
  const stepLon = lonSpan / REGION_GRID_N;
  const stepLat = latSpan / REGION_GRID_N;

  // Khởi tạo toàn bộ cell bằng cách kiểm tra tâm -> 1 (inside) hoặc 2 (outside)
  for (let r = 0; r < REGION_GRID_N; r++) {
    const cLat = landMinLat + (r + 0.5) * stepLat;
    for (let c = 0; c < REGION_GRID_N; c++) {
      const cLon = landMinLon + (c + 0.5) * stepLon;
      let inside = false;
      for (let k = 0; k < khanhHoaRingsWithBBox.length; k++) {
        const entry = khanhHoaRingsWithBBox[k];
        if (cLon >= entry.minLon && cLon <= entry.maxLon && cLat >= entry.minLat && cLat <= entry.maxLat) {
          if (isPointInPolygonRing(cLon, cLat, entry.ring)) {
            inside = true;
            break;
          }
        }
      }
      grid[r * REGION_GRID_N + c] = inside ? 1 : 2;
    }
  }

  // Đánh dấu 0 (border) cho mọi cell có cạnh đa giác đi qua
  for (let k = 0; k < khanhHoaRingsWithBBox.length; k++) {
    const ring = khanhHoaRingsWithBBox[k].ring;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const x1 = ring[j][0];
      const y1 = ring[j][1];
      const x2 = ring[i][0];
      const y2 = ring[i][1];
      const c0 = Math.max(0, Math.min(REGION_GRID_N - 1, Math.floor((Math.min(x1, x2) - landMinLon) * regionInvLonSpan)));
      const c1 = Math.max(0, Math.min(REGION_GRID_N - 1, Math.floor((Math.max(x1, x2) - landMinLon) * regionInvLonSpan)));
      const r0 = Math.max(0, Math.min(REGION_GRID_N - 1, Math.floor((Math.min(y1, y2) - landMinLat) * regionInvLatSpan)));
      const r1 = Math.max(0, Math.min(REGION_GRID_N - 1, Math.floor((Math.max(y1, y2) - landMinLat) * regionInvLatSpan)));
      for (let r = r0; r <= r1; r++) {
        const minLat = landMinLat + r * stepLat;
        const maxLat = minLat + stepLat;
        for (let c = c0; c <= c1; c++) {
          if (grid[r * REGION_GRID_N + c] === 0) continue;
          const minLon = landMinLon + c * stepLon;
          const maxLon = minLon + stepLon;
          if (segmentIntersectsRect(x1, y1, x2, y2, minLon, minLat, maxLon, maxLat)) {
            grid[r * REGION_GRID_N + c] = 0;
          }
        }
      }
    }
  }

  regionAccelGrid = grid;
}

// Tái sử dụng Canvas singleton tránh cấp phát bộ nhớ liên tục khi zoom
let sharedMaskCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
let sharedMaskCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;
let sharedMainCanvas: OffscreenCanvas | HTMLCanvasElement | null = null;
let sharedMainCtx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;

function getReusableCanvases(width: number, height: number) {
  if (!sharedMaskCanvas || !sharedMaskCtx) {
    sharedMaskCanvas =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement('canvas'), { width, height });
    sharedMaskCtx = sharedMaskCanvas.getContext('2d', { willReadFrequently: true }) as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
  }
  if (!sharedMainCanvas || !sharedMainCtx) {
    sharedMainCanvas =
      typeof OffscreenCanvas !== 'undefined'
        ? new OffscreenCanvas(width, height)
        : Object.assign(document.createElement('canvas'), { width, height });
    sharedMainCtx = sharedMainCanvas.getContext('2d', { willReadFrequently: true }) as
      | CanvasRenderingContext2D
      | OffscreenCanvasRenderingContext2D
      | null;
  }
  return {
    maskCanvas: sharedMaskCanvas,
    maskCtx: sharedMaskCtx,
    mainCanvas: sharedMainCanvas,
    mainCtx: sharedMainCtx,
  };
}

/**
 * Áp dụng Mask trên Tile DEM:
 * Các pixel nằm NGOÀI ranh giới Khánh Hòa được đặt về độ cao 0m (RGB 128, 0, 0).
 * Các pixel BÊN TRONG giữ nguyên độ cao thực tế từ Terrarium.
 */
export async function maskDemTileBuffer(
  rawBuffer: ArrayBuffer,
  z: number,
  x: number,
  y: number,
  signal?: AbortSignal
): Promise<ArrayBuffer> {
  const cacheKey = `${z}_${x}_${y}`;
  const cached = maskedTileCache.get(cacheKey);
  if (cached) {
    maskedTileCache.delete(cacheKey);
    maskedTileCache.set(cacheKey, cached);
    return cached.slice(0);
  }

  // Nếu không có môi trường trình duyệt đồ họa Canvas -> trả về nguyên bản
  if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') {
    return rawBuffer;
  }

  try {
    const tile = calculateTileBBox(z, x, y);
    const tileClass = classifyRectAgainstKhanhHoa(tile.lonMin, tile.latMin, tile.lonMax, tile.latMax);
    if (tileClass === 'inside') {
      cacheMaskedTile(cacheKey, rawBuffer);
      return rawBuffer.slice(0);
    }
    if (tileClass === 'outside') {
      return getFlatDemTileArrayBuffer();
    }

    // Ưu tiên xử lý trong Web Worker Pool (0ms main thread, không làm tụt FPS khi zoom/load)
    const workerInput = rawBuffer.slice(0);
    const workerPromise = demMaskWorkerPool.mask(workerInput, z, x, y, signal);
    if (workerPromise) {
      try {
        const workerResult = await workerPromise;
        cacheMaskedTile(cacheKey, workerResult);
        OfflineCacheService.set(`fvm_dem_tile_v1_${cacheKey}`, workerResult, IDB_TILE_TTL_MS).catch(() => {});
        return workerResult.slice(0);
      } catch (wErr: any) {
        if (wErr?.name === 'AbortError') throw wErr;
        // Fallback xuống main thread nếu Worker gặp sự cố
      }
    }

    const width = 256;
    const height = 256;
    const { maskCtx, mainCanvas, mainCtx } = getReusableCanvases(width, height);
    if (!maskCtx || !mainCtx) return rawBuffer;

    // 1. Tạo Mask 256x256 chỉ vẽ các đa giác giao cắt với tile
    maskCtx.fillStyle = '#000000';
    maskCtx.fillRect(0, 0, width, height);

    maskCtx.fillStyle = '#ffffff';
    const lonSpan = tile.lonMax - tile.lonMin;
    const latSpan = tile.latMax - tile.latMin;

    for (let r = 0; r < khanhHoaRingsWithBBox.length; r++) {
      const entry = khanhHoaRingsWithBBox[r];
      if (
        tile.lonMax < entry.minLon ||
        tile.lonMin > entry.maxLon ||
        tile.latMax < entry.minLat ||
        tile.latMin > entry.maxLat
      ) {
        continue;
      }
      const ring = entry.ring;
      if (ring.length < 3) continue;

      maskCtx.beginPath();
      for (let p = 0; p < ring.length; p++) {
        const pt = ring[p];
        const px = ((pt[0] - tile.lonMin) / lonSpan) * width;
        const py = ((tile.latMax - pt[1]) / latSpan) * height;
        if (p === 0) {
          maskCtx.moveTo(px, py);
        } else {
          maskCtx.lineTo(px, py);
        }
      }
      maskCtx.closePath();
      maskCtx.fill();
    }

    const maskData = maskCtx.getImageData(0, 0, width, height).data;

    // 2. Nạp ảnh Terrarium gốc và vẽ lên Canvas xử lý
    let imgBitmap: ImageBitmap | HTMLImageElement;
    if (typeof createImageBitmap !== 'undefined') {
      const blob = new Blob([rawBuffer], { type: 'image/png' });
      imgBitmap = await createImageBitmap(blob);
    } else {
      const blob = new Blob([rawBuffer], { type: 'image/png' });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = url;
      });
      URL.revokeObjectURL(url);
      imgBitmap = img;
    }

    mainCtx.clearRect(0, 0, width, height);
    mainCtx.drawImage(imgBitmap as any, 0, 0, width, height);
    if (typeof ImageBitmap !== 'undefined' && imgBitmap instanceof ImageBitmap) {
      imgBitmap.close();
    }
    const mainImgData = mainCtx.getImageData(0, 0, width, height);
    const pixels = mainImgData.data;

    // 3. Quét nhanh: Nếu mask màu đen (ngoài Khánh Hòa) -> Đặt cao độ = 0m (RGB: 128, 0, 0)
    const len = width * height;
    for (let i = 0; i < len; i++) {
      const idx = i * 4;
      if (maskData[idx] === 0) {
        pixels[idx] = 128;     // R = 128 (Terrarium 0m)
        pixels[idx + 1] = 0;   // G = 0
        pixels[idx + 2] = 0;   // B = 0
        pixels[idx + 3] = 255; // A = 255
      }
    }

    mainCtx.putImageData(mainImgData, 0, 0);

    // 4. Chuyển đổi thành ArrayBuffer
    let resultBuffer: ArrayBuffer;
    if ('convertToBlob' in mainCanvas && typeof (mainCanvas as any).convertToBlob === 'function') {
      const resultBlob = await (mainCanvas as any).convertToBlob({ type: 'image/png' });
      resultBuffer = await resultBlob.arrayBuffer();
    } else if ('toBlob' in mainCanvas && typeof (mainCanvas as any).toBlob === 'function') {
      resultBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        (mainCanvas as HTMLCanvasElement).toBlob((blob) => {
          if (!blob) {
            reject(new Error('Canvas toBlob failed'));
            return;
          }
          blob.arrayBuffer().then(resolve).catch(reject);
        }, 'image/png');
      });
    } else {
      resultBuffer = rawBuffer;
    }

    // Lưu cache
    if (maskedTileCache.size >= MAX_CACHE_TILES) {
      const firstKey = maskedTileCache.keys().next().value;
      if (firstKey) maskedTileCache.delete(firstKey);
    }
    maskedTileCache.set(cacheKey, resultBuffer);

    return resultBuffer;
  } catch (err) {
    console.warn(`[KhanhHoaBoundaryController] Lỗi xử lý mask DEM tile ${z}/${x}/${y}:`, err);
    return rawBuffer;
  }
}

let isProtocolRegistered = false;

/**
 * Đăng ký Custom Protocol 'khanhhoa-dem://' với MapLibre GL
 * Tự động chặn các tile ngoài Khánh Hòa và trả về địa hình phẳng 0m tức thời
 */
export function registerKhanhHoaDemProtocol(maplibre: any): void {
  if (isProtocolRegistered || !maplibre || typeof maplibre.addProtocol !== 'function') {
    return;
  }

  maplibre.addProtocol('khanhhoa-dem', async (params: { url: string }, abortController: AbortController) => {
    const match = params.url.match(/\/(\d+)\/(\d+)\/(\d+)\.png/);
    if (!match) {
      const realUrl = params.url.replace(/^khanhhoa-dem:\/\//, 'https://');
      const resp = await fetch(realUrl, { signal: abortController.signal });
      return { data: await resp.arrayBuffer() };
    }

    const z = parseInt(match[1], 10);
    const x = parseInt(match[2], 10);
    const y = parseInt(match[3], 10);

    // 1. Nếu tile nằm hoàn toàn ngoài Khánh Hòa (kể cả vùng biển & góc ngoài đa giác) -> Trả về Tile phẳng 0m ngay lập tức (0ms, 0 fetch)
    if (!isTileIntersectingKhanhHoa(z, x, y)) {
      return { data: getFlatDemTileArrayBuffer() };
    }
    const cacheKey = `${z}_${x}_${y}`;
    const cached = maskedTileCache.get(cacheKey);
    if (cached) {
      maskedTileCache.delete(cacheKey);
      maskedTileCache.set(cacheKey, cached);
      return { data: cached.slice(0) };
    }
    const tile = calculateTileBBox(z, x, y);
    const tileClass = classifyRectAgainstKhanhHoa(tile.lonMin, tile.latMin, tile.lonMax, tile.latMax);
    if (tileClass === 'outside') {
      return { data: getFlatDemTileArrayBuffer() };
    }

    // Kiểm tra bộ đệm IndexedDB bền vững cho tile biên (tránh tải & mask lại ở các lần mở sau)
    if (tileClass === 'border') {
      try {
        const persisted = await OfflineCacheService.get<ArrayBuffer>(`fvm_dem_tile_v1_${cacheKey}`);
        if (persisted && persisted.byteLength > 0) {
          cacheMaskedTile(cacheKey, persisted);
          return { data: persisted.slice(0) };
        }
      } catch {
        // Bỏ qua nếu IndexedDB tạm bận
      }
    }

    // 2. Tile giao cắt hoặc nằm trong Khánh Hòa -> Fetch tile thật từ S3
    const realUrl = params.url.replace(/^khanhhoa-dem:\/\//, 'https://');
    try {
      const resp = await fetch(realUrl, { signal: abortController.signal });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} fetching DEM tile`);
      }
      const rawBuffer = await resp.arrayBuffer();
      if (abortController.signal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }

      // Nếu tile nằm hoàn toàn bên trong đất liền Khánh Hòa -> trả thẳng buffer gốc (0ms CPU, không giải/nén lại PNG)
      if (tileClass === 'inside') {
        cacheMaskedTile(cacheKey, rawBuffer);
        return { data: rawBuffer.slice(0) };
      }

      // 3. Tile biên: Mask các pixel ngoài ranh giới trong Web Worker Pool
      const maskedBuffer = await maskDemTileBuffer(rawBuffer, z, x, y, abortController.signal);
      return { data: maskedBuffer };
    } catch (fetchErr: any) {
      if (fetchErr?.name === 'AbortError') {
        throw fetchErr;
      }
      // Fallback về tile phẳng nếu mạng lỗi
      return { data: getFlatDemTileArrayBuffer() };
    }
  });

  isProtocolRegistered = true;
}

export const KHANHHOA_BOUNDARY_LAYERS = {
  SOURCE_PROVINCE: 'khanhhoa-boundary-source',
  SOURCE_DISTRICTS: 'khanhhoa-districts-source',
  SOURCE_MASK: 'khanhhoa-outside-mask-source',
  LAYER_MASK: 'khanhhoa-outside-dim-layer',
  LAYER_GLOW: 'khanhhoa-boundary-glow-layer',
  LAYER_CORE: 'khanhhoa-boundary-core-layer',
  LAYER_POINTS: 'khanhhoa-communes-points-layer',
  LAYER_LABELS: 'khanhhoa-communes-labels-layer',
} as const;

/**
 * Thiết lập các lớp ranh giới Tỉnh Khánh Hòa mới và 65 ĐVHC cấp xã/phường trên Sa Bàn 3D
 * Hỗ trợ Cache IndexedDB & nạp lười GeoJSON 65 ĐVHC khi zoom gần.
 */
export function setupKhanhHoaBoundaryLayers(map: MapLibreMap): void {
  if (!map || !map.isStyleLoaded()) return;

  const emptyFc: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

  // 1. Nguồn Ranh Giới Toàn Tỉnh Khánh Hòa mới (dùng bản hiển thị tối ưu ~38KB thay vì 795KB)
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE, {
      type: 'geojson',
      data: emptyFc,
    });
    SpatialDataLoader.loadGeoJson<GeoJSON.FeatureCollection>(
      '/data/khanhhoa_boundary_display.geojson',
      'fvm_khanhhoa_boundary_display_v1',
      7 * 24 * 60 * 60 * 1000
    )
      .catch(() =>
        SpatialDataLoader.loadGeoJson<GeoJSON.FeatureCollection>(
          '/data/khanhhoa_boundary.geojson',
          'fvm_khanhhoa_boundary_v1',
          7 * 24 * 60 * 60 * 1000
        )
      )
      .then((data) => {
        const src = map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE) as any;
        if (src && typeof src.setData === 'function') src.setData(data);
      })
      .catch(() => {});
  }

  // 2. Nguồn 65 Đơn Vị Hành Chính Cấp Xã / Phường / Đặc Khu (NẠP LƯỜI khi zoom >= 9.5)
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS, {
      type: 'geojson',
      data: emptyFc,
    });
    let districtsLoaded = false;
    const ensureDistricts = () => {
      if (districtsLoaded || map.getZoom() < 9.5) return;
      districtsLoaded = true;
      map.off('zoomend', ensureDistricts);
      SpatialDataLoader.loadGeoJson<GeoJSON.FeatureCollection>(
        '/data/khanhhoa_districts.geojson',
        'fvm_khanhhoa_districts_v1',
        7 * 24 * 60 * 60 * 1000
      )
        .then((data) => {
          const src = map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS) as any;
          if (src && typeof src.setData === 'function') src.setData(data);
        })
        .catch(() => {
          districtsLoaded = false;
        });
    };
    map.on('zoomend', ensureDistricts);
    ensureDistricts();
  }

  // 3. Nguồn Mặt Nạ Vùng Ngoài (dùng bản hiển thị tối ưu ~28KB thay vì 568KB)
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK, {
      type: 'geojson',
      data: emptyFc,
    });
    SpatialDataLoader.loadGeoJson<GeoJSON.FeatureCollection>(
      '/data/khanhhoa_outside_mask_display.geojson',
      'fvm_khanhhoa_outside_mask_display_v1',
      7 * 24 * 60 * 60 * 1000
    )
      .catch(() =>
        SpatialDataLoader.loadGeoJson<GeoJSON.FeatureCollection>(
          '/data/khanhhoa_outside_mask.geojson',
          'fvm_khanhhoa_outside_mask_v1',
          7 * 24 * 60 * 60 * 1000
        )
      )
      .then((data) => {
        const src = map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK) as any;
        if (src && typeof src.setData === 'function') src.setData(data);
      })
      .catch(() => {});
  }

  // 4. Lớp Mặt Nạ Làm Dịu Vùng Ngoài (Dimming Outer Areas)
  if (!map.getLayer(KHANHHOA_BOUNDARY_LAYERS.LAYER_MASK)) {
    map.addLayer(
      {
        id: KHANHHOA_BOUNDARY_LAYERS.LAYER_MASK,
        type: 'fill',
        source: KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK,
        paint: {
          'fill-color': '#030712',
          'fill-opacity': 0.28, // Làm dịu nhẹ các tỉnh ngoài để tôn vinh Khánh Hòa 3D
        },
      },
      map.getLayer('strahler-rivers-glow') ? 'strahler-rivers-glow' : undefined
    );
  }

  // 5. Lớp Chấm Tâm 65 Đơn Vị Hành Chính Cấp Xã / Phường (Hiển thị khi zoom)
  if (!map.getLayer(KHANHHOA_BOUNDARY_LAYERS.LAYER_POINTS)) {
    map.addLayer(
      {
        id: KHANHHOA_BOUNDARY_LAYERS.LAYER_POINTS,
        type: 'circle',
        source: KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS,
        minzoom: 9.8,
        paint: {
          'circle-radius': 3.5,
          'circle-color': [
            'match',
            ['get', 'type'],
            'ward', '#38bdf8',         // Phường: Xanh dương sáng
            'special_zone', '#f59e0b', // Đặc khu: Vàng cam
            '#34d399',                 // Xã: Xanh ngọc
          ],
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#0f172a',
        },
      },
      map.getLayer('strahler-rivers-glow') ? 'strahler-rivers-glow' : undefined
    );
  }

  // 6. Lớp Nhãn Tên 65 Đơn Vị Hành Chính Cấp Xã / Phường / Đặc Khu
  if (!map.getLayer(KHANHHOA_BOUNDARY_LAYERS.LAYER_LABELS)) {
    map.addLayer(
      {
        id: KHANHHOA_BOUNDARY_LAYERS.LAYER_LABELS,
        type: 'symbol',
        source: KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS,
        minzoom: 11.2,
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': 'rgba(15, 23, 42, 0.85)',
          'text-halo-width': 1.5,
        },
      },
      map.getLayer('strahler-rivers-glow') ? 'strahler-rivers-glow' : undefined
    );
  }

  // 7. Lớp Phát Sáng Dạ Quang Ranh Giới Tỉnh Khánh Hòa (Neon Cyan Glow)
  if (!map.getLayer(KHANHHOA_BOUNDARY_LAYERS.LAYER_GLOW)) {
    map.addLayer({
      id: KHANHHOA_BOUNDARY_LAYERS.LAYER_GLOW,
      type: 'line',
      source: KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#00f0ff',
        'line-width': 4.5,
        'line-blur': 3.5,
        'line-opacity': 0.85,
      },
    });
  }

  // 8. Lớp Lõi Trắng Ranh Giới Sắc Nét (Core Sharp Border)
  if (!map.getLayer(KHANHHOA_BOUNDARY_LAYERS.LAYER_CORE)) {
    map.addLayer({
      id: KHANHHOA_BOUNDARY_LAYERS.LAYER_CORE,
      type: 'line',
      source: KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE,
      layout: {
        'line-cap': 'round',
        'line-join': 'round',
      },
      paint: {
        'line-color': '#ffffff',
        'line-width': 1.8,
        'line-opacity': 0.95,
      },
    });
  }
}

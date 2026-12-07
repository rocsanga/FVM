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
const MAX_CACHE_TILES = 128;

/**
 * Áp dụng Mask trên Tile DEM:
 * Các pixel nằm NGOÀI ranh giới Khánh Hòa được đặt về độ cao 0m (RGB 128, 0, 0).
 * Các pixel BÊN TRONG giữ nguyên độ cao thực tế từ Terrarium.
 */
export async function maskDemTileBuffer(
  rawBuffer: ArrayBuffer,
  z: number,
  x: number,
  y: number
): Promise<ArrayBuffer> {
  const cacheKey = `${z}_${x}_${y}`;
  if (maskedTileCache.has(cacheKey)) {
    return maskedTileCache.get(cacheKey)!.slice(0);
  }

  // Nếu không có môi trường trình duyệt đồ họa Canvas -> trả về nguyên bản
  if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') {
    return rawBuffer;
  }

  try {
    const tile = calculateTileBBox(z, x, y);
    const width = 256;
    const height = 256;

    // 1. Tạo Mask Canvas 256x256 để vẽ ranh giới đa giác Khánh Hòa
    let maskCanvas: OffscreenCanvas | HTMLCanvasElement;
    if (typeof OffscreenCanvas !== 'undefined') {
      maskCanvas = new OffscreenCanvas(width, height);
    } else {
      maskCanvas = document.createElement('canvas');
      maskCanvas.width = width;
      maskCanvas.height = height;
    }
    const maskCtx = maskCanvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    if (!maskCtx) return rawBuffer;

    // Nền đen = Ngoài Khánh Hòa
    maskCtx.fillStyle = '#000000';
    maskCtx.fillRect(0, 0, width, height);

    // Vẽ các đa giác Khánh Hòa màu trắng = Trong Khánh Hòa
    maskCtx.fillStyle = '#ffffff';
    const lonSpan = tile.lonMax - tile.lonMin;
    const latSpan = tile.latMax - tile.latMin;

    for (let r = 0; r < khanhHoaRings.length; r++) {
      const ring = khanhHoaRings[r];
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
      // Fallback HTMLImageElement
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

    let mainCanvas: OffscreenCanvas | HTMLCanvasElement;
    if (typeof OffscreenCanvas !== 'undefined') {
      mainCanvas = new OffscreenCanvas(width, height);
    } else {
      mainCanvas = document.createElement('canvas');
      mainCanvas.width = width;
      mainCanvas.height = height;
    }
    const mainCtx = mainCanvas.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
    if (!mainCtx) return rawBuffer;

    mainCtx.drawImage(imgBitmap as any, 0, 0, width, height);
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

    // 1. Nếu tile nằm hoàn toàn ngoài Khánh Hòa -> Trả về Tile phẳng 0m ngay lập tức (0ms)
    if (!isTileIntersectingKhanhHoa(z, x, y)) {
      return { data: getFlatDemTileArrayBuffer() };
    }

    // 2. Tile giao cắt hoặc nằm trong Khánh Hòa -> Fetch tile thật từ S3
    const realUrl = params.url.replace(/^khanhhoa-dem:\/\//, 'https://');
    try {
      const resp = await fetch(realUrl, { signal: abortController.signal });
      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status} fetching DEM tile`);
      }
      const rawBuffer = await resp.arrayBuffer();

      // 3. Mask các pixel ngoài ranh giới để tắt cao độ 3D vùng ngoài
      const maskedBuffer = await maskDemTileBuffer(rawBuffer, z, x, y);
      return { data: maskedBuffer };
    } catch (fetchErr) {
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
 */
export function setupKhanhHoaBoundaryLayers(map: MapLibreMap): void {
  if (!map || !map.isStyleLoaded()) return;

  // 1. Nguồn Ranh Giới Toàn Tỉnh Khánh Hòa mới (sau sáp nhập)
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_PROVINCE, {
      type: 'geojson',
      data: '/data/khanhhoa_boundary.geojson',
    });
  }

  // 2. Nguồn 65 Đơn Vị Hành Chính Cấp Xã / Phường / Đặc Khu Hiện Hành
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_DISTRICTS, {
      type: 'geojson',
      data: '/data/khanhhoa_districts.geojson',
    });
  }

  // 3. Nguồn Mặt Nạ Vùng Ngoài (Inverted Mask khoét lỗ toàn tỉnh)
  if (!map.getSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK)) {
    map.addSource(KHANHHOA_BOUNDARY_LAYERS.SOURCE_MASK, {
      type: 'geojson',
      data: '/data/khanhhoa_outside_mask.geojson',
    });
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
          'text-font': ['Open Sans Bold'],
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

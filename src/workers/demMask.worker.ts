/**
 * src/workers/demMask.worker.ts
 * Web Worker xử lý masking Terrarium DEM tile biên Khánh Hòa hoàn toàn ngoài main thread.
 * Nhận ArrayBuffer (Transferable 0-copy), vẽ mặt nạ OffscreenCanvas, đặt pixel ngoài ranh giới = 0m (RGB 128,0,0),
 * nén lại PNG qua OffscreenCanvas.convertToBlob() và trả về Transferable ArrayBuffer.
 */

import khanhHoaSimplifiedData from '../data/khanhhoa_boundary_simplified.json';

interface RingWithBBox {
  ring: number[][];
  minLon: number;
  minLat: number;
  maxLon: number;
  maxLat: number;
}

const khanhHoaRings: number[][][] = khanhHoaSimplifiedData.coordinates as number[][][];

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
  return { ring, minLon, minLat, maxLon, maxLat };
});

let maskCanvas: OffscreenCanvas | null = null;
let maskCtx: OffscreenCanvasRenderingContext2D | null = null;
let mainCanvas: OffscreenCanvas | null = null;
let mainCtx: OffscreenCanvasRenderingContext2D | null = null;

function ensureCanvases(): {
  maskCtx: OffscreenCanvasRenderingContext2D;
  mainCanvas: OffscreenCanvas;
  mainCtx: OffscreenCanvasRenderingContext2D;
} | null {
  if (typeof OffscreenCanvas === 'undefined') return null;
  if (!maskCanvas || !maskCtx) {
    maskCanvas = new OffscreenCanvas(256, 256);
    maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!mainCanvas || !mainCtx) {
    mainCanvas = new OffscreenCanvas(256, 256);
    mainCtx = mainCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!maskCtx || !mainCtx || !mainCanvas) return null;
  return { maskCtx, mainCanvas, mainCtx };
}

function calculateTileBBox(z: number, x: number, y: number) {
  const n = Math.pow(2, z);
  const lonMin = (x / n) * 360 - 180;
  const lonMax = ((x + 1) / n) * 360 - 180;
  const latRad1 = Math.atan(Math.sinh(Math.PI * (1 - (2 * (y + 1)) / n)));
  const latRad2 = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  return {
    lonMin,
    latMin: (latRad1 * 180) / Math.PI,
    lonMax,
    latMax: (latRad2 * 180) / Math.PI,
  };
}

interface MaskRequest {
  id: number;
  rawBuffer: ArrayBuffer;
  z: number;
  x: number;
  y: number;
}

self.onmessage = async (ev: MessageEvent<MaskRequest>) => {
  const { id, rawBuffer, z, x, y } = ev.data;
  try {
    const canvases = ensureCanvases();
    if (!canvases || typeof createImageBitmap === 'undefined') {
      (self as any).postMessage({ id, ok: false, rawBuffer }, [rawBuffer]);
      return;
    }

    const { maskCtx: mCtx, mainCanvas: mCanvas, mainCtx: dCtx } = canvases;
    const width = 256;
    const height = 256;
    const tile = calculateTileBBox(z, x, y);
    const lonSpan = tile.lonMax - tile.lonMin;
    const latSpan = tile.latMax - tile.latMin;

    // 1. Vẽ mask trắng cho vùng trong Khánh Hòa - Ninh Thuận
    mCtx.fillStyle = '#000000';
    mCtx.fillRect(0, 0, width, height);
    mCtx.fillStyle = '#ffffff';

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

      mCtx.beginPath();
      for (let p = 0; p < ring.length; p++) {
        const pt = ring[p];
        const px = ((pt[0] - tile.lonMin) / lonSpan) * width;
        const py = ((tile.latMax - pt[1]) / latSpan) * height;
        if (p === 0) mCtx.moveTo(px, py);
        else mCtx.lineTo(px, py);
      }
      mCtx.closePath();
      mCtx.fill();
    }

    const maskData = mCtx.getImageData(0, 0, width, height).data;

    // 2. Giải mã PNG Terrarium gốc
    const blob = new Blob([rawBuffer], { type: 'image/png' });
    const imgBitmap = await createImageBitmap(blob);
    dCtx.clearRect(0, 0, width, height);
    dCtx.drawImage(imgBitmap, 0, 0, width, height);
    imgBitmap.close();

    const mainImgData = dCtx.getImageData(0, 0, width, height);
    const pixels = mainImgData.data;

    // 3. Đặt cao độ 0m (Terrarium RGB: 128, 0, 0) cho pixel ngoài ranh giới
    const len = width * height;
    for (let i = 0; i < len; i++) {
      const idx = i * 4;
      if (maskData[idx] === 0) {
        pixels[idx] = 128;
        pixels[idx + 1] = 0;
        pixels[idx + 2] = 0;
        pixels[idx + 3] = 255;
      }
    }
    dCtx.putImageData(mainImgData, 0, 0);

    // 4. Xuất PNG ArrayBuffer (0-copy Transferable)
    const outBlob = await mCanvas.convertToBlob({ type: 'image/png' });
    const resultBuffer = await outBlob.arrayBuffer();
    (self as any).postMessage({ id, ok: true, resultBuffer }, [resultBuffer]);
  } catch (err) {
    (self as any).postMessage(
      { id, ok: false, error: err instanceof Error ? err.message : String(err), rawBuffer },
      [rawBuffer]
    );
  }
};

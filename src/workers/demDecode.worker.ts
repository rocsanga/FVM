/**
 * src/workers/demDecode.worker.ts
 * Web Worker giải mã lưới DEM 123,7 m (2,34 MB) ngoài luồng chính
 * Trả về Int16Array ArrayBuffer qua Transferable (0-copy)
 */

interface DemWorkerRequest {
  id: number;
  url?: string;
  payload?: any;
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const binaryString = atob(b64);
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

function decodeDeltaRleV2(bytes: Uint8Array, rows: number, cols: number): Int16Array {
  const total = rows * cols;
  const out = new Int16Array(total);
  let ptr = 0;
  let idx = 0;
  let r = 0;
  let c = 0;

  const pushResidual = (res: number) => {
    let pred = 0;
    if (r === 0 && c > 0) {
      pred = out[idx - 1];
    } else if (c === 0 && r > 0) {
      pred = out[idx - cols];
    } else if (r > 0 && c > 0) {
      pred = (out[idx - 1] + out[idx - cols]) >> 1;
    }
    out[idx++] = pred + res;
    if (++c === cols) {
      c = 0;
      r++;
    }
  };

  while (idx < total && ptr < bytes.length) {
    const code = bytes[ptr++];
    if (code <= 0x78) {
      const r1 = ((code / 11) | 0) - 5;
      const r2 = (code % 11) - 5;
      pushResidual(r1);
      if (idx < total) pushResidual(r2);
    } else if (code <= 0xb8) {
      const run = code - 0x79 + 3;
      for (let k = 0; k < run && idx < total; k++) {
        pushResidual(0);
      }
    } else if (code <= 0xf8) {
      pushResidual(code - 0xb9 - 32);
    } else if (code <= 0xfe) {
      const b1 = bytes[ptr++];
      const val = (((code - 0xf9) << 8) | b1) - 768;
      pushResidual(val);
    } else {
      const lo = bytes[ptr++];
      const hi = bytes[ptr++];
      let raw = lo | (hi << 8);
      if (raw >= 32768) raw -= 65536;
      out[idx++] = raw;
      if (++c === cols) {
        c = 0;
        r++;
      }
    }
  }
  return out;
}

function decodeGridArray(b64: string, rows: number, cols: number, encoding: string): Int16Array {
  if (encoding === 'base64_delta_rle_v2') {
    return decodeDeltaRleV2(decodeBase64ToBytes(b64), rows, cols);
  }
  const bytes = decodeBase64ToBytes(b64);
  return new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2);
}

self.onmessage = async (ev: MessageEvent<DemWorkerRequest>) => {
  const { id, url, payload } = ev.data;
  try {
    let data = payload;
    if (!data && url) {
      let resp: Response | undefined;
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open('fvm-spatial-cache-v1');
          const cached = await cache.match(url);
          if (cached) {
            resp = cached;
          } else {
            const netResp = await fetch(url);
            if (netResp.ok) {
              await cache.put(url, netResp.clone());
            }
            resp = netResp;
          }
        } catch {
          resp = await fetch(url);
        }
      } else {
        resp = await fetch(url);
      }
      if (!resp || !resp.ok) {
        throw new Error(`HTTP ${resp?.status ?? 'ERR'} loading ${url}`);
      }
      data = await resp.json();
    }

    const rows = data.dimensions.rows;
    const cols = data.dimensions.cols;
    const encoding = data.metadata?.encoding || 'base64_int16_le';
    const elevScale = data.metadata?.elevationScale ?? 1;

    const dtm = decodeGridArray(data.elevationsBase64, rows, cols, encoding);
    let dsm: Int16Array | null = null;

    if (data.dsmElevationsBase64) {
      dsm = decodeGridArray(data.dsmElevationsBase64, rows, cols, encoding);
    } else if (data.chmElevationsBase64) {
      const chm = decodeGridArray(data.chmElevationsBase64, rows, cols, encoding);
      const canopyScale = data.metadata?.canopyScale ?? 1;
      const factor = canopyScale / elevScale;
      dsm = new Int16Array(dtm.length);
      for (let i = 0; i < dtm.length; i++) {
        dsm[i] = dtm[i] + Math.round(chm[i] * factor);
      }
    }

    const metaOnly = {
      metadata: data.metadata,
      bounds: data.bounds,
      dimensions: data.dimensions,
      stats: data.stats,
      districts: data.districts,
      landmarks: data.landmarks,
    };

    const transfers: Transferable[] = [dtm.buffer];
    if (dsm) transfers.push(dsm.buffer);

    (self as unknown as Worker).postMessage(
      {
        id,
        ok: true,
        metaOnly,
        dtmBuffer: dtm.buffer,
        dsmBuffer: dsm ? dsm.buffer : null,
      },
      transfers
    );
  } catch (err: unknown) {
    (self as unknown as Worker).postMessage({
      id,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
  }
};

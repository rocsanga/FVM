/**
 * src/workers/hydroDecode.worker.ts
 * Web Worker giải nén & nạp lưới thủy lực 92,8 m (fvm_hydro_raster_90m.bin.gz)
 * ngoài luồng chính và trả về TypedArray buffers qua Transferable (0-copy).
 */

interface HydroWorkerRequest {
  id: number;
  metaUrl: string;
  binUrl: string;
}

const UNREACHABLE_DM = 32767;
const PACK_OFFSET_DM = 5000;

const HYDRO_CACHE_NAME = 'fvm-spatial-cache-v2';

async function fetchWithCache(url: string): Promise<Response> {
  if (typeof caches !== 'undefined') {
    try {
      // Dọn dẹp bộ đệm phiên bản cũ để không hiển thị lại hồ/sông đã xóa
      caches.delete('fvm-spatial-cache-v1').catch(() => {});
      const cache = await caches.open(HYDRO_CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) return cached;
      const net = await fetch(url);
      if (net.ok) {
        await cache.put(url, net.clone());
      }
      return net;
    } catch {
      return fetch(url);
    }
  }
  return fetch(url);
}

self.onmessage = async (ev: MessageEvent<HydroWorkerRequest>) => {
  const { id, metaUrl, binUrl } = ev.data;
  try {
    const [metaRes, binRes] = await Promise.all([
      fetchWithCache(metaUrl),
      fetchWithCache(binUrl),
    ]);
    if (!metaRes.ok || !binRes.ok) {
      throw new Error(`HTTP ${metaRes.status}/${binRes.status} loading hydro raster`);
    }

    const meta = await metaRes.json();
    let rawBytes: Uint8Array;
    if (binRes.body && typeof DecompressionStream !== 'undefined') {
      const ds = new DecompressionStream('gzip');
      const decompressedStream = binRes.body.pipeThrough(ds);
      const ab = await new Response(decompressedStream).arrayBuffer();
      rawBytes = new Uint8Array(ab);
    } else {
      const ab = await binRes.arrayBuffer();
      rawBytes = new Uint8Array(ab);
    }

    const view = new DataView(rawBytes.buffer, rawBytes.byteOffset, rawBytes.byteLength);
    const magic = String.fromCharCode(rawBytes[0], rawBytes[1], rawBytes[2], rawBytes[3]);
    if (magic !== 'FVMH') {
      throw new Error(`Invalid hydro binary magic: ${magic}`);
    }

    const rows = view.getUint16(6, true);
    const cols = view.getUint16(8, true);
    const totalCells = rows * cols;

    let offset = 12;
    const copyInt16 = (count: number): Int16Array => {
      const out = new Int16Array(count);
      const byteSlice = new Int16Array(rawBytes.buffer, rawBytes.byteOffset + offset, count);
      out.set(byteSlice);
      offset += count * 2;
      return out;
    };
    const copyUint8 = (count: number): Uint8Array => {
      const out = new Uint8Array(count);
      out.set(rawBytes.subarray(offset, offset + count));
      offset += count;
      return out;
    };

    const demDm = copyInt16(totalCells);
    const spillRiseDm = copyInt16(totalCells);
    const valleyBaseWseDm = copyInt16(totalCells);
    const flagsStation = copyUint8(totalCells);
    const arrivalQ = copyUint8(totalCells);
    const flowDir = copyUint8(totalCells);

    let pluvialCapDm: Uint8Array | null = null;
    if (offset + totalCells <= rawBytes.byteLength) {
      pluvialCapDm = copyUint8(totalCells);
    } else {
      pluvialCapDm = new Uint8Array(totalCells);
    }

    // Build activeIndices + staticRGBA inside worker
    const activeTemp = new Uint32Array(totalCells);
    let activeCount = 0;
    const staticRGBA = new Uint8Array(totalCells * 4);

    for (let i = 0; i < totalCells; i++) {
      const flags = flagsStation[i];
      const seedType = (flags >> 4) & 0x03;
      const spill = spillRiseDm[i];
      const pluvCap = pluvialCapDm[i];

      const isActive =
        seedType === 1 ||
        seedType === 2 ||
        (seedType === 0 && (spill < UNREACHABLE_DM || pluvCap > 0));
      if (isActive) {
        activeTemp[activeCount++] = i;
      }

      const packedDem = Math.max(0, Math.min(65535, demDm[i] + PACK_OFFSET_DM));
      const base4 = i * 4;
      staticRGBA[base4] = packedDem & 0xff;
      staticRGBA[base4 + 1] = (packedDem >> 8) & 0xff;
      staticRGBA[base4 + 2] =
        seedType === 3
          ? 0
          : seedType === 1 || seedType === 2
            ? 255
            : spill < UNREACHABLE_DM
              ? 128
              : pluvCap > 0
                ? 140
                : 32;
      staticRGBA[base4 + 3] = flowDir[i];
    }

    const activeIndices = activeTemp.slice(0, activeCount);

    const transfers: Transferable[] = [
      demDm.buffer,
      spillRiseDm.buffer,
      valleyBaseWseDm.buffer,
      flagsStation.buffer,
      arrivalQ.buffer,
      flowDir.buffer,
      pluvialCapDm.buffer,
      activeIndices.buffer,
      staticRGBA.buffer,
    ];

    (self as unknown as Worker).postMessage(
      {
        id,
        ok: true,
        meta,
        rows,
        cols,
        totalCells,
        demBuffer: demDm.buffer,
        spillBuffer: spillRiseDm.buffer,
        valleyBuffer: valleyBaseWseDm.buffer,
        flagsBuffer: flagsStation.buffer,
        arrivalBuffer: arrivalQ.buffer,
        flowDirBuffer: flowDir.buffer,
        pluvialBuffer: pluvialCapDm.buffer,
        activeIndicesBuffer: activeIndices.buffer,
        staticRGBABuffer: staticRGBA.buffer,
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

/**
 * src/services/hydroFloodSpreadEngine.ts
 * Động Cơ Mô Phỏng Thủy Lực Kết Nối Địa Hình (Connected Priority-Flood Engine)
 *
 * Phân tách rạch ròi Tầng Thủy Lực (Hydraulic Core) khỏi Tầng Hoạt Ảnh WebGL:
 * 1. Nạp lưới Raster Thủy Văn ~92m (fvm_hydro_raster_90m.bin.gz) đã tiền xử lý 2-Pass:
 *    - Pass 1: HAND Drainage Surface (Nobre et al. 2011)
 *    - Pass 2: Connected Priority-Flood 8-hướng từ lòng sông RiverATLAS & hồ chứa LakeATLAS
 * 2. Bảo đảm nước luôn xuất phát từ sông, hồ, đầm phá và lan theo địa hình thấp nối thông.
 *    Tuyệt đối không tự mọc vũng nước ở vùng cô lập sau đê/đồi hoặc trên núi cao.
 * 3. Cập nhật gia tăng (Active Floodplain Cells + Dirty Bounding Box) không cần tải lại bản đồ.
 * 4. Xuất dữ liệu trực tiếp sang GPU Texture RGBA8 (16-bit decimet WSE & DEM) cho WebGL Shader.
 */

import { OfflineCacheService } from '../data/cache/offlineCache';
import { aiFloodInferenceService } from './aiFloodInferenceService';
import { HistoricalReplayEngine } from '../models/simulation/historicalReplayEngine';
import type { CustomLakeFeature, CustomRiverFeature } from '../types/riverEditor.types';
import {
  COMPASS_SECTORS_8,
  degreesToCompassSector,
  type DirectionSectorRisk,
  type InspectionRadiusMeters,
  type NearbyFloodSummary,
} from '../types/location.types';

export interface HydroRasterBounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface HydroRasterMeta {
  title: string;
  version: number;
  format: string;
  bounds: HydroRasterBounds;
  dimensions: {
    rows: number;
    cols: number;
    cellWidth: number;
    cellHeight: number;
    cellMeters: number;
    totalPoints: number;
  };
  stats: {
    riverSeedCells: number;
    lakeSeedCells: number;
    oceanCells: number;
    connectedFloodplainCells: number;
    pluvialPondingCells?: number;
    maxSpillRiseMeters: number;
    binaryRawBytes: number;
    binaryGzipBytes: number;
  };
  stations: Array<{ index: number; id: string; lon: number; lat: number }>;
}

export interface FloodScenarioParams {
  rainfallMultiplier?: number;
  reservoirAdjustments?: Record<string, number>;
  externalBias_m?: number;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  hasFlood?: boolean;
  /** Bật chế độ ngập úng trũng kín do nước mưa lắng đọng (Pluvial Depression Ponding) */
  pluvialPonding?: boolean;
  /** ID trận lũ lịch sử (damrey_2017 | toraji_2018 | flood_2025) để áp đường cong dâng-đỉnh-rút thực tế */
  historicalEventId?: string;
  /** Phân biệt nhẹ sắc độ vùng tụ mưa trũng kín trên shader 3D */
  distinguishPluvialColor?: boolean;
  /** Mực nước triều cường ven biển từ Open-Meteo Marine API (sea_level_height_msl, đơn vị m) */
  coastalTideOffset_m?: number;
  /** Mực nước Dâng phẳng trực tiếp (WSE, m) cho chế độ mô phỏng Dâng phẳng làm chính */
  planarWaterLevel_m?: number;
  /** Bật/tắt lọc nối thông thủy lực 2-Pass cho Dâng phẳng (mặc định: true) */
  enforceConnectivity?: boolean;
  /** Ngưỡng dâng đối chứng HAND h_ref (m) để kiểm tra đúng/sai với Dâng phẳng */
  handCrossCheckRise_m?: number;
}

export type PlanarHandAgreementStatus =
  | 'agree_flooded'
  | 'agree_dry'
  | 'planar_only_fp_risk'
  | 'hand_only_fn_slope';

export interface PlanarVsHandCrossCheckResult {
  planarWseM: number;
  planarDepthM: number;
  planarFlooded: boolean;
  enforceConnectivity: boolean;
  handM: number;
  handThresholdM: number;
  handFlooded: boolean;
  agreementStatus: PlanarHandAgreementStatus;
  agreementLabelVi: string;
  explanationVi: string;
}

export interface ConnectedPointFloodResult {
  lon: number;
  lat: number;
  isInside: boolean;
  isOcean: boolean;
  isSeedWaterBody: boolean;
  seedType: 'land' | 'river' | 'lake' | 'ocean';
  isHydrologicallyConnected: boolean;
  isFlooded: boolean;
  demElevation_m: number;
  valleyBaseWse_m: number;
  spillThresholdRise_m: number;
  wse_m: number;
  depth_m: number;
  arrivalHours: number;
  flowDirectionDeg: number;
  flowVelocity_mps: number;
  stationId: string;
}

export interface DirtyRect {
  minRow: number;
  maxRow: number;
  minCol: number;
  maxCol: number;
}

export interface FloodFieldUpdateStats {
  timelineHour: number;
  floodedLandCells: number;
  floodedAreaHa: number;
  maxDepth_m: number;
  meanRise_m: number;
  computeDurationMs: number;
  dirtyRect: DirtyRect | null;
}

const UNREACHABLE_DM = 32767;
const PACK_OFFSET_DM = 5000; // Cho phép mã hóa cao độ / độ sâu có dấu từ -500.0m đến +6053.5m trong uint16 (bước 0.1m)
export const HYDRO_BLOCK_SIZE = 16;

const STATION_IDS = [
  'KH-TV-01',
  'KH-TV-02',
  'KH-TV-03',
  'KH-TV-04',
  'KH-TV-05',
  'KH-TV-06',
  'KH-TV-07',
  'NT-TV-01',
  'NT-TV-02',
  'NT-TV-03',
  'NT-TV-04',
  'NT-TV-05',
] as const;

export class HydroFloodSpreadEngine {
  private static instance: HydroFloodSpreadEngine | null = null;

  private loaded = false;
  private loadingPromise: Promise<void> | null = null;

  private meta: HydroRasterMeta | null = null;
  private rows = 0;
  private cols = 0;
  private totalCells = 0;
  private west = 0;
  private north = 0;
  private east = 0;
  private south = 0;
  private invCellWidth = 0;
  private invCellHeight = 0;
  private cellAreaHa = 0.86;

  // Raster gốc (Little-Endian TypedArrays)
  private demDm: Int16Array | null = null;
  private spillRiseDm: Int16Array | null = null;
  private valleyBaseWseDm: Int16Array | null = null;
  private flagsStation: Uint8Array | null = null; // bits 0..3: station, 4..5: seedType, 6: isEstuary
  private arrivalQ: Uint8Array | null = null;     // 5 phút/đơn vị, 255 = unreachable
  private flowDir: Uint8Array | null = null;      // 0..254 độ, 255 = static
  private pluvialCapDm: Uint8Array | null = null; // Dung tích tụ mưa trũng kín (decimet 0..250)

  // Danh sách chỉ số các ô hoạt động (hạt giống sông/hồ + vùng trũng có kết nối) -> bỏ qua 85%+ vùng núi & biển
  private activeIndices: Uint32Array | null = null;

  // Trạng thái trường mực nước tức thời
  private currentWseDm: Int16Array | null = null;
  private currentDepthDm: Uint16Array | null = null;
  private staticTexRGBA: Uint8Array | null = null;
  private dynamicTexRGBA: Uint8Array | null = null;

  // Bộ đệm khung giờ đã tính trước (0h..72h) để tua Timeline/Lũ lịch sử đạt O(1) memcpy
  private frameCache = new Map<
    string,
    {
      dynamicRGBA: Uint8Array;
      blockWetCounts: Uint16Array | null;
      stats: FloodFieldUpdateStats;
    }
  >();
  private precomputeAbortToken = 0;
  private lastFrameFromCache = false;
  private readonly scratchCell = { wseDm: 0, signedDepthDm: 0, depthDm: 0, wetByte: 0, styleByte: 0 };

  // Khung bao cập nhật GPU gần nhất & đếm ô ướt theo block 16x16 để GPU bỏ qua vùng khô
  private lastDirtyRect: DirtyRect | null = null;
  private prevWetState: Uint8Array | null = null;
  private blockRows = 0;
  private blockCols = 0;
  private blockWetCounts: Uint16Array | null = null;
  private wetBlocksVersion = 0;
  private lastSignature = '';
  private lastStats: FloodFieldUpdateStats | null = null;

  public static getInstance(): HydroFloodSpreadEngine {
    if (!HydroFloodSpreadEngine.instance) {
      HydroFloodSpreadEngine.instance = new HydroFloodSpreadEngine();
    }
    return HydroFloodSpreadEngine.instance;
  }

  public isLoaded(): boolean {
    return this.loaded;
  }

  public getMeta(): HydroRasterMeta | null {
    return this.meta;
  }

  public getBounds(): HydroRasterBounds | null {
    return this.meta ? this.meta.bounds : null;
  }

  public getDimensions(): { rows: number; cols: number; bounds: HydroRasterBounds | null } {
    return {
      rows: this.rows,
      cols: this.cols,
      bounds: this.meta ? this.meta.bounds : null,
    };
  }

  public getStaticTextureRGBA(): Uint8Array | null {
    return this.staticTexRGBA;
  }

  public getDynamicTextureRGBA(): Uint8Array | null {
    return this.dynamicTexRGBA;
  }

  public getLastStats(): FloodFieldUpdateStats | null {
    return this.lastStats;
  }

  public getBlockWetInfo(): { blockRows: number; blockCols: number; blockWetCounts: Uint16Array | null; version: number } {
    return {
      blockRows: this.blockRows,
      blockCols: this.blockCols,
      blockWetCounts: this.blockWetCounts,
      version: this.wetBlocksVersion,
    };
  }

  /**
   * Nạp dữ liệu raster thủy văn từ mạng (Browser + IndexedDB Cache) hoặc từ Buffer (Node.js)
   */
  public async ensureLoaded(): Promise<void> {
    if (this.loaded) return;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = this.loadInternal().finally(() => {
      this.loadingPromise = null;
    });
    return this.loadingPromise;
  }

  private async loadInternal(): Promise<void> {
    // Hỗ trợ môi trường Node.js (Scripts / Tests) — ẩn tên module khỏi static analyzer của Vite
    if (typeof window === 'undefined') {
      const nodeFs = 'fs';
      const nodePath = 'path';
      const nodeZlib = 'zlib';
      const fs = await import(/* @vite-ignore */ nodeFs);
      const path = await import(/* @vite-ignore */ nodePath);
      const zlib = await import(/* @vite-ignore */ nodeZlib);
      const metaPath = path.resolve(process.cwd(), 'public/data/hydro/fvm_hydro_raster_meta.json');
      const binPath = path.resolve(process.cwd(), 'public/data/hydro/fvm_hydro_raster_90m.bin.gz');
      if (!fs.existsSync(metaPath) || !fs.existsSync(binPath)) {
        throw new Error('Không tìm thấy tệp fvm_hydro_raster_90m.bin.gz / meta.json');
      }
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')) as HydroRasterMeta;
      const gzBuf = fs.readFileSync(binPath);
      const rawBuf = zlib.gunzipSync(gzBuf);
      const ab = rawBuf.buffer.slice(rawBuf.byteOffset, rawBuf.byteOffset + rawBuf.byteLength);
      this.initializeFromBinaryBuffer(ab, meta);
      return;
    }

    // Môi trường Trình duyệt WebGL: ưu tiên giải nén + dựng activeIndices trong Web Worker (0-copy Transferable)
    if (typeof Worker !== 'undefined') {
      try {
        const metaUrl = new URL('/data/hydro/fvm_hydro_raster_meta.json', window.location.origin).toString();
        const binUrl = new URL('/data/hydro/fvm_hydro_raster_90m.bin.gz', window.location.origin).toString();
        const payload = await new Promise<any>((resolve, reject) => {
          const worker = new Worker(new URL('../workers/hydroDecode.worker.ts', import.meta.url), {
            type: 'module',
          });
          const reqId = 1;
          worker.onmessage = (ev: MessageEvent<any>) => {
            if (ev.data?.id !== reqId) return;
            worker.terminate();
            if (ev.data.ok) resolve(ev.data);
            else reject(new Error(ev.data?.error || 'Hydro worker decode failed'));
          };
          worker.onerror = (err) => {
            worker.terminate();
            reject(err);
          };
          worker.postMessage({ id: reqId, metaUrl, binUrl });
        });

        this.initializeFromWorkerBuffers(payload);
        return;
      } catch (workerErr) {
        console.warn('[HydroFloodSpreadEngine] Worker fallback sang main thread:', workerErr);
      }
    }

    // Fallback: Dùng Cache IndexedDB + DecompressionStream trên main thread
    const meta = await OfflineCacheService.getOrFetch<HydroRasterMeta>(
      'fvm_hydro_raster_meta_v4',
      async () => {
        const res = await fetch('/data/hydro/fvm_hydro_raster_meta.json');
        if (!res.ok) throw new Error(`HTTP ${res.status} loading hydro raster meta`);
        return res.json();
      },
      7 * 24 * 60 * 60 * 1000
    );

    const rawArrayBuffer = await OfflineCacheService.getOrFetch<ArrayBuffer>(
      'fvm_hydro_raster_bin_v4',
      async () => {
        const res = await fetch('/data/hydro/fvm_hydro_raster_90m.bin.gz');
        if (!res.ok) throw new Error(`HTTP ${res.status} loading hydro raster bin`);
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        // Nếu server (như Vite) gắn Content-Encoding: gzip, trình duyệt đã giải nén sẵn thành "FVMH"
        if (bytes.length >= 4 && bytes[0] === 0x46 && bytes[1] === 0x56 && bytes[2] === 0x4d && bytes[3] === 0x48) {
          return buf;
        }
        // Nếu vẫn còn nén gzip (magic 0x1f 0x8b) thì tự giải nén bằng DecompressionStream
        if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream !== 'undefined') {
          const ds = new DecompressionStream('gzip');
          const decompressedStream = new Blob([buf]).stream().pipeThrough(ds);
          return new Response(decompressedStream).arrayBuffer();
        }
        return buf;
      },
      7 * 24 * 60 * 60 * 1000
    );

    try {
      this.initializeFromBinaryBuffer(rawArrayBuffer, meta);
    } catch (err) {
      // Nếu cache cũ bị lỗi định dạng thì xóa cache và tải lại 1 lần
      await OfflineCacheService.delete('fvm_hydro_raster_bin_v4').catch(() => {});
      await OfflineCacheService.delete('fvm_hydro_raster_meta_v4').catch(() => {});
      throw err;
    }
  }

  /**
   * Khởi tạo trực tiếp từ ArrayBuffer nhị phân FVMH_v1 / FVMH_v2 (cũng dùng cho test dữ liệu giả lập)
   */
  public initializeFromBinaryBuffer(buffer: ArrayBuffer, meta: HydroRasterMeta): void {
    const view = new DataView(buffer);
    const magic = String.fromCharCode(
      view.getUint8(0),
      view.getUint8(1),
      view.getUint8(2),
      view.getUint8(3)
    );
    if (magic !== 'FVMH') {
      throw new Error(`Định dạng raster thủy lực không hợp lệ: ${magic}`);
    }

    const version = view.getUint16(4, true);
    const rows = view.getUint16(6, true);
    const cols = view.getUint16(8, true);
    const n = rows * cols;

    let offset = 12;
    const demDm = new Int16Array(buffer, offset, n);
    offset += n * 2;
    const spillRiseDm = new Int16Array(buffer, offset, n);
    offset += n * 2;
    const valleyBaseWseDm = new Int16Array(buffer, offset, n);
    offset += n * 2;
    const flagsStation = new Uint8Array(buffer, offset, n);
    offset += n;
    const arrivalQ = new Uint8Array(buffer, offset, n);
    offset += n;
    const flowDir = new Uint8Array(buffer, offset, n);
    offset += n;
    const pluvialCapDm =
      version >= 2 && buffer.byteLength >= offset + n
        ? new Uint8Array(buffer, offset, n)
        : new Uint8Array(n);

    this.initializeFromArrays(meta, {
      demDm: new Int16Array(demDm),
      spillRiseDm: new Int16Array(spillRiseDm),
      valleyBaseWseDm: new Int16Array(valleyBaseWseDm),
      flagsStation: new Uint8Array(flagsStation),
      arrivalQ: new Uint8Array(arrivalQ),
      flowDir: new Uint8Array(flowDir),
      pluvialCapDm: new Uint8Array(pluvialCapDm),
    });
  }

  /**
   * Khởi tạo trực tiếp từ các mảng TypedArray (tiện lợi cho cả unit test kiểm chứng chống ngập cô lập)
   */
  public initializeFromArrays(
    meta: HydroRasterMeta,
    arrays: {
      demDm: Int16Array;
      spillRiseDm: Int16Array;
      valleyBaseWseDm: Int16Array;
      flagsStation: Uint8Array;
      arrivalQ: Uint8Array;
      flowDir: Uint8Array;
      pluvialCapDm?: Uint8Array;
    }
  ): void {
    this.meta = meta;
    this.rows = meta.dimensions.rows;
    this.cols = meta.dimensions.cols;
    this.totalCells = this.rows * this.cols;
    this.west = meta.bounds.west;
    this.north = meta.bounds.north;
    this.east = meta.bounds.east;
    this.south = meta.bounds.south;
    this.invCellWidth = 1.0 / meta.dimensions.cellWidth;
    this.invCellHeight = 1.0 / meta.dimensions.cellHeight;
    this.cellAreaHa = (meta.dimensions.cellMeters * meta.dimensions.cellMeters) / 10000.0;

    this.demDm = arrays.demDm;
    this.spillRiseDm = arrays.spillRiseDm;
    this.valleyBaseWseDm = arrays.valleyBaseWseDm;
    this.flagsStation = arrays.flagsStation;
    this.arrivalQ = arrays.arrivalQ;
    this.flowDir = arrays.flowDir;
    this.pluvialCapDm = arrays.pluvialCapDm ?? new Uint8Array(this.totalCells);

    this.rebuildActiveIndexAndStaticTexture();
    this.loaded = true;

    // Tính ngay trạng thái nền T0 (0h)
    this.updateFloodField(0, {});
  }

  /**
   * Khởi tạo trực tiếp từ các buffer đã giải nén & đóng gói trong Web Worker (0-copy)
   */
  public initializeFromWorkerBuffers(payload: {
    meta: HydroRasterMeta;
    demBuffer: ArrayBuffer;
    spillBuffer: ArrayBuffer;
    valleyBuffer: ArrayBuffer;
    flagsBuffer: ArrayBuffer;
    arrivalBuffer: ArrayBuffer;
    flowDirBuffer: ArrayBuffer;
    pluvialBuffer: ArrayBuffer;
    activeIndicesBuffer: ArrayBuffer;
    staticRGBABuffer: ArrayBuffer;
  }): void {
    const meta = payload.meta;
    this.meta = meta;
    this.rows = meta.dimensions.rows;
    this.cols = meta.dimensions.cols;
    this.totalCells = this.rows * this.cols;
    this.west = meta.bounds.west;
    this.north = meta.bounds.north;
    this.east = meta.bounds.east;
    this.south = meta.bounds.south;
    this.invCellWidth = 1.0 / meta.dimensions.cellWidth;
    this.invCellHeight = 1.0 / meta.dimensions.cellHeight;
    this.cellAreaHa = (meta.dimensions.cellMeters * meta.dimensions.cellMeters) / 10000.0;

    this.demDm = new Int16Array(payload.demBuffer);
    this.spillRiseDm = new Int16Array(payload.spillBuffer);
    this.valleyBaseWseDm = new Int16Array(payload.valleyBuffer);
    this.flagsStation = new Uint8Array(payload.flagsBuffer);
    this.arrivalQ = new Uint8Array(payload.arrivalBuffer);
    this.flowDir = new Uint8Array(payload.flowDirBuffer);
    this.pluvialCapDm = new Uint8Array(payload.pluvialBuffer);
    this.activeIndices = new Uint32Array(payload.activeIndicesBuffer);
    this.staticTexRGBA = new Uint8Array(payload.staticRGBABuffer);

    const n = this.totalCells;
    const dynamicRGBA = new Uint8Array(n * 4);
    const dryDepthPacked = PACK_OFFSET_DM - 4;
    const dryLo = dryDepthPacked & 0xff;
    const dryHi = (dryDepthPacked >> 8) & 0xff;
    for (let i = 0; i < n; i++) {
      const b = i * 4;
      dynamicRGBA[b] = dryLo;
      dynamicRGBA[b + 1] = dryHi;
    }

    this.dynamicTexRGBA = dynamicRGBA;
    this.currentWseDm = new Int16Array(n);
    this.currentDepthDm = new Uint16Array(n);
    this.prevWetState = new Uint8Array(n);
    this.blockRows = Math.ceil(this.rows / HYDRO_BLOCK_SIZE);
    this.blockCols = Math.ceil(this.cols / HYDRO_BLOCK_SIZE);
    this.blockWetCounts = new Uint16Array(this.blockRows * this.blockCols);
    this.wetBlocksVersion++;
    this.lastSignature = '';
    this.frameCache.clear();
    this.loaded = true;
    this.updateFloodField(0, {});
  }

  /**
   * Tính trước (precompute) các khung giờ nguyên 0h..72h theo từng nhịp rảnh để tua lũ mượt mà
   */
  public precomputeHistoricalFrames(eventId: string, distinguishPluvialColor = false): void {
    if (!this.loaded || typeof window === 'undefined') return;
    const token = ++this.precomputeAbortToken;
    const scenarioBase: FloodScenarioParams = {
      rainfallMultiplier: 1.0,
      reservoirAdjustments: {},
      externalBias_m: 0.0,
      hasFlood: true,
      pluvialPonding: true,
      historicalEventId: eventId,
      distinguishPluvialColor,
    };

    // Chỉ tính trước 6 mốc giờ chính [6, 12, 24, 36, 48, 60] với độ trễ khởi động 1,5 giây để không gây giật khi vừa chọn trận lũ
    const hoursToBuild = [6, 12, 24, 36, 48, 60].filter((h) => !this.frameCache.has(this.buildFieldSignature(h, scenarioBase)));
    if (hoursToBuild.length === 0) return;

    let cursor = 0;
    const step = () => {
      if (token !== this.precomputeAbortToken || cursor >= hoursToBuild.length) return;
      const h = hoursToBuild[cursor++];
      const sig = this.buildFieldSignature(h, scenarioBase);
      if (!this.frameCache.has(sig)) {
        this.computeSnapshotIntoCache(sig, h, scenarioBase);
      }
      if (cursor < hoursToBuild.length) {
        if (typeof (window as any).requestIdleCallback === 'function') {
          (window as any).requestIdleCallback(step, { timeout: 600 });
        } else {
          window.setTimeout(step, 160);
        }
      }
    };
    window.setTimeout(step, 1500);
  }

  private buildFieldSignature(timelineHour: number, scenario: FloodScenarioParams = {}): string {
    return `${timelineHour.toFixed(2)}|${(scenario.rainfallMultiplier ?? 1).toFixed(2)}|${JSON.stringify(scenario.reservoirAdjustments ?? {})}|${(scenario.externalBias_m ?? 0).toFixed(2)}|${(scenario.coastalTideOffset_m ?? 0).toFixed(2)}|${scenario.planarWaterLevel_m !== undefined ? scenario.planarWaterLevel_m.toFixed(2) : 'auto'}|${scenario.enforceConnectivity === false ? 'C0' : 'C1'}|${scenario.floodScenario ?? 'all'}|${scenario.hasFlood === false ? '0' : '1'}|${scenario.pluvialPonding ? 'P1' : 'P0'}|${scenario.historicalEventId ?? ''}|${scenario.distinguishPluvialColor ? 'D1' : 'D0'}`;
  }

  private computeSnapshotIntoCache(sig: string, timelineHour: number, scenario: FloodScenarioParams): void {
    if (!this.activeIndices || !this.flagsStation || !this.blockWetCounts || !this.dynamicTexRGBA) return;
    const snapRGBA = new Uint8Array(this.dynamicTexRGBA.length);
    const dryDepthPacked = PACK_OFFSET_DM - 4;
    const dryLo = dryDepthPacked & 0xff;
    const dryHi = (dryDepthPacked >> 8) & 0xff;
    for (let i = 0; i < this.totalCells; i++) {
      const b = i * 4;
      snapRGBA[b] = dryLo;
      snapRGBA[b + 1] = dryHi;
    }
    const snapWet = new Uint16Array(this.blockWetCounts.length);
    const stationRises = this.computeStationRisesMeters(timelineHour, scenario);
    const seaSurgeM = (scenario.externalBias_m ?? 0) + (scenario.coastalTideOffset_m ?? 0);
    const planarWseM = scenario.planarWaterLevel_m !== undefined ? scenario.planarWaterLevel_m : null;
    const enforceConn = scenario.enforceConnectivity !== false;
    const isStatic = planarWseM === null && (timelineHour <= 0 || timelineHour >= 72 || scenario.hasFlood === false);
    const pluvialFactor = this.computePluvialFactor(timelineHour, scenario);
    const distinguishPluvial = Boolean(scenario.distinguishPluvialColor);

    const active = this.activeIndices;
    const cols = this.cols;
    const bCols = this.blockCols;
    let floodedLandCells = 0;
    let maxDepthDm = 0;
    let sumRise = 0;
    for (let s = 0; s < 12; s++) sumRise += stationRises[s];

    const out = this.scratchCell;
    for (let k = 0; k < active.length; k++) {
      const idx = active[k];
      const seedType = (this.flagsStation[idx] >> 4) & 0x03;
      this.computeCellFloodStateInto(
        idx,
        timelineHour,
        isStatic,
        stationRises,
        seaSurgeM,
        pluvialFactor,
        distinguishPluvial,
        out,
        planarWseM,
        enforceConn
      );
      const { signedDepthDm, depthDm, wetByte, styleByte } = out;
      if (seedType === 0 && depthDm > 0) {
        floodedLandCells++;
        if (depthDm > maxDepthDm) maxDepthDm = depthDm;
      }
      if (wetByte > 0) {
        const r = (idx / cols) | 0;
        const c = idx - r * cols;
        snapWet[((r / HYDRO_BLOCK_SIZE) | 0) * bCols + ((c / HYDRO_BLOCK_SIZE) | 0)]++;
      }
      const packedSignedDepth = Math.max(0, Math.min(65535, signedDepthDm + PACK_OFFSET_DM));
      const b = idx * 4;
      snapRGBA[b] = packedSignedDepth & 0xff;
      snapRGBA[b + 1] = (packedSignedDepth >> 8) & 0xff;
      snapRGBA[b + 2] = wetByte;
      snapRGBA[b + 3] = styleByte;
    }

    if (this.frameCache.size >= 40) {
      const firstKey = this.frameCache.keys().next().value;
      if (firstKey) this.frameCache.delete(firstKey);
    }
    this.frameCache.set(sig, {
      dynamicRGBA: snapRGBA,
      blockWetCounts: snapWet,
      stats: {
        timelineHour,
        floodedLandCells,
        floodedAreaHa: Math.round(floodedLandCells * this.cellAreaHa),
        maxDepth_m: Math.round(maxDepthDm) / 10,
        meanRise_m: Math.round((sumRise / 12) * 100) / 100,
        computeDurationMs: 0.1,
        dirtyRect: null,
      },
    });
  }

  private rebuildActiveIndexAndStaticTexture(): void {
    if (!this.demDm || !this.spillRiseDm || !this.flagsStation || !this.flowDir) return;
    const n = this.totalCells;

    // Đếm các ô hoạt động (hạt giống sông/hồ hoặc vùng đồng bằng có kết nối thủy văn)
    const activeList: number[] = [];
    const staticRGBA = new Uint8Array(n * 4);
    const dynamicRGBA = new Uint8Array(n * 4);

    // Khởi tạo dynamicRGBA với độ sâu có dấu mặc định = -4 dm (-0.4m) để giữ sắc nét sông hẹp qua B-Spline
    const dryDepthPacked = PACK_OFFSET_DM - 4;
    const dryLo = dryDepthPacked & 0xff;
    const dryHi = (dryDepthPacked >> 8) & 0xff;

    for (let i = 0; i < n; i++) {
      const flags = this.flagsStation[i];
      const seedType = (flags >> 4) & 0x03;
      const spill = this.spillRiseDm[i];
      const pluvCap = this.pluvialCapDm ? this.pluvialCapDm[i] : 0;

      if (seedType === 1 || seedType === 2 || (seedType === 0 && (spill < UNREACHABLE_DM || pluvCap > 0))) {
        activeList.push(i);
      }

      // Đóng gói DEM 16-bit vào kênh R, G của staticRGBA
      const demPacked = Math.max(0, Math.min(65535, this.demDm[i] + PACK_OFFSET_DM));
      const baseIdx = i * 4;
      staticRGBA[baseIdx] = demPacked & 0xff;
      staticRGBA[baseIdx + 1] = (demPacked >> 8) & 0xff;
      staticRGBA[baseIdx + 2] =
        seedType === 3
          ? 0
          : seedType === 1 || seedType === 2
            ? 255
            : spill < UNREACHABLE_DM
              ? 128
              : pluvCap > 0
                ? 140
                : 32;
      staticRGBA[baseIdx + 3] = this.flowDir[i];

      // Kênh R, G của dynamicRGBA lưu trực tiếp signedDepthDm = (WSE - DEM) để shader chỉ cần lấy mẫu 1 texture
      dynamicRGBA[baseIdx] = dryLo;
      dynamicRGBA[baseIdx + 1] = dryHi;
      dynamicRGBA[baseIdx + 2] = 0;
      dynamicRGBA[baseIdx + 3] = 0;
    }

    this.activeIndices = new Uint32Array(activeList);
    this.staticTexRGBA = staticRGBA;
    this.dynamicTexRGBA = dynamicRGBA;
    this.currentWseDm = new Int16Array(n);
    this.currentDepthDm = new Uint16Array(n);
    this.prevWetState = new Uint8Array(n);
    this.blockRows = Math.ceil(this.rows / HYDRO_BLOCK_SIZE);
    this.blockCols = Math.ceil(this.cols / HYDRO_BLOCK_SIZE);
    this.blockWetCounts = new Uint16Array(this.blockRows * this.blockCols);
    this.wetBlocksVersion++;
    this.lastSignature = '';
  }

  private baselinePeakDeltas: Float32Array | null = null;

  private getBaselinePeakDeltas(): Float32Array {
    if (this.baselinePeakDeltas) return this.baselinePeakDeltas;
    const baseRes = aiFloodInferenceService.inferCustomScenario(1.0, {}, 0);
    const deltas = new Float32Array(12);
    for (let i = 0; i < 12; i++) {
      const stPred = baseRes.stations[STATION_IDS[i]];
      deltas[i] = stPred ? Math.max(0.2, stPred.peakForecastLevel_m - stPred.currentLevel_m) : 5.0;
    }
    this.baselinePeakDeltas = deltas;
    return deltas;
  }

  /**
   * Tính độ dâng nước theo từng trạm thủy văn dựa trên Timeline Hour & Kịch bản What-If / RP
   * Tách biệt hoàn toàn khỏi hiệu ứng hình ảnh GPU.
   */
  public computeStationRisesMeters(
    timelineHour: number,
    scenario: FloodScenarioParams = {}
  ): Float32Array {
    const rises = new Float32Array(12);
    const rainMult = scenario.rainfallMultiplier ?? 1.0;
    const resAdj = scenario.reservoirAdjustments ?? {};
    const extBias = scenario.externalBias_m ?? 0.0;
    const rpScenario = scenario.floodScenario ?? 'all';

    // Nếu chọn kịch bản chu kỳ lặp cố định (khi ở chế độ bản đồ nguy cơ)
    if (rpScenario !== 'all' && timelineHour === 0) {
      const rpRise = rpScenario === 'RP100' ? 4.4 : rpScenario === 'RP50' ? 3.2 : 2.1;
      rises.fill(rpRise);
      return rises;
    }

    // Nếu không có lũ (chế độ thực tế an toàn / tạnh ráo), giữ nguyên mực nước bình thường
    if (scenario.hasFlood === false) {
      return rises;
    }

    // Trạng thái tĩnh (<= 0h hoặc >= 72h): nước thu trọn vào lòng sông/hồ
    if (timelineHour <= 0 || timelineHour >= 72) {
      return rises;
    }

    // Nếu đang phát lại một trận lũ lịch sử (2017 / 2018 / 2025)
    if (scenario.historicalEventId) {
      const curve = HistoricalReplayEngine.getInstance().getHydrologyCurvesAtHour(
        timelineHour,
        scenario.historicalEventId
      );
      const peakRiverBaseM = 4.25;
      const baseRise = peakRiverBaseM * curve.riverRiseFactor * rainMult;
      for (let i = 0; i < 12; i++) {
        const stId = STATION_IDS[i];
        let regionWeight = 1.0;
        if (scenario.historicalEventId === 'toraji_2018' && stId.startsWith('NT-')) {
          regionWeight = 0.55;
        } else if (scenario.historicalEventId === 'flood_2025' && (stId === 'KH-TV-02' || stId.startsWith('NT-'))) {
          regionWeight = 1.15;
        }
        rises[i] = Math.max(0, baseRise * regionWeight + extBias * 0.45);
      }
      return rises;
    }

    // Đường cong dâng/rút theo thời gian (khớp với AITemporalFloodEngine)
    let baseCurveRise = 0;
    if (timelineHour <= 1) {
      baseCurveRise = 0.35 * timelineHour;
    } else if (timelineHour <= 3) {
      baseCurveRise = 0.35 + ((timelineHour - 1) / 2) * 0.50;
    } else if (timelineHour <= 6) {
      baseCurveRise = 0.85 + ((timelineHour - 3) / 3) * 0.80;
    } else if (timelineHour <= 12) {
      baseCurveRise = 1.65 + ((timelineHour - 6) / 6) * 1.10;
    } else if (timelineHour <= 24) {
      baseCurveRise = 2.75 + ((timelineHour - 12) / 12) * 1.45;
    } else if (timelineHour <= 36) {
      baseCurveRise = 4.20 - ((timelineHour - 24) / 12) * 0.90;
    } else if (timelineHour <= 48) {
      baseCurveRise = 3.30 - ((timelineHour - 36) / 12) * 1.40;
    } else {
      baseCurveRise = Math.max(0, 1.90 - ((timelineHour - 48) / 24) * 1.90);
    }

    // Chạy mô hình suy luận AI 12 trạm cho kịch bản What-If & chuẩn hóa theo ngưỡng nền của từng trạm
    // (Tránh khuếch đại quá mức khi rain=1.0, bảo đảm dâng thực tế ~4.2m ở đỉnh lũ chuẩn)
    const aiRes = aiFloodInferenceService.inferCustomScenario(rainMult, resAdj, extBias);
    const baseDeltas = this.getBaselinePeakDeltas();

    for (let i = 0; i < 12; i++) {
      const stId = STATION_IDS[i];
      const stPred = aiRes.stations[stId];
      if (!stPred) {
        rises[i] = Math.max(0, baseCurveRise * rainMult + extBias * 0.5);
        continue;
      }
      const peakDelta = Math.max(0.2, stPred.peakForecastLevel_m - stPred.currentLevel_m);
      const localMultiplier = Math.max(0.35, Math.min(2.0, peakDelta / baseDeltas[i]));
      const reservoirWaveWeight = timelineHour >= 6 && timelineHour <= 48 ? 1.0 : Math.min(1.0, timelineHour / 6);
      rises[i] = Math.max(0, baseCurveRise * localMultiplier + extBias * reservoirWaveWeight * 0.45);
    }

    return rises;
  }

  /**
   * Tính hệ số ngập úng trũng kín do nước mưa lắng đọng (0..1.5) tại giờ t.
   */
  public computePluvialFactor(timelineHour: number, scenario: FloodScenarioParams = {}): number {
    if (!scenario.pluvialPonding || scenario.hasFlood === false) return 0;
    if (timelineHour <= 0 || timelineHour >= 72) return 0;
    if (scenario.historicalEventId) {
      const curve = HistoricalReplayEngine.getInstance().getHydrologyCurvesAtHour(
        timelineHour,
        scenario.historicalEventId
      );
      return Math.max(0, curve.pluvialPondingFactor * (scenario.rainfallMultiplier ?? 1.0));
    }
    const rainMult = scenario.rainfallMultiplier ?? 1.0;
    const peakH = 24;
    if (timelineHour <= peakH) {
      const u = timelineHour / peakH;
      return Math.pow(u, 1.5) * rainMult;
    }
    const recU = (timelineHour - peakH) / (72 - peakH);
    return Math.max(0, (1 - Math.pow(recU, 1.45)) * rainMult);
  }

  /**
   * Tính trạng thái mực nước và độ sâu ngập cho 1 ô raster (thuần túy, không ghi đè bộ đệm toàn cục).
   * Kết hợp 2 cơ chế: (1) tràn bờ từ sông/hồ liên thông và (2) tụ mưa tại vùng trũng kín đô thị khi bật pluvialPonding.
   */
  private computeCellFloodState(
    idx: number,
    timelineHour: number,
    isStatic: boolean,
    stationRises: Float32Array,
    seaSurgeM: number,
    pluvialFactor: number = 0,
    distinguishPluvial: boolean = false,
    planarWseM: number | null = null,
    enforceConnectivity: boolean = true
  ): {
    wseDm: number;
    signedDepthDm: number;
    depthDm: number;
    wetByte: number;
    styleByte: number;
  } {
    const out = { wseDm: 0, signedDepthDm: 0, depthDm: 0, wetByte: 0, styleByte: 0 };
    this.computeCellFloodStateInto(idx, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, distinguishPluvial, out, planarWseM, enforceConnectivity);
    return out;
  }

  private computeCellFloodStateInto(
    idx: number,
    timelineHour: number,
    isStatic: boolean,
    stationRises: Float32Array,
    seaSurgeM: number,
    pluvialFactor: number,
    distinguishPluvial: boolean,
    out: { wseDm: number; signedDepthDm: number; depthDm: number; wetByte: number; styleByte: number },
    planarWseM: number | null = null,
    enforceConnectivity: boolean = true
  ): void {
    const flags = this.flagsStation![idx];
    const stIdx = flags & 0x0f;
    const seedType = (flags >> 4) & 0x03;
    const isEstuary = (flags & 0x40) !== 0;

    const demVal = this.demDm![idx];
    const baseWse = this.valleyBaseWseDm![idx];
    const stationRiseM = stationRises[stIdx] ?? 0;

    let wseDm = demVal - 4;
    let signedDepthDm = -4;
    let depthDm = 0;
    let wetByte = 0;
    let styleByte = 0;

    if (seedType === 1 || seedType === 2) {
      if (planarWseM !== null) {
        const localPlanarM = isEstuary ? planarWseM + seaSurgeM : planarWseM;
        wseDm = Math.max(baseWse, Math.round(localPlanarM * 10));
      } else {
        const localRiseM = isEstuary ? seaSurgeM + stationRiseM * 0.25 : stationRiseM;
        const riseDm = Math.round(localRiseM * 10);
        wseDm = baseWse + riseDm;
      }
      const minChannelDepthDm = seedType === 2 ? 22 : 12;
      depthDm = Math.max(minChannelDepthDm, wseDm - demVal);
      signedDepthDm = depthDm;
      wetByte = seedType === 1 ? 200 : 210;
      styleByte = Math.min(120, Math.round(depthDm * 4));
      out.wseDm = wseDm;
      out.signedDepthDm = signedDepthDm;
      out.depthDm = depthDm;
      out.wetByte = wetByte;
      out.styleByte = styleByte;
      return;
    }

    if (!isStatic && seedType === 0) {
      let fluvialDepthDm = 0;
      const spillDm = this.spillRiseDm![idx];

      if (planarWseM !== null) {
        // CHẾ ĐỘ CHÍNH (GĐ2): Dâng phẳng WSE − DEM (tùy chọn lọc nối thông thủy lực 2-Pass + cộng triều Marine vùng cửa sông)
        if (!enforceConnectivity || spillDm < UNREACHABLE_DM) {
          const localWseM = isEstuary ? planarWseM + seaSurgeM : planarWseM;
          const depthM = localWseM - demVal * 0.1;
          if (depthM >= 0.05) {
            fluvialDepthDm = Math.max(1, Math.round(depthM * 10));
          }
        }
      } else if (spillDm < UNREACHABLE_DM) {
        // Lan truyền sóng thủy lực theo khoảng cách từ sông/hồ & độ nhám Manning:
        const arrMin = this.arrivalQ![idx] * 5;
        const arrHours = arrMin / 60.0;
        const headAttenuationM = Math.min(2.2, arrHours * 0.55);
        let effectiveRiseM = Math.max(0, stationRiseM - headAttenuationM);
        if (timelineHour > 0 && timelineHour <= 24) {
          const waveArrivalH = arrHours * 2.2;
          const linearLag = Math.max(0, Math.min(1, (timelineHour - waveArrivalH + 0.45) / 2.4));
          const smoothLag = linearLag * linearLag * (3 - 2 * linearLag);
          effectiveRiseM = effectiveRiseM * smoothLag;
        } else if (timelineHour > 24) {
          const drainageHold = Math.min(0.35, arrHours * 0.08);
          effectiveRiseM = effectiveRiseM + drainageHold * Math.max(0, (72 - timelineHour) / 48);
        }

        if (isEstuary) {
          effectiveRiseM = Math.max(effectiveRiseM * 0.35, seaSurgeM + effectiveRiseM * 0.25);
        }

        const handM = Math.max(0, (demVal - baseWse) * 0.1);
        const rawSpillM = spillDm * 0.1;
        const spillM =
          rawSpillM <= 0.8 && arrHours <= 0.45
            ? Math.max(0.2, Math.min(rawSpillM, handM + 0.15))
            : rawSpillM;
        const excessM = effectiveRiseM - spillM;
        if (excessM > 0.02) {
          const rawWseM = baseWse * 0.1 + effectiveRiseM;
          const rawDepthM = Math.max(0, rawWseM - demVal * 0.1);
          const smoothCapM = excessM * 2.2;
          const depthM = Math.min(rawDepthM, smoothCapM);
          fluvialDepthDm = Math.max(1, Math.round(depthM * 10));
        }
      }

      // Cơ chế 2: Nước mưa lắng đọng dâng từ đáy hố trũng sâu nhất -> lan rộng ra mép nông -> rồi co rút lại từ mép vào tâm
      let pluvialDepthDm = 0;
      const pluvCapDm = this.pluvialCapDm ? this.pluvialCapDm[idx] : 0;
      if (pluvialFactor > 0.01 && pluvCapDm > 0) {
        const capM = pluvCapDm * 0.1;
        const fillProgress = Math.min(1.0, pluvialFactor);
        const rimThresholdM = (1.0 - fillProgress) * 1.35;
        const intensityScale = 0.85 + Math.max(0, pluvialFactor - 1.0) * 0.45;
        const pondDepthM = Math.max(0, (capM - rimThresholdM) * intensityScale);
        if (pondDepthM >= 0.08) {
          pluvialDepthDm = Math.max(1, Math.round(pondDepthM * 10));
        }
      }

      const finalDepthDm = Math.max(fluvialDepthDm, pluvialDepthDm);
      if (finalDepthDm > 0) {
        depthDm = finalDepthDm;
        signedDepthDm = finalDepthDm;
        wseDm = demVal + finalDepthDm;
        wetByte = 255;
        const isPluvialDominant = pluvialDepthDm > fluvialDepthDm;
        styleByte =
          distinguishPluvial && isPluvialDominant
            ? 128 + Math.min(127, Math.round(finalDepthDm * 3))
            : Math.min(120, Math.round(finalDepthDm * 4));
      }
    }

    out.wseDm = wseDm;
    out.signedDepthDm = signedDepthDm;
    out.depthDm = depthDm;
    out.wetByte = wetByte;
    out.styleByte = styleByte;
  }

  /**
   * Tra cứu tĩnh cao độ DEM & biển tại [lon, lat] mà không thay đổi trạng thái trường lũ đang hiển thị
   */
  public getStaticTerrainSample(lon: number, lat: number): { demElevation_m: number; isOcean: boolean } | null {
    if (!this.loaded || !this.demDm || !this.flagsStation) return null;
    if (lon < this.west || lon > this.east || lat < this.south || lat > this.north) return null;
    const cNearest = Math.max(0, Math.min(this.cols - 1, Math.round((lon - this.west) * this.invCellWidth - 0.5)));
    const rNearest = Math.max(0, Math.min(this.rows - 1, Math.round((this.north - lat) * this.invCellHeight - 0.5)));
    const idxN = rNearest * this.cols + cNearest;
    const seedCode = (this.flagsStation[idxN] >> 4) & 0x03;
    return {
      demElevation_m: this.demDm[idxN] * 0.1,
      isOcean: seedCode === 3,
    };
  }

  /**
   * Tính thống kê trường ngập tại mốc timelineHour (thuần túy, không ghi đè GPU textures)
   */
  public computeFieldStatsOnly(
    timelineHour: number,
    scenario: FloodScenarioParams = {}
  ): FloodFieldUpdateStats | null {
    if (!this.loaded) return null;
    const stationRises = this.computeStationRisesMeters(timelineHour, scenario);
    const seaSurgeM = (scenario.externalBias_m ?? 0) + (scenario.coastalTideOffset_m ?? 0);
    const isStatic = timelineHour <= 0 || timelineHour >= 72 || scenario.hasFlood === false;
    const pluvialFactor = this.computePluvialFactor(timelineHour, scenario);
    return this.computeStatsFromRises(stationRises, timelineHour, seaSurgeM, isStatic, pluvialFactor);
  }

  /**
   * Tính thống kê trường ngập trên lưới HAND 92,8 m trực tiếp từ vector mực nước dâng theo trạm
   * (dùng cho chuỗi mô phỏng vật lý SCS-CN -> Muskingum -> Q-H và dải bất định đa mô hình).
   */
  public computeStatsForStationRises(
    stationRises: Float32Array,
    timelineHour: number = 6,
    seaSurgeM: number = 0
  ): FloodFieldUpdateStats | null {
    return this.computeStatsFromRises(stationRises, timelineHour, seaSurgeM, false, 0);
  }

  private computeStatsFromRises(
    stationRises: Float32Array,
    timelineHour: number,
    seaSurgeM: number,
    isStatic: boolean,
    pluvialFactor: number = 0
  ): FloodFieldUpdateStats | null {
    if (!this.loaded || !this.activeIndices || !this.demDm || !this.spillRiseDm || !this.valleyBaseWseDm || !this.flagsStation || !this.arrivalQ) {
      return null;
    }
    const t0 = performance.now();
    const active = this.activeIndices;
    const nActive = active.length;
    let floodedLandCells = 0;
    let maxDepthDm = 0;
    let sumRise = 0;
    for (let s = 0; s < 12; s++) sumRise += stationRises[s] ?? 0;

    if (!isStatic) {
      const cell = this.scratchCell;
      for (let k = 0; k < nActive; k++) {
        const idx = active[k];
        if (((this.flagsStation[idx] >> 4) & 0x03) !== 0) continue;
        this.computeCellFloodStateInto(idx, timelineHour, false, stationRises, seaSurgeM, pluvialFactor, false, cell);
        if (cell.depthDm > 0) {
          floodedLandCells++;
          if (cell.depthDm > maxDepthDm) maxDepthDm = cell.depthDm;
        }
      }
    }

    return {
      timelineHour,
      floodedLandCells,
      floodedAreaHa: Math.round(floodedLandCells * this.cellAreaHa),
      maxDepth_m: Math.round(maxDepthDm) / 10,
      meanRise_m: Math.round((sumRise / 12) * 100) / 100,
      computeDurationMs: Math.round((performance.now() - t0) * 100) / 100,
      dirtyRect: null,
    };
  }

  /**
   * Cập nhật trường mực nước và độ sâu ngập trên các ô Active Floodplain (tốc độ < 3ms)
   * Trả về vùng DirtyRect để GPU chỉ cập nhật đúng phần thay đổi qua texSubImage2D.
   */
  public updateFloodField(
    timelineHour: number,
    scenario: FloodScenarioParams = {}
  ): FloodFieldUpdateStats | null {
    if (
      !this.loaded ||
      !this.activeIndices ||
      !this.demDm ||
      !this.spillRiseDm ||
      !this.valleyBaseWseDm ||
      !this.flagsStation ||
      !this.arrivalQ ||
      !this.currentWseDm ||
      !this.currentDepthDm ||
      !this.dynamicTexRGBA ||
      !this.prevWetState
    ) {
      return null;
    }

    const sig = this.buildFieldSignature(timelineHour, scenario);
    if (sig === this.lastSignature && this.lastStats) {
      return { ...this.lastStats, dirtyRect: null };
    }
    this.lastSignature = sig;

    const cachedFrame = this.frameCache.get(sig);
    if (cachedFrame) {
      this.dynamicTexRGBA.set(cachedFrame.dynamicRGBA);
      if (cachedFrame.blockWetCounts && this.blockWetCounts) {
        this.blockWetCounts.set(cachedFrame.blockWetCounts);
        this.wetBlocksVersion++;
      }
      const fullDirty: DirtyRect = { minRow: 0, maxRow: this.rows - 1, minCol: 0, maxCol: this.cols - 1 };
      this.lastDirtyRect = fullDirty;
      const statsCopy: FloodFieldUpdateStats = { ...cachedFrame.stats, dirtyRect: fullDirty };
      this.lastStats = statsCopy;
      this.lastFrameFromCache = true;
      return statsCopy;
    }
    const forceWriteAll = this.lastFrameFromCache;
    this.lastFrameFromCache = false;

    const t0 = performance.now();
    const stationRises = this.computeStationRisesMeters(timelineHour, scenario);
    const seaSurgeM = (scenario.externalBias_m ?? 0) + (scenario.coastalTideOffset_m ?? 0);
    const planarWseM = scenario.planarWaterLevel_m !== undefined ? scenario.planarWaterLevel_m : null;
    const enforceConn = scenario.enforceConnectivity !== false;
    const isStatic = planarWseM === null && (timelineHour <= 0 || timelineHour >= 72 || scenario.hasFlood === false);
    const pluvialFactor = this.computePluvialFactor(timelineHour, scenario);
    const distinguishPluvial = Boolean(scenario.distinguishPluvialColor);

    const active = this.activeIndices;
    const nActive = active.length;
    const cols = this.cols;

    let minRow = this.rows;
    let maxRow = -1;
    let minCol = cols;
    let maxCol = -1;

    let floodedLandCells = 0;
    let maxDepthDm = 0;
    let sumRise = 0;
    for (let s = 0; s < 12; s++) sumRise += stationRises[s];
    const meanRiseM = sumRise / 12;

    let wetBlocksChanged = false;
    const blockWetCounts = this.blockWetCounts;
    const bCols = this.blockCols;

    const cell = this.scratchCell;
    for (let k = 0; k < nActive; k++) {
      const idx = active[k];
      const seedType = (this.flagsStation[idx] >> 4) & 0x03;
      this.computeCellFloodStateInto(
        idx,
        timelineHour,
        isStatic,
        stationRises,
        seaSurgeM,
        pluvialFactor,
        distinguishPluvial,
        cell,
        planarWseM,
        enforceConn
      );
      const { wseDm, signedDepthDm, depthDm, wetByte, styleByte } = cell;

      if (seedType === 0 && depthDm > 0) {
        floodedLandCells++;
        if (depthDm > maxDepthDm) maxDepthDm = depthDm;
      }

      // Kiểm tra thay đổi để thu gọn vùng DirtyRect cho GPU
      const prevWse = this.currentWseDm[idx];
      const prevWet = this.prevWetState[idx];
      if (forceWriteAll || prevWse !== wseDm || prevWet !== wetByte) {
        this.currentWseDm[idx] = wseDm;
        this.currentDepthDm[idx] = depthDm;
        this.prevWetState[idx] = wetByte;

        const r = (idx / cols) | 0;
        const c = idx - r * cols;

        if (blockWetCounts && (prevWet > 0) !== (wetByte > 0)) {
          const bIdx = ((r / HYDRO_BLOCK_SIZE) | 0) * bCols + ((c / HYDRO_BLOCK_SIZE) | 0);
          if (wetByte > 0) {
            if (blockWetCounts[bIdx] === 0) wetBlocksChanged = true;
            blockWetCounts[bIdx]++;
          } else {
            if (blockWetCounts[bIdx] > 0) blockWetCounts[bIdx]--;
            if (blockWetCounts[bIdx] === 0) wetBlocksChanged = true;
          }
        }

        const packedSignedDepth = Math.max(0, Math.min(65535, signedDepthDm + PACK_OFFSET_DM));
        const b = idx * 4;
        this.dynamicTexRGBA[b] = packedSignedDepth & 0xff;
        this.dynamicTexRGBA[b + 1] = (packedSignedDepth >> 8) & 0xff;
        this.dynamicTexRGBA[b + 2] = wetByte;
        this.dynamicTexRGBA[b + 3] = styleByte;

        if (r < minRow) minRow = r;
        if (r > maxRow) maxRow = r;
        if (c < minCol) minCol = c;
        if (c > maxCol) maxCol = c;
      }
    }

    if (wetBlocksChanged) {
      this.wetBlocksVersion++;
    }

    const dirtyRect: DirtyRect | null =
      maxRow >= minRow && maxCol >= minCol
        ? {
            minRow: Math.max(0, minRow - 2),
            maxRow: Math.min(this.rows - 1, maxRow + 2),
            minCol: Math.max(0, minCol - 2),
            maxCol: Math.min(this.cols - 1, maxCol + 2),
          }
        : null;
    this.lastDirtyRect = dirtyRect;

    const stats: FloodFieldUpdateStats = {
      timelineHour,
      floodedLandCells,
      floodedAreaHa: Math.round(floodedLandCells * this.cellAreaHa),
      maxDepth_m: Math.round(maxDepthDm) / 10,
      meanRise_m: Math.round(meanRiseM * 100) / 100,
      computeDurationMs: Math.round((performance.now() - t0) * 100) / 100,
      dirtyRect,
    };
    this.lastStats = stats;
    return stats;
  }

  public getLastDirtyRect(): DirtyRect | null {
    return this.lastDirtyRect;
  }

  /**
   * Tra cứu độ sâu ngập & kết nối thủy văn tại bất kỳ tọa độ [lon, lat] với nội suy song tuyến tính
   */
  public evaluatePoint(
    lon: number,
    lat: number,
    timelineHour: number = 0,
    scenario: FloodScenarioParams = {}
  ): ConnectedPointFloodResult | null {
    if (
      !this.loaded ||
      !this.demDm ||
      !this.spillRiseDm ||
      !this.valleyBaseWseDm ||
      !this.flagsStation ||
      !this.arrivalQ ||
      !this.flowDir
    ) {
      return null;
    }

    if (lon < this.west || lon > this.east || lat < this.south || lat > this.north) {
      return {
        lon,
        lat,
        isInside: false,
        isOcean: false,
        isSeedWaterBody: false,
        seedType: 'land',
        isHydrologicallyConnected: false,
        isFlooded: false,
        demElevation_m: 0,
        valleyBaseWse_m: 0,
        spillThresholdRise_m: 999,
        wse_m: 0,
        depth_m: 0,
        arrivalHours: 0,
        flowDirectionDeg: 0,
        flowVelocity_mps: 0,
        stationId: 'KH-TV-04',
      };
    }

    // Tính thuần túy 4 góc nội suy song tuyến tính (tuyệt đối không ghi đè bộ đệm GPU đang chạy)
    const stationRises = this.computeStationRisesMeters(timelineHour, scenario);
    const seaSurgeM = (scenario.externalBias_m ?? 0) + (scenario.coastalTideOffset_m ?? 0);
    const planarWseM = scenario.planarWaterLevel_m !== undefined ? scenario.planarWaterLevel_m : null;
    const enforceConn = scenario.enforceConnectivity !== false;
    const isStatic = planarWseM === null && (timelineHour <= 0 || timelineHour >= 72 || scenario.hasFlood === false);
    const pluvialFactor = this.computePluvialFactor(timelineHour, scenario);

    const colF = (lon - this.west) * this.invCellWidth - 0.5;
    const rowF = (this.north - lat) * this.invCellHeight - 0.5;
    const c0 = Math.max(0, Math.min(this.cols - 1, Math.floor(colF)));
    const r0 = Math.max(0, Math.min(this.rows - 1, Math.floor(rowF)));
    const c1 = Math.min(this.cols - 1, c0 + 1);
    const r1 = Math.min(this.rows - 1, r0 + 1);
    const dx = Math.max(0, Math.min(1, colF - c0));
    const dy = Math.max(0, Math.min(1, rowF - r0));

    const idx00 = r0 * this.cols + c0;
    const idx10 = r0 * this.cols + c1;
    const idx01 = r1 * this.cols + c0;
    const idx11 = r1 * this.cols + c1;

    const cNearest = Math.max(0, Math.min(this.cols - 1, Math.round(colF)));
    const rNearest = Math.max(0, Math.min(this.rows - 1, Math.round(rowF)));
    const idxN = rNearest * this.cols + cNearest;

    const flags = this.flagsStation[idxN];
    const stIdx = flags & 0x0f;
    const seedCode = (flags >> 4) & 0x03;
    const seedType: 'land' | 'river' | 'lake' | 'ocean' =
      seedCode === 1 ? 'river' : seedCode === 2 ? 'lake' : seedCode === 3 ? 'ocean' : 'land';

    const spillN = this.spillRiseDm[idxN];
    const isConnected = seedCode === 1 || seedCode === 2 || (seedCode === 0 && spillN < UNREACHABLE_DM);
    const hasPluvial = Boolean(scenario.pluvialPonding && seedCode === 0 && this.pluvialCapDm && this.pluvialCapDm[idxN] > 0);

    // Nội suy song tuyến tính độ sâu và DEM
    const dem00 = this.demDm[idx00] * 0.1;
    const dem10 = this.demDm[idx10] * 0.1;
    const dem01 = this.demDm[idx01] * 0.1;
    const dem11 = this.demDm[idx11] * 0.1;
    const demInterp =
      (dem00 * (1 - dx) + dem10 * dx) * (1 - dy) + (dem01 * (1 - dx) + dem11 * dx) * dy;

    let depthInterp = 0;
    let wseInterp = demInterp;
    if (isConnected || hasPluvial || (planarWseM !== null && !enforceConn)) {
      const c00 = this.computeCellFloodState(idx00, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, false, planarWseM, enforceConn);
      const c10 = this.computeCellFloodState(idx10, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, false, planarWseM, enforceConn);
      const c01 = this.computeCellFloodState(idx01, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, false, planarWseM, enforceConn);
      const c11 = this.computeCellFloodState(idx11, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, false, planarWseM, enforceConn);
      const cN =
        idxN === idx00 ? c00 : idxN === idx10 ? c10 : idxN === idx01 ? c01 : idxN === idx11 ? c11 : this.computeCellFloodState(idxN, timelineHour, isStatic, stationRises, seaSurgeM, pluvialFactor, false, planarWseM, enforceConn);

      const d00 = c00.depthDm * 0.1;
      const d10 = c10.depthDm * 0.1;
      const d01 = c01.depthDm * 0.1;
      const d11 = c11.depthDm * 0.1;
      depthInterp = (d00 * (1 - dx) + d10 * dx) * (1 - dy) + (d01 * (1 - dx) + d11 * dx) * dy;
      if (seedCode === 0 && cN.depthDm === 0) {
        // Không để nội suy mép gán ngập ảo khi ô tâm hoàn toàn khô và chưa vượt spill
        depthInterp = 0;
      }
      wseInterp = demInterp + depthInterp;
    }

    const depthRounded = Math.round(Math.max(0, depthInterp) * 100) / 100;
    const arrivalH = this.arrivalQ[idxN] === 255 ? 0 : Math.round(((this.arrivalQ[idxN] * 5) / 60) * 100) / 100;
    const flowDeg = this.flowDir[idxN] === 255 ? 0 : Math.round((this.flowDir[idxN] / 254) * 360);
    const velocity = depthRounded > 0 ? Math.min(2.4, Math.round((0.35 + depthRounded * 0.55) * 100) / 100) : 0;

    return {
      lon,
      lat,
      isInside: true,
      isOcean: seedCode === 3,
      isSeedWaterBody: seedCode === 1 || seedCode === 2,
      seedType,
      isHydrologicallyConnected: isConnected,
      isFlooded: depthRounded > 0.02,
      demElevation_m: Math.round(demInterp * 100) / 100,
      valleyBaseWse_m: Math.round(this.valleyBaseWseDm[idxN] * 0.1 * 100) / 100,
      spillThresholdRise_m: spillN >= UNREACHABLE_DM ? 999 : Math.round(spillN * 0.1 * 100) / 100,
      wse_m: Math.round(wseInterp * 100) / 100,
      depth_m: depthRounded,
      arrivalHours: arrivalH,
      flowDirectionDeg: flowDeg,
      flowVelocity_mps: velocity,
      stationId: STATION_IDS[stIdx] ?? 'KH-TV-04',
    };
  }

  /**
   * Đối chứng Đúng/Sai tại một điểm giữa:
   *  (1) Dâng phẳng (Planar WSE − DEM + lọc nối thông thủy lực + Triều Marine) — PHƯƠNG PHÁP CHÍNH
   *  (2) HAND (Height Above Nearest Drainage < h_ref) — DỮ LIỆU ĐỐI CHỨNG ĐÚNG/SAI
   */
  public evaluatePlanarVsHandPoint(
    lon: number,
    lat: number,
    timelineHour: number = 24,
    scenario: FloodScenarioParams = {}
  ): PlanarVsHandCrossCheckResult | null {
    const pt = this.evaluatePoint(lon, lat, timelineHour, scenario);
    if (!pt || !pt.isInside || pt.seedType !== 'land') return null;

    const enforceConn = scenario.enforceConnectivity !== false;
    const tideM = scenario.coastalTideOffset_m ?? 0;

    const defaultPlanarWse =
      scenario.planarWaterLevel_m !== undefined
        ? scenario.planarWaterLevel_m
        : scenario.floodScenario === 'RP10'
          ? 4.3
          : scenario.floodScenario === 'RP50'
            ? 5.3
            : scenario.floodScenario === 'RP100'
              ? 5.5
              : pt.isFlooded
                ? pt.wse_m
                : 5.5;
    const defaultHandRef =
      scenario.handCrossCheckRise_m !== undefined
        ? scenario.handCrossCheckRise_m
        : scenario.floodScenario === 'RP10'
          ? 2.6
          : scenario.floodScenario === 'RP50'
            ? 3.3
            : 3.5;

    const effectivePlanarWse = Number((defaultPlanarWse + tideM).toFixed(2));
    const rawPlanarDepth = Math.max(0, effectivePlanarWse - pt.demElevation_m);
    const planarDepthM =
      enforceConn && !pt.isHydrologicallyConnected
        ? 0
        : Number(rawPlanarDepth.toFixed(2));
    const planarFlooded = planarDepthM >= 0.05;

    const handM = Number(Math.max(0, pt.demElevation_m - pt.valleyBaseWse_m).toFixed(2));
    const handFlooded =
      pt.isHydrologicallyConnected &&
      handM < defaultHandRef &&
      pt.spillThresholdRise_m <= defaultHandRef + 0.5;

    let agreementStatus: PlanarHandAgreementStatus;
    let agreementLabelVi: string;
    let explanationVi: string;

    if (planarFlooded && handFlooded) {
      agreementStatus = 'agree_flooded';
      agreementLabelVi = 'Khớp ngập (Dâng phẳng + HAND)';
      explanationVi = `Cả Dâng phẳng (sâu ${planarDepthM.toFixed(2)} m ở WSE ${effectivePlanarWse.toFixed(1)} m) và HAND (${handM.toFixed(1)} m < ${defaultHandRef.toFixed(1)} m) đều xác nhận ngập — độ tin cậy cao.`;
    } else if (!planarFlooded && !handFlooded) {
      agreementStatus = 'agree_dry';
      agreementLabelVi = 'Khớp an toàn (Không ngập)';
      explanationVi = `Cả Dâng phẳng (DEM ${pt.demElevation_m.toFixed(1)} m) và HAND (${handM.toFixed(1)} m) đều xác nhận không ngập ở kịch bản này.`;
    } else if (planarFlooded && !handFlooded) {
      agreementStatus = 'planar_only_fp_risk';
      agreementLabelVi = 'Lệch FP — Chỉ Dâng phẳng báo ngập';
      explanationVi = `Dâng phẳng báo ngập ${planarDepthM.toFixed(2)} m nhưng HAND (${handM.toFixed(1)} m ≥ ${defaultHandRef.toFixed(1)} m) không ngập — cần lưu ý nguy cơ ngập ảo (nội đồng / đê bao).`;
    } else {
      agreementStatus = 'hand_only_fn_slope';
      agreementLabelVi = 'Lệch FN — Chỉ HAND báo ngập (vùng dốc)';
      explanationVi = `HAND (${handM.toFixed(1)} m < ${defaultHandRef.toFixed(1)} m) báo ngập dọc thung lũng dốc ven suối nhưng Dâng phẳng tuyệt đối chưa chạm tới cao trình DEM ${pt.demElevation_m.toFixed(1)} m.`;
    }

    return {
      planarWseM: effectivePlanarWse,
      planarDepthM,
      planarFlooded,
      enforceConnectivity: enforceConn,
      handM,
      handThresholdM: Number(defaultHandRef.toFixed(2)),
      handFlooded,
      agreementStatus,
      agreementLabelVi,
      explanationVi,
    };
  }

  /**
   * Quét trường ngập lụt xung quanh vị trí người dùng trong bán kính R (m) theo 8 hướng la bàn.
   * Độ phức tạp nhỏ (~380-4000 ô cho 1-3km), thực thi < 0.5 ms trên bộ nhớ RAM.
   */
  public scanFloodAroundPoint(
    lon: number,
    lat: number,
    radiusMeters: InspectionRadiusMeters = 1000,
    timelineHour: number = 0,
    scenario: FloodScenarioParams = {}
  ): NearbyFloodSummary {
    const emptySectors: DirectionSectorRisk[] = COMPASS_SECTORS_8.map((s) => ({
      sector: s.sector,
      labelVi: s.labelVi,
      minDistanceM: null,
      maxDepthM: 0,
      floodedCells: 0,
    }));

    const buildOutOfBoundsSummary = (isInsideDomain: boolean): NearbyFloodSummary => ({
      lon,
      lat,
      radiusMeters,
      timelineHour,
      isInsideStudyDomain: isInsideDomain,
      isOcean: false,
      atPoint: {
        seedType: 'land',
        demElevationM: 0,
        depthM: 0,
        wseM: 0,
        spillThresholdRiseM: 999,
        flowVelocityMps: 0,
        arrivalHours: 0,
        isHydrologicallyConnected: false,
        status: 'dry',
      },
      around: {
        floodedPct: 0,
        floodedAreaHa: 0,
        landCellsCount: 0,
        floodedCellsCount: 0,
        maxDepthM: 0,
        nearestFloodDistanceM: null,
        nearestFloodDirectionVi: null,
        nearestFloodBearingDeg: null,
        nearestStationId: 'KH-TV-04',
        sectors: emptySectors,
      },
    });

    if (
      !this.loaded ||
      !this.flagsStation ||
      !this.currentDepthDm ||
      !this.meta
    ) {
      return buildOutOfBoundsSummary(false);
    }

    const pointRes = this.evaluatePoint(lon, lat, timelineHour, scenario);
    if (!pointRes || !pointRes.isInside) {
      return buildOutOfBoundsSummary(false);
    }

    const pointDepth = pointRes.depth_m;
    const atPointStatus: NearbyFloodSummary['atPoint']['status'] =
      !pointRes.isFlooded || pointDepth <= 0.05
        ? 'dry'
        : pointDepth < 0.5
          ? 'shallow'
          : pointDepth < 1.5
            ? 'moderate'
            : 'deep';

    const sectors = emptySectors.map((s) => ({ ...s }));
    const sectorByKey = new Map(sectors.map((s) => [s.sector, s]));

    const cw = this.meta.dimensions.cellWidth;
    const ch = this.meta.dimensions.cellHeight;
    const metersPerDegLat = 111320;
    const metersPerDegLon = Math.max(20000, 111320 * Math.cos((lat * Math.PI) / 180));
    const cellLatM = ch * metersPerDegLat;
    const cellLonM = cw * metersPerDegLon;

    const maxRowSpan = Math.ceil(radiusMeters / Math.max(10, cellLatM));
    const maxColSpan = Math.ceil(radiusMeters / Math.max(10, cellLonM));

    const cCenter = Math.max(0, Math.min(this.cols - 1, Math.round((lon - this.west) * this.invCellWidth - 0.5)));
    const rCenter = Math.max(0, Math.min(this.rows - 1, Math.round((this.north - lat) * this.invCellHeight - 0.5)));

    const rStart = Math.max(0, rCenter - maxRowSpan);
    const rEnd = Math.min(this.rows - 1, rCenter + maxRowSpan);
    const cStart = Math.max(0, cCenter - maxColSpan);
    const cEnd = Math.min(this.cols - 1, cCenter + maxColSpan);

    let landCellsCount = 0;
    let floodedCellsCount = 0;
    let maxDepthM = 0;
    let nearestFloodDistanceM: number | null = null;
    let nearestFloodDirectionVi: string | null = null;
    let nearestFloodBearingDeg: number | null = null;

    const stationRises = this.computeStationRisesMeters(timelineHour, scenario);
    const seaSurgeM = (scenario.externalBias_m ?? 0) + (scenario.coastalTideOffset_m ?? 0);
    const isStatic = timelineHour <= 0 || timelineHour >= 72 || scenario.hasFlood === false;
    const pluvialFactor = this.computePluvialFactor(timelineHour, scenario);

    const radiusSq = radiusMeters * radiusMeters;

    for (let r = rStart; r <= rEnd; r++) {
      const cellLat = this.north - (r + 0.5) * ch;
      const dyM = (cellLat - lat) * metersPerDegLat;
      const dyMSq = dyM * dyM;
      if (dyMSq > radiusSq) continue;

      for (let c = cStart; c <= cEnd; c++) {
        const cellLon = this.west + (c + 0.5) * cw;
        const dxM = (cellLon - lon) * metersPerDegLon;
        const distSq = dxM * dxM + dyMSq;
        if (distSq > radiusSq) continue;

        const idx = r * this.cols + c;
        const seedCode = (this.flagsStation[idx] >> 4) & 0x03;
        if (seedCode === 3) continue; // Bỏ qua mặt biển

        landCellsCount++;

        // Chỉ tính ô đồng bằng/vùng trũng bị nước lũ tràn bờ (`seedCode === 0`)
        // để giữ T0/72h ở trạng thái 0% ngập lụt (nước còn nằm trong lòng sông/hồ)
        if (seedCode !== 0 || isStatic) continue;

        this.computeCellFloodStateInto(idx, timelineHour, false, stationRises, seaSurgeM, pluvialFactor, false, this.scratchCell);
        const depthDm = this.scratchCell.depthDm;
        const depthM = depthDm * 0.1;
        if (depthDm > 0 && depthM > 0.05) {
          const distM = Math.sqrt(distSq);
          floodedCellsCount++;
          if (depthM > maxDepthM) maxDepthM = depthM;

          const bearingDeg = ((Math.atan2(dxM, dyM) * 180) / Math.PI + 360) % 360;
          const compass = degreesToCompassSector(bearingDeg);
          const distRounded = Math.round(distM);

          if (nearestFloodDistanceM === null || distRounded < nearestFloodDistanceM) {
            nearestFloodDistanceM = distRounded;
            nearestFloodDirectionVi = compass.labelVi;
            nearestFloodBearingDeg = Math.round(bearingDeg);
          }

          const sec = sectorByKey.get(compass.sector);
          if (sec) {
            sec.floodedCells++;
            if (depthM > sec.maxDepthM) sec.maxDepthM = Math.round(depthM * 100) / 100;
            if (sec.minDistanceM === null || distRounded < sec.minDistanceM) {
              sec.minDistanceM = distRounded;
            }
          }
        }
      }
    }

    const floodedPct =
      landCellsCount > 0 ? Math.round((floodedCellsCount / landCellsCount) * 1000) / 10 : 0;
    const floodedAreaHa = Math.round(floodedCellsCount * this.cellAreaHa * 10) / 10;

    return {
      lon,
      lat,
      radiusMeters,
      timelineHour,
      isInsideStudyDomain: true,
      isOcean: pointRes.isOcean,
      atPoint: {
        seedType: pointRes.seedType,
        demElevationM: pointRes.demElevation_m,
        depthM: pointRes.depth_m,
        wseM: pointRes.wse_m,
        spillThresholdRiseM: pointRes.spillThresholdRise_m,
        flowVelocityMps: pointRes.flowVelocity_mps,
        arrivalHours: pointRes.arrivalHours,
        isHydrologicallyConnected: pointRes.isHydrologicallyConnected,
        status: atPointStatus,
      },
      around: {
        floodedPct,
        floodedAreaHa,
        landCellsCount,
        floodedCellsCount,
        maxDepthM: Math.round(maxDepthM * 100) / 100,
        nearestFloodDistanceM,
        nearestFloodDirectionVi,
        nearestFloodBearingDeg,
        nearestStationId: pointRes.stationId,
        sectors,
      },
    };
  }

  /**
   * Gỡ bỏ các ô hạt giống sông/hồ đã bị người dùng tẩy xóa trong River Studio khỏi raster WebGL 3D
   */
  public clearDeletedHydroFeatures(
    deletedRivers: Array<{ geometry?: { type?: string; coordinates?: any } }>,
    deletedLakes: Array<{ geometry?: { type?: string; coordinates?: any } }>
  ): boolean {
    if (
      !this.loaded ||
      !this.demDm ||
      !this.spillRiseDm ||
      !this.valleyBaseWseDm ||
      !this.flagsStation ||
      !this.arrivalQ ||
      !this.meta
    ) {
      return false;
    }
    if (deletedRivers.length === 0 && deletedLakes.length === 0) return false;

    const cw = this.meta.dimensions.cellWidth;
    const ch = this.meta.dimensions.cellHeight;
    let changed = false;

    const clearCell = (idx: number) => {
      const stIdx = this.flagsStation![idx] & 0x0f;
      this.flagsStation![idx] = stIdx & 0x0f;
      this.spillRiseDm![idx] = UNREACHABLE_DM;
      this.valleyBaseWseDm![idx] = UNREACHABLE_DM;
      this.arrivalQ![idx] = 255;
      changed = true;
    };

    // 1. Gỡ các đoạn sông đã xóa (chỉ xóa ô seedType === 1)
    for (const riv of deletedRivers) {
      const coords = riv.geometry?.type === 'LineString' ? riv.geometry.coordinates || [] : [];
      for (let i = 0; i < coords.length - 1; i++) {
        const [x0, y0] = coords[i];
        const [x1, y1] = coords[i + 1];
        const steps = Math.max(2, Math.ceil(Math.hypot((x1 - x0) / cw, (y1 - y0) / ch) * 2));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const lon = x0 + (x1 - x0) * t;
          const lat = y0 + (y1 - y0) * t;
          const cCenter = Math.floor((lon - this.west) / cw);
          const rCenter = Math.floor((this.north - lat) / ch);
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const r = rCenter + dr;
              const c = cCenter + dc;
              if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
                const idx = r * this.cols + c;
                if (((this.flagsStation[idx] >> 4) & 0x03) === 1) {
                  clearCell(idx);
                }
              }
            }
          }
        }
      }
    }

    // 2. Gỡ các đa giác hồ/đầm đã xóa (chỉ xóa ô seedType === 2)
    const clearPolygonRing = (ring: Array<[number, number, number?]>) => {
      if (!ring || ring.length < 3) return;
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (const pt of ring) {
        if (pt[0] < minLon) minLon = pt[0];
        if (pt[0] > maxLon) maxLon = pt[0];
        if (pt[1] < minLat) minLat = pt[1];
        if (pt[1] > maxLat) maxLat = pt[1];
      }
      const r0 = Math.max(0, Math.floor((this.north - maxLat) / ch));
      const r1 = Math.min(this.rows - 1, Math.ceil((this.north - minLat) / ch));
      const c0 = Math.max(0, Math.floor((minLon - this.west) / cw));
      const c1 = Math.min(this.cols - 1, Math.ceil((maxLon - this.west) / cw));

      for (let r = r0; r <= r1; r++) {
        const lat = this.north - (r + 0.5) * ch;
        for (let c = c0; c <= c1; c++) {
          const lon = this.west + (c + 0.5) * cw;
          if (this.pointInPolygon(lon, lat, ring)) {
            const idx = r * this.cols + c;
            if (((this.flagsStation![idx] >> 4) & 0x03) === 2) {
              clearCell(idx);
            }
          }
        }
      }
    };

    for (const lake of deletedLakes) {
      const geom = lake.geometry;
      if (!geom) continue;
      if (geom.type === 'Polygon' && Array.isArray(geom.coordinates?.[0])) {
        clearPolygonRing(geom.coordinates[0]);
      } else if (geom.type === 'MultiPolygon' && Array.isArray(geom.coordinates)) {
        for (const poly of geom.coordinates) {
          if (Array.isArray(poly?.[0])) {
            clearPolygonRing(poly[0]);
          }
        }
      }
    }

    if (changed) {
      this.rebuildActiveIndexAndStaticTexture();
    }
    return changed;
  }

  /**
   * Nạp thêm sông/hồ tùy biến từ River Studio vào raster hiện hành (lan truyền cục bộ không cần tải lại trang)
   */
  public applyCustomHydroFeatures(
    customRivers: CustomRiverFeature[],
    customLakes: CustomLakeFeature[]
  ): void {
    if (!this.loaded || !this.demDm || !this.spillRiseDm || !this.valleyBaseWseDm || !this.flagsStation || !this.arrivalQ) {
      return;
    }
    if (customRivers.length === 0 && customLakes.length === 0) return;

    const newSeedCells: number[] = [];
    const cw = this.meta!.dimensions.cellWidth;
    const ch = this.meta!.dimensions.cellHeight;

    // 1. Raster hóa các đoạn sông mới vẽ
    for (const riv of customRivers) {
      const coords = riv.geometry?.coordinates || [];
      for (let i = 0; i < coords.length - 1; i++) {
        const [x0, y0] = coords[i];
        const [x1, y1] = coords[i + 1];
        const steps = Math.max(2, Math.ceil(Math.hypot((x1 - x0) / cw, (y1 - y0) / ch) * 2));
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const lon = x0 + (x1 - x0) * t;
          const lat = y0 + (y1 - y0) * t;
          const c = Math.floor((lon - this.west) / cw);
          const r = Math.floor((this.north - lat) / ch);
          if (r >= 0 && r < this.rows && c >= 0 && c < this.cols) {
            const idx = r * this.cols + c;
            if (((this.flagsStation[idx] >> 4) & 0x03) !== 3) {
              const stIdx = this.flagsStation[idx] & 0x0f;
              this.flagsStation[idx] = (stIdx & 0x0f) | (1 << 4);
              this.valleyBaseWseDm[idx] = this.demDm[idx];
              this.spillRiseDm[idx] = 0;
              this.arrivalQ[idx] = 0;
              newSeedCells.push(idx);
            }
          }
        }
      }
    }

    // 2. Raster hóa các hồ chứa mới vẽ (Bounding Box Point-in-Polygon)
    for (const lake of customLakes) {
      const ring = lake.geometry?.coordinates?.[0];
      if (!ring || ring.length < 3) continue;
      let minLon = Infinity, maxLon = -Infinity, minLat = Infinity, maxLat = -Infinity;
      for (const pt of ring) {
        if (pt[0] < minLon) minLon = pt[0];
        if (pt[0] > maxLon) maxLon = pt[0];
        if (pt[1] < minLat) minLat = pt[1];
        if (pt[1] > maxLat) maxLat = pt[1];
      }
      const r0 = Math.max(0, Math.floor((this.north - maxLat) / ch));
      const r1 = Math.min(this.rows - 1, Math.ceil((this.north - minLat) / ch));
      const c0 = Math.max(0, Math.floor((minLon - this.west) / cw));
      const c1 = Math.min(this.cols - 1, Math.ceil((maxLon - this.west) / cw));

      for (let r = r0; r <= r1; r++) {
        const lat = this.north - (r + 0.5) * ch;
        for (let c = c0; c <= c1; c++) {
          const lon = this.west + (c + 0.5) * cw;
          if (this.pointInPolygon(lon, lat, ring)) {
            const idx = r * this.cols + c;
            if (((this.flagsStation[idx] >> 4) & 0x03) !== 3) {
              const stIdx = this.flagsStation[idx] & 0x0f;
              this.flagsStation[idx] = (stIdx & 0x0f) | (2 << 4);
              this.valleyBaseWseDm[idx] = this.demDm[idx];
              this.spillRiseDm[idx] = 0;
              this.arrivalQ[idx] = 0;
              newSeedCells.push(idx);
            }
          }
        }
      }
    }

    if (newSeedCells.length > 0) {
      // Lan truyền nhanh BFS/Priority-Flood cục bộ quanh các điểm mới thêm (bán kính ~20 ô)
      const queue = [...newSeedCells];
      const dirs = [-1, 1, -this.cols, this.cols];
      for (let q = 0; q < queue.length && q < 20000; q++) {
        const u = queue[q];
        const uWse = this.valleyBaseWseDm[u];
        const uSpill = this.spillRiseDm[u];
        for (const d of dirs) {
          const v = u + d;
          if (v < 0 || v >= this.totalCells) continue;
          if (((this.flagsStation[v] >> 4) & 0x03) !== 0) continue;
          const vHand = Math.max(0, this.demDm[v] - uWse);
          const candidateSpill = Math.max(uSpill, Math.max(6, vHand + 1));
          if (candidateSpill <= 120 && candidateSpill < this.spillRiseDm[v]) {
            this.spillRiseDm[v] = candidateSpill;
            this.valleyBaseWseDm[v] = uWse;
            this.arrivalQ[v] = Math.min(254, this.arrivalQ[u] + 2);
            queue.push(v);
          }
        }
      }
      this.rebuildActiveIndexAndStaticTexture();
    }
  }

  private pointInPolygon(x: number, y: number, ring: Array<[number, number, number?]>): boolean {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const xi = ring[i][0], yi = ring[i][1];
      const xj = ring[j][0], yj = ring[j][1];
      const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }
}

export const hydroFloodSpreadEngine = HydroFloodSpreadEngine.getInstance();

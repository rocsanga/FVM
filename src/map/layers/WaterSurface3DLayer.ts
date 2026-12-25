/**
 * src/map/layers/WaterSurface3DLayer.ts
 * Lớp Hiển Thị Mặt Nước 3D Liên Tục Bằng WebGL2 Custom Shader (MapLibre GL JS v5)
 *
 * Tối ưu hiệu năng 60 FPS:
 * - Culling động theo các block 16x16 đang có nước (giảm ~70% tam giác ở trạng thái nền T0).
 * - Kênh R,G của u_dynamicTex lưu trực tiếp signedDepthDm = (WSE - DEM), giảm 50% texture fetch ở Fragment Shader.
 * - Early-out discard trên các mảnh khô hoàn toàn trước khi chạy Cubic B-Spline.
 * - Hiệu chuẩn địa hình Terrarium chạy 1 lượt khi nạp tile và tự dừng khi ổn định (0 CPU overhead khi idle).
 * - Tiết lưu hoạt ảnh sóng khi camera đứng yên (~18 FPS êm dịu) và tự động 60 FPS khi di chuyển/tua timeline.
 */

import maplibregl, {
  type CustomLayerInterface,
  type CustomRenderMethodInput,
  type Map as MapLibreMap,
} from 'maplibre-gl';
import {
  hydroFloodSpreadEngine,
  HYDRO_BLOCK_SIZE,
  type DirtyRect,
  type FloodScenarioParams,
} from '../../services/hydroFloodSpreadEngine';
import { TerrainController } from '../controllers/terrainController';
import type { BasemapMode } from '../controllers/basemapController';
import { RiverExportManager } from '../../models/riverEditor/riverExportManager';

export const WATER_SURFACE_3D_LAYER_ID = 'fvm-water-surface-3d-layer';

const BLOCK_SIZE = HYDRO_BLOCK_SIZE; // 16x16 ô raster (~1.48 km)
const SUBGRID = 8;                    // Lưới đỉnh 8x8 mỗi block (giảm 4x tam giác, fragment shader vẫn lấy mẫu B-Spline full 92m)

interface CachedUniforms {
  u_projection_matrix: WebGLUniformLocation | null;
  u_projection_tile_mercator_coords: WebGLUniformLocation | null;
  u_projection_clipping_plane: WebGLUniformLocation | null;
  u_projection_transition: WebGLUniformLocation | null;
  u_projection_fallback_matrix: WebGLUniformLocation | null;
  u_staticTex: WebGLUniformLocation | null;
  u_dynamicTex: WebGLUniformLocation | null;
  u_calibTex: WebGLUniformLocation | null;
  u_texSize: WebGLUniformLocation | null;
  u_exaggeration: WebGLUniformLocation | null;
  u_meterToMercator: WebGLUniformLocation | null;
  u_terrainLiftM: WebGLUniformLocation | null;
  u_time: WebGLUniformLocation | null;
  u_sunDir: WebGLUniformLocation | null;
  u_styleMode: WebGLUniformLocation | null;
  u_fastPath: WebGLUniformLocation | null;
}

export class WaterSurface3DLayer implements CustomLayerInterface {
  public readonly id = WATER_SURFACE_3D_LAYER_ID;
  public readonly type = 'custom' as const;
  public readonly renderingMode = '3d' as const;

  private map: MapLibreMap | null = null;
  private gl: WebGL2RenderingContext | null = null;
  private programCache = new Map<string, WebGLProgram>();
  private uniformCache = new Map<WebGLProgram, CachedUniforms>();

  private vao: WebGLVertexArrayObject | null = null;
  private vbo: WebGLBuffer | null = null;
  private ibo: WebGLBuffer | null = null;
  private indexCount = 0;

  private staticTex: WebGLTexture | null = null;
  private dynamicTex: WebGLTexture | null = null;
  private calibTex: WebGLTexture | null = null;
  private calibTexAllocated = false;
  private texRows = 0;
  private texCols = 0;
  private texturesUploaded = false;

  // Bản đồ các block hoạt động & bộ đệm chỉ số theo block để lọc chỉ vẽ những block đang ngập/có sông hồ
  private activeBlockCoords: Array<{ br: number; bc: number }> = [];
  private blockIndexTemplates: Uint32Array | null = null;
  private packedIndicesScratch: Uint32Array | null = null;
  private lastWetBlocksVersion = -1;

  // Lưới hiệu chuẩn độ cao Terrarium <-> FABDEM (chỉ quét khi rảnh sau moveend, 0 CPU overhead khi đang zoom)
  private calibRows = 0;
  private calibCols = 0;
  private calibGrid: Float32Array | null = null;
  private calibScanCursor = 0;
  private calibPassPending = true;
  private calibTexDirty = false;
  private calibBytesScratch: Uint8Array | null = null;

  private visible = true;
  private styleMode: 0 | 1 | 2 = 0; // 0 = satellite, 1 = hypsometric, 2 = dark_urban
  private qualityLow = false;
  private adaptiveFastPath = false;
  private timelineHour = 0;
  private scenario: FloodScenarioParams = {};
  private startTimeMs = performance.now();
  private needsDynamicUpload = true;
  private pendingDirtyRect: DirtyRect | null = null;
  private requiresFullDynamicUpload = true;
  private subBufScratch: Uint8Array | null = null;

  // Cache hướng nắng theo chu kỳ 30 giây (tránh tạo Intl.DateTimeFormat mỗi frame)
  private cachedSunDir: [number, number] = [-0.707, 0.707];
  private lastSunUpdateMs = -Infinity;

  // Quản lý nhịp repaint tiết kiệm GPU khi đứng yên & hoãn calibrate ngoài render()
  private isInteracting = false;
  private idleTimerId: number | null = null;
  private calibDebounceId: number | null = null;
  private calibSliceTimerId: number | null = null;
  private eventCleanup: (() => void) | null = null;

  public setVisible(visible: boolean): void {
    this.visible = visible;
    this.map?.triggerRepaint();
  }

  public isVisible(): boolean {
    return this.visible;
  }

  public setStyleMode(mode: BasemapMode): void {
    const nextMode: 0 | 1 | 2 = mode === 'hypsometric' ? 1 : mode === 'dark_urban' ? 2 : 0;
    if (this.styleMode === nextMode) return;
    this.styleMode = nextMode;
    this.map?.triggerRepaint();
  }

  public setQualityLow(low: boolean): void {
    if (this.qualityLow === low) return;
    this.qualityLow = low;
    this.map?.triggerRepaint();
  }

  public setAdaptiveFastPath(fast: boolean): void {
    if (this.adaptiveFastPath === fast) return;
    this.adaptiveFastPath = fast;
    this.map?.triggerRepaint();
  }

  public updateWaterState(timelineHour: number, scenario: FloodScenarioParams = {}): void {
    this.timelineHour = timelineHour;
    this.scenario = scenario;
    if (hydroFloodSpreadEngine.isLoaded()) {
      const stats = hydroFloodSpreadEngine.updateFloodField(timelineHour, scenario);
      if (stats?.dirtyRect) {
        if (this.pendingDirtyRect) {
          this.pendingDirtyRect = {
            minRow: Math.min(this.pendingDirtyRect.minRow, stats.dirtyRect.minRow),
            maxRow: Math.max(this.pendingDirtyRect.maxRow, stats.dirtyRect.maxRow),
            minCol: Math.min(this.pendingDirtyRect.minCol, stats.dirtyRect.minCol),
            maxCol: Math.max(this.pendingDirtyRect.maxCol, stats.dirtyRect.maxCol),
          };
        } else {
          this.pendingDirtyRect = { ...stats.dirtyRect };
        }
      } else if (!this.texturesUploaded) {
        this.requiresFullDynamicUpload = true;
      }
      this.needsDynamicUpload = true;
      this.map?.triggerRepaint();
    }
  }

  public markGeometryAndStaticDirty(): void {
    if (hydroFloodSpreadEngine.isLoaded()) {
      hydroFloodSpreadEngine.updateFloodField(this.timelineHour, this.scenario);
    }
    this.texturesUploaded = false;
    this.needsDynamicUpload = true;
    this.requiresFullDynamicUpload = true;
    this.pendingDirtyRect = null;
    this.lastWetBlocksVersion = -1;
    this.buildActiveMeshGeometry();
    this.map?.triggerRepaint();
  }

  public onAdd(map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    this.map = map;
    this.gl = gl as WebGL2RenderingContext;

    const onMoveStart = () => {
      this.isInteracting = true;
      if (this.idleTimerId !== null) {
        window.clearTimeout(this.idleTimerId);
        this.idleTimerId = null;
      }
      if (this.calibDebounceId !== null) {
        window.clearTimeout(this.calibDebounceId);
        this.calibDebounceId = null;
      }
      if (this.calibSliceTimerId !== null) {
        window.clearTimeout(this.calibSliceTimerId);
        this.calibSliceTimerId = null;
      }
    };
    const scheduleCalibrationPass = (delayMs: number) => {
      if (this.calibDebounceId !== null) {
        window.clearTimeout(this.calibDebounceId);
      }
      this.calibDebounceId = window.setTimeout(() => {
        this.calibDebounceId = null;
        this.calibPassPending = true;
        this.calibScanCursor = 0;
        this.scheduleNextCalibrationSlice();
      }, delayMs);
    };
    const onMoveEnd = () => {
      this.isInteracting = false;
      // Chỉ kích hoạt lại hiệu chuẩn DEM ngoài vòng render sau khi camera dừng hẳn 260ms
      scheduleCalibrationPass(260);
      this.map?.triggerRepaint();
    };
    const onSourceData = (e: any) => {
      if (e?.sourceId === 'terrain-source' && e?.isSourceLoaded && !this.isInteracting) {
        if (this.calibDebounceId === null && this.calibSliceTimerId === null) {
          scheduleCalibrationPass(320);
        }
      }
    };

    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);
    map.on('sourcedata', onSourceData);

    let loadTriggered = false;
    let fallbackTimer: number | null = null;
    const startHydroLoad = () => {
      if (loadTriggered) return;
      loadTriggered = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      const exportManager = RiverExportManager.getInstance();
      Promise.all([
        hydroFloodSpreadEngine.ensureLoaded(),
        exportManager.ensureProjectCatalogLoaded().catch(() => false),
      ])
        .then(() => {
          // Đồng bộ sông/hồ tùy biến & đã xóa NGAY TRƯỚC khi build mesh/texture lần đầu (tránh build 2 lần)
          exportManager.syncCustomHydroToEngine();
          hydroFloodSpreadEngine.updateFloodField(this.timelineHour, this.scenario);
          this.buildActiveMeshGeometry();
          this.texturesUploaded = false;
          this.needsDynamicUpload = true;
          this.map?.triggerRepaint();
          scheduleCalibrationPass(300);
        })
        .catch((err) => {
          console.warn('[WaterSurface3DLayer] Không thể nạp raster thủy lực:', err);
        });
    };

    // Nạp lười raster thủy lực sau khi bản đồ vẽ xong khung hình đầu tiên (hoặc tối đa 700ms)
    if (hydroFloodSpreadEngine.isLoaded()) {
      startHydroLoad();
    } else {
      map.once('idle', startHydroLoad);
      fallbackTimer = window.setTimeout(startHydroLoad, 700);
    }

    this.eventCleanup = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      map.off('idle', startHydroLoad);
      map.off('movestart', onMoveStart);
      map.off('moveend', onMoveEnd);
      map.off('sourcedata', onSourceData);
    };
  }

  public onRemove(_map: MapLibreMap, gl: WebGLRenderingContext | WebGL2RenderingContext): void {
    if (this.idleTimerId !== null) {
      window.clearTimeout(this.idleTimerId);
      this.idleTimerId = null;
    }
    if (this.calibDebounceId !== null) {
      window.clearTimeout(this.calibDebounceId);
      this.calibDebounceId = null;
    }
    if (this.calibSliceTimerId !== null) {
      window.clearTimeout(this.calibSliceTimerId);
      this.calibSliceTimerId = null;
    }
    this.eventCleanup?.();
    this.eventCleanup = null;

    const gl2 = gl as WebGL2RenderingContext;
    for (const prog of this.programCache.values()) {
      gl2.deleteProgram(prog);
    }
    this.programCache.clear();
    this.uniformCache.clear();
    if (this.vao) gl2.deleteVertexArray(this.vao);
    if (this.vbo) gl2.deleteBuffer(this.vbo);
    if (this.ibo) gl2.deleteBuffer(this.ibo);
    if (this.staticTex) gl2.deleteTexture(this.staticTex);
    if (this.dynamicTex) gl2.deleteTexture(this.dynamicTex);
    if (this.calibTex) gl2.deleteTexture(this.calibTex);
    this.vao = null;
    this.vbo = null;
    this.ibo = null;
    this.staticTex = null;
    this.dynamicTex = null;
    this.calibTex = null;
    this.calibTexAllocated = false;
    this.gl = null;
    this.map = null;
  }

  private buildActiveMeshGeometry(): void {
    const gl = this.gl;
    if (!gl || !hydroFloodSpreadEngine.isLoaded()) return;

    const meta = hydroFloodSpreadEngine.getMeta();
    const staticRGBA = hydroFloodSpreadEngine.getStaticTextureRGBA();
    if (!meta || !staticRGBA) return;

    const { rows, cols, cellWidth, cellHeight } = meta.dimensions;
    const { west, north } = meta.bounds;

    const blockRows = Math.ceil(rows / BLOCK_SIZE);
    const blockCols = Math.ceil(cols / BLOCK_SIZE);
    const activeBlockFlag = new Uint8Array(blockRows * blockCols);

    for (let r = 0; r < rows; r++) {
      const br = (r / BLOCK_SIZE) | 0;
      const rowBase = r * cols;
      for (let c = 0; c < cols; c++) {
        const tag = staticRGBA[(rowBase + c) * 4 + 2];
        if (tag >= 128) {
          const bc = (c / BLOCK_SIZE) | 0;
          activeBlockFlag[br * blockCols + bc] = 1;
        }
      }
    }

    // Nới 1 block viền cho nội suy Cubic B-Spline
    const dilatedBlockFlag = new Uint8Array(activeBlockFlag);
    for (let br = 0; br < blockRows; br++) {
      for (let bc = 0; bc < blockCols; bc++) {
        if (activeBlockFlag[br * blockCols + bc]) {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              const nr = br + dr;
              const nc = bc + dc;
              if (nr >= 0 && nr < blockRows && nc >= 0 && nc < blockCols) {
                dilatedBlockFlag[nr * blockCols + nc] = 1;
              }
            }
          }
        }
      }
    }

    const activeBlocks: Array<{ br: number; bc: number }> = [];
    for (let br = 0; br < blockRows; br++) {
      for (let bc = 0; bc < blockCols; bc++) {
        if (dilatedBlockFlag[br * blockCols + bc]) {
          activeBlocks.push({ br, bc });
        }
      }
    }

    this.activeBlockCoords = activeBlocks;
    this.calibRows = blockRows;
    this.calibCols = blockCols;
    this.calibGrid = new Float32Array(blockRows * blockCols);
    this.calibBytesScratch = new Uint8Array(blockRows * blockCols * 4);
    this.calibTexAllocated = false;
    this.calibScanCursor = 0;
    this.calibPassPending = true;
    this.calibTexDirty = true;

    const vertsPerBlock = (SUBGRID + 1) * (SUBGRID + 1);
    const indicesPerBlock = SUBGRID * SUBGRID * 6;
    const vertices = new Float32Array(activeBlocks.length * vertsPerBlock * 4);
    const allIndices = new Uint32Array(activeBlocks.length * indicesPerBlock);

    let vCursor = 0;
    let iCursor = 0;

    for (let b = 0; b < activeBlocks.length; b++) {
      const { br, bc } = activeBlocks[b];
      const baseVertex = b * vertsPerBlock;

      const rStart = br * BLOCK_SIZE;
      const rEnd = Math.min(rows - 1, (br + 1) * BLOCK_SIZE);
      const cStart = bc * BLOCK_SIZE;
      const cEnd = Math.min(cols - 1, (bc + 1) * BLOCK_SIZE);

      for (let sy = 0; sy <= SUBGRID; sy++) {
        const ty = sy / SUBGRID;
        const rFloat = rStart + ty * (rEnd - rStart);
        const vTex = (rFloat + 0.5) / rows;
        const lat = north - (rFloat + 0.5) * cellHeight;

        for (let sx = 0; sx <= SUBGRID; sx++) {
          const tx = sx / SUBGRID;
          const cFloat = cStart + tx * (cEnd - cStart);
          const uTex = (cFloat + 0.5) / cols;
          const lon = west + (cFloat + 0.5) * cellWidth;

          const mc = maplibregl.MercatorCoordinate.fromLngLat([lon, lat], 0);
          vertices[vCursor++] = mc.x;
          vertices[vCursor++] = mc.y;
          vertices[vCursor++] = uTex;
          vertices[vCursor++] = vTex;
        }
      }

      for (let sy = 0; sy < SUBGRID; sy++) {
        for (let sx = 0; sx < SUBGRID; sx++) {
          const i00 = baseVertex + sy * (SUBGRID + 1) + sx;
          const i10 = i00 + 1;
          const i01 = i00 + (SUBGRID + 1);
          const i11 = i01 + 1;
          allIndices[iCursor++] = i00;
          allIndices[iCursor++] = i01;
          allIndices[iCursor++] = i10;
          allIndices[iCursor++] = i10;
          allIndices[iCursor++] = i01;
          allIndices[iCursor++] = i11;
        }
      }
    }

    this.blockIndexTemplates = allIndices;
    this.packedIndicesScratch = new Uint32Array(allIndices.length);
    this.lastWetBlocksVersion = -1;

    if (!this.vao) this.vao = gl.createVertexArray();
    if (!this.vbo) this.vbo = gl.createBuffer();
    if (!this.ibo) this.ibo = gl.createBuffer();

    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);

    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 16, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 16, 8);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, allIndices, gl.DYNAMIC_DRAW);

    gl.bindVertexArray(null);
    this.indexCount = allIndices.length;
    this.texRows = rows;
    this.texCols = cols;
    this.syncActiveWetIndexBuffer(gl);
  }

  /**
   * Nén lại IndexBuffer để GPU chỉ vẽ những block 16x16 đang chứa nước (và viền 1 block xung quanh).
   * Ở trạng thái tĩnh T0, số tam giác cần dựng giảm ~70%.
   */
  private syncActiveWetIndexBuffer(gl: WebGL2RenderingContext): void {
    const wetInfo = hydroFloodSpreadEngine.getBlockWetInfo();
    if (
      !this.ibo ||
      !this.blockIndexTemplates ||
      !this.packedIndicesScratch ||
      !wetInfo.blockWetCounts ||
      wetInfo.version === this.lastWetBlocksVersion
    ) {
      return;
    }

    this.lastWetBlocksVersion = wetInfo.version;
    const { blockCols, blockWetCounts } = wetInfo;
    const indicesPerBlock = SUBGRID * SUBGRID * 6;
    const src = this.blockIndexTemplates;
    const dst = this.packedIndicesScratch;
    let outOffset = 0;

    for (let b = 0; b < this.activeBlockCoords.length; b++) {
      const { br, bc } = this.activeBlockCoords[b];
      if (blockWetCounts[br * blockCols + bc] > 0) {
        const start = b * indicesPerBlock;
        dst.set(src.subarray(start, start + indicesPerBlock), outOffset);
        outOffset += indicesPerBlock;
      }
    }

    if (this.vao) gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, dst.subarray(0, outOffset), gl.DYNAMIC_DRAW);
    if (this.vao) gl.bindVertexArray(null);
    this.indexCount = outOffset;
  }

  /**
   * Lập lịch hiệu chuẩn độ cao Terrarium <-> FABDEM NGOÀI vòng render() với ngân sách thời gian <= 2ms/lô.
   * Triệt tiêu hoàn toàn hiện tượng giật 1-5 FPS do gọi queryTerrainElevation hàng trăm lần trong render().
   */
  private scheduleNextCalibrationSlice(): void {
    if (
      typeof window === 'undefined' ||
      this.isInteracting ||
      !this.calibPassPending ||
      this.calibSliceTimerId !== null
    ) {
      return;
    }
    this.calibSliceTimerId = window.setTimeout(() => {
      this.calibSliceTimerId = null;
      this.runTerrainCalibrationSlice();
    }, 24);
  }

  private runTerrainCalibrationSlice(): void {
    if (
      this.isInteracting ||
      !this.calibPassPending ||
      !this.map ||
      !this.calibGrid ||
      this.activeBlockCoords.length === 0 ||
      !this.map.getTerrain()
    ) {
      return;
    }
    const meta = hydroFloodSpreadEngine.getMeta();
    if (!meta) return;

    const { rows, cols, cellWidth, cellHeight } = meta.dimensions;
    const { west, north } = meta.bounds;
    const total = this.activeBlockCoords.length;
    const exag = this.map.getTerrain()?.exaggeration ?? 1.0;

    const sliceStart = performance.now();
    const MAX_SLICE_MS = 2.0;
    const MAX_BLOCKS_PER_SLICE = 28;
    let updated = false;
    let processed = 0;

    while (
      this.calibScanCursor < total &&
      processed < MAX_BLOCKS_PER_SLICE &&
      performance.now() - sliceStart < MAX_SLICE_MS
    ) {
      const { br, bc } = this.activeBlockCoords[this.calibScanCursor++];
      processed++;
      const r = Math.min(rows - 1, br * BLOCK_SIZE + (BLOCK_SIZE >> 1));
      const c = Math.min(cols - 1, bc * BLOCK_SIZE + (BLOCK_SIZE >> 1));
      const lon = west + (c + 0.5) * cellWidth;
      const lat = north - (r + 0.5) * cellHeight;
      const terrariumElev = this.map.queryTerrainElevation([lon, lat]);
      if (terrariumElev !== null && isFinite(terrariumElev)) {
        const pt = hydroFloodSpreadEngine.getStaticTerrainSample(lon, lat);
        if (pt) {
          const unscaledTerrarium = terrariumElev / Math.max(0.1, exag);
          const diff = Math.max(0.0, Math.min(18.0, unscaledTerrarium - pt.demElevation_m));
          const cellIdx = br * this.calibCols + bc;
          if (Math.abs(this.calibGrid[cellIdx] - diff) > 0.15) {
            this.calibGrid[cellIdx] = diff;
            updated = true;
          }
        }
      }
    }

    if (this.calibScanCursor >= total) {
      this.calibPassPending = false;
    }
    if (updated) {
      this.calibTexDirty = true;
      this.map.triggerRepaint();
    }
    if (this.calibPassPending && !this.isInteracting) {
      this.scheduleNextCalibrationSlice();
    }
  }

  private syncTextures(gl: WebGL2RenderingContext): boolean {
    if (!hydroFloodSpreadEngine.isLoaded()) return false;
    const staticRGBA = hydroFloodSpreadEngine.getStaticTextureRGBA();
    const dynamicRGBA = hydroFloodSpreadEngine.getDynamicTextureRGBA();
    if (!staticRGBA || !dynamicRGBA || this.texCols <= 0 || this.texRows <= 0) return false;

    if (!this.staticTex) this.staticTex = gl.createTexture();
    if (!this.dynamicTex) this.dynamicTex = gl.createTexture();
    if (!this.calibTex) this.calibTex = gl.createTexture();

    // Chỉ đặt trạng thái pixelStorei khi thực sự có dữ liệu cần upload (KHÔNG gọi gl.getParameter() gây CPU-GPU stall!)
    const willUploadAnything = !this.texturesUploaded || this.needsDynamicUpload || (this.calibTexDirty && this.calibGrid && this.calibCols > 0 && this.calibRows > 0);
    if (!willUploadAnything) return true;

    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);

    if (!this.texturesUploaded) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.staticTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        this.texCols,
        this.texRows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        staticRGBA
      );

      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dynamicTex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA8,
        this.texCols,
        this.texRows,
        0,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        dynamicRGBA
      );

      this.texturesUploaded = true;
      this.needsDynamicUpload = false;
      this.requiresFullDynamicUpload = false;
      this.pendingDirtyRect = null;
      this.syncActiveWetIndexBuffer(gl);
    } else if (this.needsDynamicUpload) {
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, this.dynamicTex);
      const dirty = this.requiresFullDynamicUpload ? null : this.pendingDirtyRect;
      if (dirty && dirty.maxRow >= dirty.minRow && dirty.maxCol >= dirty.minCol) {
        const subW = dirty.maxCol - dirty.minCol + 1;
        const subH = dirty.maxRow - dirty.minRow + 1;
        const neededBytes = subW * subH * 4;
        if (!this.subBufScratch || this.subBufScratch.length < neededBytes) {
          this.subBufScratch = new Uint8Array(neededBytes);
        }
        const subBuf = this.subBufScratch.subarray(0, neededBytes);
        for (let r = 0; r < subH; r++) {
          const srcStart = ((dirty.minRow + r) * this.texCols + dirty.minCol) * 4;
          subBuf.set(dynamicRGBA.subarray(srcStart, srcStart + subW * 4), r * subW * 4);
        }
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          dirty.minCol,
          dirty.minRow,
          subW,
          subH,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          subBuf
        );
      } else {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          this.texCols,
          this.texRows,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          dynamicRGBA
        );
      }
      this.needsDynamicUpload = false;
      this.requiresFullDynamicUpload = false;
      this.pendingDirtyRect = null;
      this.syncActiveWetIndexBuffer(gl);
    }

    if (this.calibTexDirty && this.calibGrid && this.calibCols > 0 && this.calibRows > 0) {
      if (!this.calibBytesScratch || this.calibBytesScratch.length !== this.calibGrid.length * 4) {
        this.calibBytesScratch = new Uint8Array(this.calibGrid.length * 4);
      }
      const calibBytes = this.calibBytesScratch;
      for (let i = 0; i < this.calibGrid.length; i++) {
        const norm = Math.max(0, Math.min(255, Math.round((this.calibGrid[i] / 18.0) * 255)));
        calibBytes[i * 4] = norm;
        calibBytes[i * 4 + 3] = 255;
      }
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, this.calibTex);
      if (!this.calibTexAllocated) {
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texImage2D(
          gl.TEXTURE_2D,
          0,
          gl.RGBA8,
          this.calibCols,
          this.calibRows,
          0,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          calibBytes
        );
        this.calibTexAllocated = true;
      } else {
        gl.texSubImage2D(
          gl.TEXTURE_2D,
          0,
          0,
          0,
          this.calibCols,
          this.calibRows,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          calibBytes
        );
      }
      this.calibTexDirty = false;
    }

    return true;
  }

  private getOrCreateProgram(
    gl: WebGL2RenderingContext,
    shaderData: CustomRenderMethodInput['shaderData']
  ): WebGLProgram | null {
    const existing = this.programCache.get(shaderData.variantName);
    if (existing) return existing;

    const vertexSource = `#version 300 es
      ${shaderData.vertexShaderPrelude}
      ${shaderData.define}

      layout(location = 0) in vec2 a_mercator;
      layout(location = 1) in vec2 a_uv;

      uniform sampler2D u_staticTex;
      uniform sampler2D u_dynamicTex;
      uniform sampler2D u_calibTex;
      uniform vec2 u_texSize;
      uniform float u_exaggeration;
      uniform float u_meterToMercator;
      uniform float u_terrainLiftM;

      out vec2 v_uv;
      out vec2 v_mercator;
      out float v_vertexDepth;

      float decode16(vec4 t) {
        float lo = floor(t.r * 255.0 + 0.5);
        float hi = floor(t.g * 255.0 + 0.5);
        return ((lo + hi * 256.0) - 5000.0) * 0.1;
      }

      void main() {
        v_uv = a_uv;
        v_mercator = a_mercator;

        ivec2 maxC = ivec2(u_texSize) - ivec2(1);
        ivec2 tc = clamp(ivec2(floor(a_uv * u_texSize)), ivec2(0), maxC);
        float dem_m = decode16(texelFetch(u_staticTex, tc, 0));

        // Tính mực nước thực tế WSE = max(DEM_k + depth_k) tại các ô có nước lân cận
        // để mặt nước nằm phẳng theo cao trình mực nước thay vì đội vách bờ sông lên cao
        float maxD = -1.0;
        float maxWetWse = -9999.0;
        ivec2 offsets[9] = ivec2[9](
          ivec2(0, 0),
          ivec2(1, 0),
          ivec2(-1, 0),
          ivec2(0, 1),
          ivec2(0, -1),
          ivec2(1, 1),
          ivec2(-1, 1),
          ivec2(1, -1),
          ivec2(-1, -1)
        );
        for (int k = 0; k < 9; k++) {
          ivec2 ntc = clamp(tc + offsets[k], ivec2(0), maxC);
          float dk = decode16(texelFetch(u_dynamicTex, ntc, 0));
          maxD = max(maxD, dk);
          if (dk > -0.05) {
            float demk = decode16(texelFetch(u_staticTex, ntc, 0));
            maxWetWse = max(maxWetWse, demk + dk);
          }
        }

        float calib = texture(u_calibTex, a_uv).r * 18.0;
        float baseElev = (maxD > -0.05 && maxWetWse > -9000.0) ? maxWetWse : dem_m;
        // Giữ các đỉnh khô sát mép nước nằm cùng mặt phẳng cao trình với mặt nước (tránh gập chéo tam giác xuyên đất gây răng cưa)
        float shoreBlend = smoothstep(-2.5, -0.05, maxD);
        float waterElev = baseElev + calib + u_terrainLiftM * shoreBlend;

        v_vertexDepth = maxD;
        gl_Position = projectTileFor3D(a_mercator, waterElev * u_exaggeration * u_meterToMercator);
      }
    `;

    const fragmentSource = `#version 300 es
      precision highp float;

      uniform sampler2D u_staticTex;
      uniform sampler2D u_dynamicTex;
      uniform vec2 u_texSize;
      uniform float u_time;
      uniform vec2 u_sunDir;
      uniform float u_styleMode;
      uniform float u_fastPath;

      in vec2 v_uv;
      in vec2 v_mercator;
      in float v_vertexDepth;

      out vec4 fragColor;

      float decode16(vec4 t) {
        float lo = floor(t.r * 255.0 + 0.5);
        float hi = floor(t.g * 255.0 + 0.5);
        return ((lo + hi * 256.0) - 5000.0) * 0.1;
      }

      vec4 bsplineWeights(float t) {
        float t2 = t * t;
        float t3 = t2 * t;
        float omt = 1.0 - t;
        return vec4(
          (omt * omt * omt) / 6.0,
          (3.0 * t3 - 6.0 * t2 + 4.0) / 6.0,
          (-3.0 * t3 + 3.0 * t2 + 3.0 * t + 1.0) / 6.0,
          t3 / 6.0
        );
      }

      // Chỉ đọc duy nhất u_dynamicTex (16 tap) thay vì 32 tap + phép lượng giác trong vòng lặp
      float sampleSmoothDepth(vec2 uv) {
        vec2 coord = uv * u_texSize - 0.5;
        vec2 base = floor(coord);
        vec2 f = coord - base;

        vec4 wx = bsplineWeights(f.x);
        vec4 wy = bsplineWeights(f.y);

        float sumDepth = 0.0;
        ivec2 maxC = ivec2(u_texSize) - ivec2(1);

        for (int j = -1; j <= 2; j++) {
          float wj = (j == -1) ? wy.x : ((j == 0) ? wy.y : ((j == 1) ? wy.z : wy.w));
          int ry = clamp(int(base.y) + j, 0, maxC.y);
          float rowSum = 0.0;
          rowSum += decode16(texelFetch(u_dynamicTex, ivec2(clamp(int(base.x) - 1, 0, maxC.x), ry), 0)) * wx.x;
          rowSum += decode16(texelFetch(u_dynamicTex, ivec2(clamp(int(base.x),     0, maxC.x), ry), 0)) * wx.y;
          rowSum += decode16(texelFetch(u_dynamicTex, ivec2(clamp(int(base.x) + 1, 0, maxC.x), ry), 0)) * wx.z;
          rowSum += decode16(texelFetch(u_dynamicTex, ivec2(clamp(int(base.x) + 2, 0, maxC.x), ry), 0)) * wx.w;
          sumDepth += rowSum * wj;
        }
        return sumDepth;
      }

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        // Loại bỏ tức thời tam giác vùng khô hoàn toàn trước khi lấy mẫu B-Spline
        if (v_vertexDepth < -0.38) {
          discard;
        }

        ivec2 maxC = ivec2(u_texSize) - ivec2(1);
        vec2 texCoord = v_uv * u_texSize - 0.5;
        ivec2 baseTc = ivec2(floor(texCoord));
        vec2 fTc = clamp(texCoord - vec2(baseTc), 0.0, 1.0);
        ivec2 tc00 = clamp(baseTc, ivec2(0), maxC);
        ivec2 tc10 = clamp(baseTc + ivec2(1, 0), ivec2(0), maxC);
        ivec2 tc01 = clamp(baseTc + ivec2(0, 1), ivec2(0), maxC);
        ivec2 tc11 = clamp(baseTc + ivec2(1, 1), ivec2(0), maxC);

        float b00 = texelFetch(u_staticTex, tc00, 0).b;
        float b10 = texelFetch(u_staticTex, tc10, 0).b;
        float b01 = texelFetch(u_staticTex, tc01, 0).b;
        float b11 = texelFetch(u_staticTex, tc11, 0).b;
        float smoothStatB = mix(mix(b00, b10, fTc.x), mix(b01, b11, fTc.x), fTc.y);
        if (smoothStatB < 0.04) {
          discard;
        }

        float depth_m;
        if (u_fastPath > 0.5) {
          float d00 = decode16(texelFetch(u_dynamicTex, tc00, 0));
          float d10 = decode16(texelFetch(u_dynamicTex, tc10, 0));
          float d01 = decode16(texelFetch(u_dynamicTex, tc01, 0));
          float d11 = decode16(texelFetch(u_dynamicTex, tc11, 0));
          depth_m = mix(mix(d00, d10, fTc.x), mix(d01, d11, fTc.x), fTc.y);
        } else {
          depth_m = sampleSmoothDepth(v_uv);
        }
        if (depth_m < -0.10) {
          discard;
        }

        // Lọc mượt song tuyến thay cho step cứng 92m để sông/hồ và vùng trũng hòa quyện tự nhiên
        float s00 = smoothstep(0.85, 0.98, b00);
        float s10 = smoothstep(0.85, 0.98, b10);
        float s01 = smoothstep(0.85, 0.98, b01);
        float s11 = smoothstep(0.85, 0.98, b11);
        float seedWeight = mix(mix(s00, s10, fTc.x), mix(s01, s11, fTc.x), fTc.y);

        float p00 = step(0.49, texelFetch(u_dynamicTex, tc00, 0).a);
        float p10 = step(0.49, texelFetch(u_dynamicTex, tc10, 0).a);
        float p01 = step(0.49, texelFetch(u_dynamicTex, tc01, 0).a);
        float p11 = step(0.49, texelFetch(u_dynamicTex, tc11, 0).a);
        float isPluvial = mix(mix(p00, p10, fTc.x), mix(p01, p11, fTc.x), fTc.y) * (1.0 - seedWeight);

        ivec2 centerTc = clamp(ivec2(floor(v_uv * u_texSize)), ivec2(0), maxC);
        vec4 centerStat = texelFetch(u_staticTex, centerTc, 0);
        float fByte = centerStat.a * 255.0;
        vec2 flowVec = vec2(0.7, -0.4);
        if (fByte < 254.5) {
          float ang = (fByte / 254.0) * 6.2831853;
          flowVec = vec2(cos(ang), sin(ang));
        }

        float fw = max(fwidth(depth_m), 0.018);
        float dampBand = smoothstep(-0.12, 0.02, depth_m) * (1.0 - smoothstep(0.02, 0.12, depth_m));
        float waterMask = smoothstep(-0.02 - fw, 0.04 + fw, depth_m);
        float posDepth = max(0.0, depth_m);

        // Bảng màu thủy văn xanh neon hài hòa theo từng chế độ nền (0 = Satellite, 1 = Hypsometric, 2 = Dark Monochrome)
        vec3 cShallow = vec3(0.00, 0.96, 1.00);
        vec3 cMedium  = vec3(0.00, 0.80, 1.00);
        vec3 cDeep    = vec3(0.00, 0.62, 0.98);
        vec3 cAbyss   = vec3(0.00, 0.48, 0.94);

        if (u_styleMode > 0.5 && u_styleMode < 1.5) {
          // Hypsometric: Xanh neon rực rỡ -> Lam sáng sắc nét trên địa hình cam/vàng
          cShallow = vec3(0.00, 0.95, 1.00);
          cMedium  = vec3(0.00, 0.76, 0.98);
          cDeep    = vec3(0.00, 0.56, 0.96);
          cAbyss   = vec3(0.00, 0.42, 0.90);
        } else if (u_styleMode >= 1.5) {
          // Đô thị nền tối: Cyan neon phát sáng mạnh, vùng ngập sâu lam sáng rõ nét
          cShallow = vec3(0.05, 0.98, 1.00);
          cMedium  = vec3(0.00, 0.84, 1.00);
          cDeep    = vec3(0.00, 0.64, 0.98);
          cAbyss   = vec3(0.00, 0.48, 0.92);
        }

        vec3 waterCol = mix(cShallow, cMedium, smoothstep(0.04, 0.55, posDepth));
        waterCol = mix(waterCol, cDeep, smoothstep(0.55, 1.50, posDepth));
        waterCol = mix(waterCol, cAbyss, smoothstep(1.50, 3.20, posDepth));

        // Sắc thái riêng cho vùng tụ mưa trũng kín nội đô (hồng san hô -> đỏ thẫm theo độ sâu)
        vec3 pShallow = vec3(0.98, 0.52, 0.60);
        vec3 pMedium  = vec3(0.92, 0.30, 0.42);
        vec3 pDeep    = vec3(0.76, 0.14, 0.26);
        vec3 pluvialCol = mix(pShallow, pMedium, smoothstep(0.05, 0.65, posDepth));
        pluvialCol = mix(pluvialCol, pDeep, smoothstep(0.65, 1.80, posDepth));
        waterCol = mix(waterCol, pluvialCol, isPluvial);

        // Giữ sắc xanh cyan đồng nhất cho sông & hồ chứa ở mọi độ sâu, tránh mảng xanh đậm nặng nề
        vec3 naturalChannelTint = (u_styleMode >= 1.5)
          ? vec3(0.00, 0.92, 1.00)
          : vec3(0.00, 0.86, 1.00);
        waterCol = mix(waterCol, naturalChannelTint, seedWeight * 0.65);

        if (u_fastPath < 0.5) {
          vec2 worldP = v_mercator * 32000.0;
          float w1 = valueNoise(worldP - flowVec * (u_time * 0.55));
          float w2 = valueNoise(worldP * 1.7 + vec2(-flowVec.y, flowVec.x) * (u_time * 0.32));
          float ripple = (w1 * 0.6 + w2 * 0.4) - 0.5;

          vec2 waveGrad = vec2(w1 - 0.5, w2 - 0.5);
          float spec = pow(max(0.0, dot(normalize(vec2(0.45, 0.55) + waveGrad * 0.45), normalize(u_sunDir))), 10.0);
          float rippleScale = (u_styleMode > 0.5 && u_styleMode < 1.5) ? 0.45 : 1.0;
          float shimmer = ripple * 0.08 * rippleScale * smoothstep(0.04, 0.45, posDepth);
          waterCol += vec3(0.18, 0.30, 0.38) * spec * 0.6 * rippleScale + shimmer;

          float shoreFoam = smoothstep(0.01, 0.05, depth_m) * (1.0 - smoothstep(0.05, 0.14, depth_m));
          waterCol = mix(waterCol, vec3(0.32, 0.98, 1.00), shoreFoam * 0.42);
        }

        float baseAlphaMin = (u_styleMode > 0.5) ? 0.92 : 0.90;
        float baseAlphaMax = 0.98;
        float waterAlpha = mix(baseAlphaMin, baseAlphaMax, smoothstep(0.03, 1.40, posDepth)) * waterMask;
        vec3 dampCol = vec3(0.00, 0.52, 0.82);
        float dampAlpha = dampBand * 0.58;

        vec3 finalRgb = mix(dampCol, waterCol, waterMask);
        float finalAlpha = clamp(max(waterAlpha, dampAlpha), 0.0, 0.98);

        fragColor = vec4(finalRgb * finalAlpha, finalAlpha);
      }
    `;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, vertexSource);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    if (!vs || !fs) return null;

    const program = gl.createProgram();
    if (!program) return null;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error('[WaterSurface3DLayer] Link error:', gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return null;
    }

    this.programCache.set(shaderData.variantName, program);
    this.uniformCache.set(program, {
      u_projection_matrix: gl.getUniformLocation(program, 'u_projection_matrix'),
      u_projection_tile_mercator_coords: gl.getUniformLocation(program, 'u_projection_tile_mercator_coords'),
      u_projection_clipping_plane: gl.getUniformLocation(program, 'u_projection_clipping_plane'),
      u_projection_transition: gl.getUniformLocation(program, 'u_projection_transition'),
      u_projection_fallback_matrix: gl.getUniformLocation(program, 'u_projection_fallback_matrix'),
      u_staticTex: gl.getUniformLocation(program, 'u_staticTex'),
      u_dynamicTex: gl.getUniformLocation(program, 'u_dynamicTex'),
      u_calibTex: gl.getUniformLocation(program, 'u_calibTex'),
      u_texSize: gl.getUniformLocation(program, 'u_texSize'),
      u_exaggeration: gl.getUniformLocation(program, 'u_exaggeration'),
      u_meterToMercator: gl.getUniformLocation(program, 'u_meterToMercator'),
      u_terrainLiftM: gl.getUniformLocation(program, 'u_terrainLiftM'),
      u_time: gl.getUniformLocation(program, 'u_time'),
      u_sunDir: gl.getUniformLocation(program, 'u_sunDir'),
      u_styleMode: gl.getUniformLocation(program, 'u_styleMode'),
      u_fastPath: gl.getUniformLocation(program, 'u_fastPath'),
    });
    return program;
  }

  private compileShader(gl: WebGL2RenderingContext, type: number, src: string): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('[WaterSurface3DLayer] Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  public render(
    rawGl: WebGLRenderingContext | WebGL2RenderingContext,
    options: CustomRenderMethodInput
  ): void {
    if (!this.visible || !hydroFloodSpreadEngine.isLoaded() || this.indexCount === 0 || !this.vao) {
      return;
    }

    const gl = rawGl as WebGL2RenderingContext;
    if (!this.syncTextures(gl)) return;

    const program = this.getOrCreateProgram(gl, options.shaderData);
    if (!program) return;

    gl.useProgram(program);

    const uniforms = this.uniformCache.get(program);
    if (!uniforms) return;

    if (uniforms.u_projection_matrix) {
      gl.uniformMatrix4fv(uniforms.u_projection_matrix, false, options.defaultProjectionData.mainMatrix);
    }
    if (uniforms.u_projection_tile_mercator_coords) {
      gl.uniform4fv(
        uniforms.u_projection_tile_mercator_coords,
        options.defaultProjectionData.tileMercatorCoords
      );
    }
    if (uniforms.u_projection_clipping_plane) {
      gl.uniform4fv(uniforms.u_projection_clipping_plane, options.defaultProjectionData.clippingPlane);
    }
    if (uniforms.u_projection_transition) {
      gl.uniform1f(uniforms.u_projection_transition, options.defaultProjectionData.projectionTransition);
    }
    if (uniforms.u_projection_fallback_matrix) {
      gl.uniformMatrix4fv(
        uniforms.u_projection_fallback_matrix,
        false,
        options.defaultProjectionData.fallbackMatrix
      );
    }

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.staticTex);
    if (uniforms.u_staticTex) gl.uniform1i(uniforms.u_staticTex, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.dynamicTex);
    if (uniforms.u_dynamicTex) gl.uniform1i(uniforms.u_dynamicTex, 1);

    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this.calibTex);
    if (uniforms.u_calibTex) gl.uniform1i(uniforms.u_calibTex, 2);

    if (uniforms.u_texSize) gl.uniform2f(uniforms.u_texSize, this.texCols, this.texRows);

    const exag = this.map?.getTerrain()?.exaggeration ?? 1.0;
    if (uniforms.u_exaggeration) gl.uniform1f(uniforms.u_exaggeration, exag);
    const zoom = this.map?.getZoom() ?? 9.5;
    if (uniforms.u_meterToMercator) {
      const centerLat = this.map?.getCenter().lat ?? 12.0;
      const meterToMercator =
        1.0 / (2.0 * Math.PI * 6378137.0 * Math.max(0.1, Math.cos((centerLat * Math.PI) / 180.0)));
      gl.uniform1f(uniforms.u_meterToMercator, meterToMercator);
    }
    if (uniforms.u_terrainLiftM) {
      // Toàn cảnh zoom thấp: nâng khỏi tam giác địa hình thô (~26m); cận cảnh đô thị: nâng nhẹ 6.5m vượt nhiễu mái nhà/tán cây DSM
      const tZoom = Math.max(0, Math.min(1, (zoom - 9.8) / (13.5 - 9.8)));
      const smoothT = tZoom * tZoom * (3 - 2 * tZoom);
      const liftM = 26.0 * (1 - smoothT) + 6.5 * smoothT;
      gl.uniform1f(uniforms.u_terrainLiftM, liftM);
    }

    const nowMs = performance.now();
    const elapsedSec = (nowMs - this.startTimeMs) * 0.001;
    if (uniforms.u_time) gl.uniform1f(uniforms.u_time, elapsedSec);

    if (nowMs - this.lastSunUpdateMs > 30_000) {
      this.lastSunUpdateMs = nowMs;
      const sun = TerrainController.getHillshadeSettings();
      const sunRad = (sun.illuminationDirection * Math.PI) / 180;
      this.cachedSunDir = [Math.sin(sunRad), Math.cos(sunRad)];
    }
    if (uniforms.u_sunDir) gl.uniform2f(uniforms.u_sunDir, this.cachedSunDir[0], this.cachedSunDir[1]);
    if (uniforms.u_styleMode) gl.uniform1f(uniforms.u_styleMode, this.styleMode);
    if (uniforms.u_fastPath) {
      gl.uniform1f(
        uniforms.u_fastPath,
        this.isInteracting || this.qualityLow || this.adaptiveFastPath ? 1.0 : 0.0
      );
    }

    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-3.0, -3.0);

    gl.bindVertexArray(this.vao);
    gl.drawElements(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_INT, 0);
    gl.bindVertexArray(null);

    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true);

    // Ở trạng thái tĩnh T0 không có lũ: 0 repaint khi đứng yên để tiết kiệm 100% GPU/pin;
    // chỉ tạo gợn sóng nhẹ (250ms) khi đang hiển thị kịch bản lũ động.
    const isStaticT0 = this.timelineHour <= 0 || this.timelineHour >= 72 || this.scenario.hasFlood === false;
    if (!isStaticT0 && (typeof document === 'undefined' || !document.hidden) && !this.isInteracting && !this.qualityLow) {
      if (this.idleTimerId === null && typeof window !== 'undefined') {
        this.idleTimerId = window.setTimeout(() => {
          this.idleTimerId = null;
          if (this.visible && !this.isInteracting) {
            this.map?.triggerRepaint();
          }
        }, 250);
      }
    }
  }
}

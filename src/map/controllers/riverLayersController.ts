/**
 * src/map/controllers/riverLayersController.ts
 * Điều Khiển Bản Đồ 3D - 6 Tầng Thủy Văn Chuyên Sâu FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine) - Map Controller thuần túy (Không JSX null)
 *
 * Quản lý:
 * - L0 & L2: Mạng Sông RiverATLAS 1.256 đoạn (Strahler 1-5, lưu lượng Q, lòng dẫn khuyết sâu)
 * - L4: Mặt Nước 3D & Hồ Chứa LakeATLAS 45 đa giác (31 hồ đập lớn + 14 đoạn mặt nước sông chính PBR)
 * - L5: Trạm trắc diện đáy sông âm Bathymetry (5 trạm sông chính)
 * - L6: Độ sâu ngập đa tần suất HEC-RAS 2D RP10, RP50, RP100
 * - Sentinel-1 SAR Ground Truth & GEBCO Coastal Bathymetry
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type { StrahlerRiverProperties, LakeProperties, FloodDepthProperties, StrahlerFilterType } from '../../types/hydrology.types';
import { WaterSurface3DLayer, WATER_SURFACE_3D_LAYER_ID } from '../layers/WaterSurface3DLayer';
import { RiverExportManager } from '../../models/riverEditor/riverExportManager';
import { SpatialDataLoader } from '../../data/loaders/spatialDataLoader';
import { MapHoverDispatcher } from './mapHoverDispatcher';
import type { FloodScenarioParams } from '../../services/hydroFloodSpreadEngine';
import type { BasemapMode } from './basemapController';

export type { StrahlerRiverProperties, LakeProperties, FloodDepthProperties, StrahlerFilterType };

export const RIVER_SOURCES = {
  RIVERS: 'fvm-hydro-rivers-src',
  WATER_POLY: 'fvm-hydro-water-poly-src',
  LAKES: 'fvm-hydro-lakes-src',
  FLOOD_DEPTH: 'fvm-hydro-flood-depth-src',
  BATHYMETRY: 'fvm-hydro-bathymetry-src',
  SATELLITE_SAR: 'fvm-hydro-satellite-sar-src',
  GEBCO: 'fvm-hydro-gebco-src',
  DYNAMIC_FLOOD: 'fvm-hydro-dynamic-flood-src',
} as const;

export const RIVER_LAYERS = {
  // L4: Mặt Nước 3D & Hồ Chứa LakeATLAS
  WATER_POLY_FILL: 'fvm-hydro-water-poly-fill',
  WATER_POLY_LINE: 'fvm-hydro-water-poly-line',
  WATER_POLY_LABEL: 'fvm-hydro-water-poly-label',
  // Mặt nước liên tục 3D WebGL2 Custom Shader (Sông + Hồ + Vùng ngập kết nối)
  WATER_SURFACE_3D: WATER_SURFACE_3D_LAYER_ID,
  // L0: Lòng dẫn khuyết sâu (Hydro-Carved Trench)
  RIVER_TRENCH: 'fvm-hydro-river-trench',
  // L2: Mạng Sông RiverATLAS
  RIVER_GLOW: 'fvm-hydro-river-glow',
  RIVER_LINE: 'fvm-hydro-river-line',
  RIVER_LABEL: 'fvm-hydro-river-label',
  // L6: HEC-RAS Flood Depth
  FLOOD_FILL: 'fvm-hydro-flood-fill',
  FLOOD_LINE: 'fvm-hydro-flood-line',
  FLOOD_LABEL: 'fvm-hydro-flood-label',
  // L6 Động: Đa giác lan tỏa ngập lũ theo thời gian thực (Dynamic Spreading)
  DYNAMIC_FLOOD_FILL: 'fvm-hydro-dynamic-flood-fill',
  DYNAMIC_FLOOD_LINE: 'fvm-hydro-dynamic-flood-line',
  // Vệ tinh Radar Sentinel-1 SAR thực tế
  SAR_FILL: 'fvm-hydro-sar-fill',
  SAR_LINE: 'fvm-hydro-sar-line',
  SAR_LABEL: 'fvm-hydro-sar-label',
  // L5: Bathymetry Cross Section Stations
  BATHY_CIRCLES: 'fvm-hydro-bathy-circles',
  BATHY_LABELS: 'fvm-hydro-bathy-labels',
  // GEBCO Đo sâu Thềm lục địa & Cửa vịnh
  GEBCO_FILL: 'fvm-hydro-gebco-fill',
  GEBCO_LINE: 'fvm-hydro-gebco-line',
  GEBCO_LABEL: 'fvm-hydro-gebco-label',
} as const;

export interface RiverLayerOptions {
  showCenterlines?: boolean;
  showBanks?: boolean;
  showWaterSurface?: boolean;
  showBathymetry?: boolean;
  showCoastalBathymetry?: boolean;
  showFloodDepth?: boolean;
  showSatelliteCompare?: boolean;
  naturalWaterMode?: boolean;
  basemapMode?: BasemapMode;
  timelineHour?: number;
  strahlerFilter?: StrahlerFilterType;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  scenarioParams?: FloodScenarioParams;
  onSelectRiver?: (river: StrahlerRiverProperties) => void;
  onSelectLake?: (lake: LakeProperties) => void;
  onSelectStation?: (stationId: string) => void;
  onSelectFloodZone?: (zone: FloodDepthProperties) => void;
}

export class RiverLayersController {
  private static registeredEvents = new WeakMap<MapLibreMap, () => void>();
  private static waterSurfaceLayers = new WeakMap<MapLibreMap, WaterSurface3DLayer>();
  private static minorRiversLoaded = new WeakSet<MapLibreMap>();
  private static minorRiversLoading = new WeakSet<MapLibreMap>();
  private static majorRiversCache = new WeakMap<MapLibreMap, any>();
  private static lazySourceLoaded = new WeakMap<MapLibreMap, Set<string>>();

  private static markLazyLoaded(map: MapLibreMap, key: string): boolean {
    let set = this.lazySourceLoaded.get(map);
    if (!set) {
      set = new Set<string>();
      this.lazySourceLoaded.set(map, set);
    }
    if (set.has(key)) return false;
    set.add(key);
    return true;
  }

  private static async ensureSarLayerLoaded(map: MapLibreMap, visible: boolean): Promise<void> {
    if (!map || !map.style) return;
    if (!map.getSource(RIVER_SOURCES.SATELLITE_SAR)) {
      if (!this.markLazyLoaded(map, 'sar')) return;
      try {
        const sarData = await SpatialDataLoader.loadGeoJson<any>(
          '/data/flood/sentinel1_flood_groundtruth_2017.geojson',
          'fvm_sentinel1_sar_v1'
        );
        if (!map.style || map.getSource(RIVER_SOURCES.SATELLITE_SAR)) return;
        map.addSource(RIVER_SOURCES.SATELLITE_SAR, { type: 'geojson', data: sarData });
        const vis = visible ? 'visible' : 'none';
        if (!map.getLayer(RIVER_LAYERS.SAR_FILL)) {
          map.addLayer({
            id: RIVER_LAYERS.SAR_FILL,
            type: 'fill',
            source: RIVER_SOURCES.SATELLITE_SAR,
            layout: { visibility: vis },
            paint: { 'fill-color': '#06b6d4', 'fill-opacity': 0.45 },
          });
        }
        if (!map.getLayer(RIVER_LAYERS.SAR_LINE)) {
          map.addLayer({
            id: RIVER_LAYERS.SAR_LINE,
            type: 'line',
            source: RIVER_SOURCES.SATELLITE_SAR,
            layout: { visibility: vis, 'line-join': 'round', 'line-cap': 'round' },
            paint: {
              'line-color': '#22d3ee',
              'line-width': 2.2,
              'line-dasharray': [4, 2],
              'line-opacity': 0.95,
            },
          });
        }
      } catch (err) {
        this.lazySourceLoaded.get(map)?.delete('sar');
        console.warn('[RiverLayersController] Lỗi nạp lười SAR:', err);
      }
    }
  }

  private static async ensureGebcoLayerLoaded(map: MapLibreMap, visible: boolean): Promise<void> {
    if (!map || !map.style) return;
    if (!map.getSource(RIVER_SOURCES.GEBCO)) {
      if (!this.markLazyLoaded(map, 'gebco')) return;
      try {
        const gebcoData = await SpatialDataLoader.loadGeoJson<any>(
          '/data/hydro/gebco_bathymetry_zones.json',
          'fvm_gebco_bathy_v1'
        );
        if (!map.style || map.getSource(RIVER_SOURCES.GEBCO)) return;
        map.addSource(RIVER_SOURCES.GEBCO, { type: 'geojson', data: gebcoData });
        if (!map.getLayer(RIVER_LAYERS.GEBCO_LINE)) {
          map.addLayer({
            id: RIVER_LAYERS.GEBCO_LINE,
            type: 'line',
            source: RIVER_SOURCES.GEBCO,
            layout: { visibility: visible ? 'visible' : 'none' },
            paint: {
              'line-color': '#38bdf8',
              'line-width': 1.2,
              'line-dasharray': [3, 2],
              'line-opacity': 0.6,
            },
          });
        }
      } catch (err) {
        this.lazySourceLoaded.get(map)?.delete('gebco');
        console.warn('[RiverLayersController] Lỗi nạp lười GEBCO:', err);
      }
    }
  }

  private static async ensureBathymetryLayerLoaded(map: MapLibreMap, visible: boolean): Promise<void> {
    if (!map || !map.style) return;
    if (!map.getSource(RIVER_SOURCES.BATHYMETRY)) {
      if (!this.markLazyLoaded(map, 'bathymetry')) return;
      try {
        const res = await fetch('/data/hydro/khanhhoa_ninhthuan_river_bathymetry.json');
        if (!res.ok) return;
        const data = await res.json();
        const features = (data.stations || []).map((s: any) => ({
          type: 'Feature',
          geometry: { type: 'Point', coordinates: s.coords },
          properties: {
            id: s.id,
            name: s.name,
            river_name: s.river_name,
            bed_min_ele_m: s.bed_min_ele_m,
            river_width_m: s.river_width_m,
          },
        }));
        if (!map.style || map.getSource(RIVER_SOURCES.BATHYMETRY)) return;
        map.addSource(RIVER_SOURCES.BATHYMETRY, {
          type: 'geojson',
          data: { type: 'FeatureCollection', features },
        });
        const vis = visible ? 'visible' : 'none';
        if (!map.getLayer(RIVER_LAYERS.BATHY_CIRCLES)) {
          map.addLayer({
            id: RIVER_LAYERS.BATHY_CIRCLES,
            type: 'circle',
            source: RIVER_SOURCES.BATHYMETRY,
            layout: { visibility: vis },
            paint: {
              'circle-radius': 7.5,
              'circle-color': '#f43f5e',
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#ffffff',
            },
          });
        }
        if (!map.getLayer(RIVER_LAYERS.BATHY_LABELS)) {
          map.addLayer({
            id: RIVER_LAYERS.BATHY_LABELS,
            type: 'symbol',
            source: RIVER_SOURCES.BATHYMETRY,
            layout: {
              visibility: vis,
              'text-field': ['get', 'name'],
              'text-size': 11,
              'text-font': ['Noto Sans Bold'],
              'text-offset': [0, 1.3],
              'text-anchor': 'top',
              'text-allow-overlap': true,
            },
            paint: {
              'text-color': '#fecdd3',
              'text-halo-color': '#881337',
              'text-halo-width': 2,
            },
          });
        }
      } catch (err) {
        this.lazySourceLoaded.get(map)?.delete('bathymetry');
        console.warn('Lỗi nạp lười bathymetry stations:', err);
      }
    }
  }

  private static async ensureMinorRiversLoaded(map: MapLibreMap): Promise<void> {
    if (!map || !map.style || this.minorRiversLoaded.has(map) || this.minorRiversLoading.has(map)) return;
    this.minorRiversLoading.add(map);
    try {
      const exportManager = RiverExportManager.getInstance();
      const [minorData] = await Promise.all([
        SpatialDataLoader.loadGeoJson<any>(
          '/data/hydro/riveratlas_minor_s1_2.geojson',
          'fvm_riveratlas_minor_v2'
        ),
        exportManager.ensureProjectCatalogLoaded(),
      ]);
      const majorData = this.majorRiversCache.get(map);
      const src = map.getSource(RIVER_SOURCES.RIVERS) as any;
      if (src && typeof src.setData === 'function' && minorData && Array.isArray(minorData.features)) {
        const baseFeats = Array.isArray(majorData?.features) ? majorData.features : [];
        // Hợp nhất qua RiverExportManager để lọc 100% sông đã xóa/purge và ghép đủ sông tự vẽ (không tải đúp 1.58MB!)
        const overlay = exportManager.applyOverlayToRiverFeatures([
          ...baseFeats,
          ...minorData.features,
        ]);
        src.setData({
          type: 'FeatureCollection',
          features: overlay.features,
        });
        this.minorRiversLoaded.add(map);
        exportManager.markAppliedForMap(map);
        if (overlay.deletedBaseRivers.length > 0 && exportManager.syncCustomHydroToEngine()) {
          this.refreshWaterSurfaceGeometry(map);
        }
      }
    } catch (err) {
      console.warn('[RiverLayersController] Lỗi nạp lười sông cấp nhỏ:', err);
    } finally {
      this.minorRiversLoading.delete(map);
    }
  }

  /**
   * Khởi tạo và đăng ký toàn bộ Sources & Layers Thủy Văn trên WebGL Map
   */
  public static async setupRiverLayers(
    map: MapLibreMap,
    options: RiverLayerOptions = {}
  ): Promise<void> {
    if (!map || !map.style) return;

    const {
      showCenterlines = true,
      showWaterSurface = true,
      showBathymetry = false,
      showCoastalBathymetry = false,
      naturalWaterMode = true,
      basemapMode = 'satellite',
      strahlerFilter = 'all',
      onSelectRiver,
      onSelectLake,
      onSelectStation,
    } = options;

    // Hợp nhất 1 lượt (1-pass): Nạp song song hồ/sông chính Strahler >= 3 + catalog tùy biến (6 sông, 14 hồ, 41 purgedIds)
    // Áp overlay ngay trước khi addSource -> 0 tải đúp 1.58MB, 0 setData lần 2, bảo toàn 100% chỉnh sửa!
    const exportManager = RiverExportManager.getInstance();
    let waterPolyData: any = null;
    let riversData: any = null;
    try {
      const [waterLoaded, majorRiversLoaded] = await Promise.all([
        SpatialDataLoader.loadGeoJson<any>('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson', 'fvm_water_poly_v2'),
        SpatialDataLoader.loadGeoJson<any>('/data/hydro/riveratlas_major_s3plus.geojson', 'fvm_riveratlas_major_v2'),
        exportManager.ensureProjectCatalogLoaded(),
      ]);
      if (waterLoaded && Array.isArray(waterLoaded.features)) {
        const waterOverlay = exportManager.applyOverlayToWaterFeatures(waterLoaded.features);
        waterPolyData = { ...waterLoaded, features: waterOverlay.features };
      } else {
        waterPolyData = waterLoaded;
      }
      if (majorRiversLoaded && Array.isArray(majorRiversLoaded.features)) {
        this.majorRiversCache.set(map, majorRiversLoaded);
        const riverOverlay = exportManager.applyOverlayToRiverFeatures(majorRiversLoaded.features);
        riversData = { ...majorRiversLoaded, features: riverOverlay.features };
      } else {
        riversData = majorRiversLoaded;
      }
    } catch (err) {
      console.warn('Lỗi nạp GeoJSON thủy văn (major):', err);
    }

    // 1. Source & Layers: L4 Mặt Nước & Hồ Chứa LakeATLAS
    const waterSource = map.getSource(RIVER_SOURCES.WATER_POLY) as any;
    if (!waterSource) {
      map.addSource(RIVER_SOURCES.WATER_POLY, {
        type: 'geojson',
        data: waterPolyData || '/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson',
      });
    } else if (waterPolyData && typeof waterSource.setData === 'function') {
      waterSource.setData(waterPolyData);
    }

    try {
      if (!map.getLayer(RIVER_LAYERS.WATER_POLY_FILL)) {
        map.addLayer({
          id: RIVER_LAYERS.WATER_POLY_FILL,
          type: 'fill',
          source: RIVER_SOURCES.WATER_POLY,
          layout: { visibility: showWaterSurface ? 'visible' : 'none' },
          paint: {
            'fill-color': [
              'case',
              ['has', 'volume_mcm'], '#00e5ff',
              ['has', 'area_km2'], '#00c8ff',
              '#00d4ff',
            ],
            'fill-opacity': 0.84, // Màu xanh neon đậm nét cho hồ chứa kết hợp mặt nước 3D
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp WATER_POLY_FILL:', e);
    }

    try {
      if (!map.getLayer(RIVER_LAYERS.WATER_POLY_LINE)) {
        map.addLayer({
          id: RIVER_LAYERS.WATER_POLY_LINE,
          type: 'line',
          source: RIVER_SOURCES.WATER_POLY,
          layout: { visibility: showWaterSurface ? 'visible' : 'none' },
          paint: {
            'line-color': '#00ffff',
            'line-width': 2.0,
            'line-opacity': 0.92,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp WATER_POLY_LINE:', e);
    }

    try {
      if (!map.getLayer(RIVER_LAYERS.WATER_POLY_LABEL)) {
        map.addLayer({
          id: RIVER_LAYERS.WATER_POLY_LABEL,
          type: 'symbol',
          source: RIVER_SOURCES.WATER_POLY,
          layout: {
            visibility: showWaterSurface ? 'visible' : 'none',
            'text-field': ['coalesce', ['get', 'name'], ''],
            'text-size': [
              'interpolate', ['linear'], ['zoom'],
              8, 9.5,
              11, 11.0,
              14, 13.0,
            ],
            'text-font': ['Noto Sans Bold'],
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#e0f2fe',
            'text-halo-color': '#022c44',
            'text-halo-width': 2.0,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp WATER_POLY_LABEL:', e);
    }

    // 2. Source & Layers: L2 Mạng Sông RiverATLAS 1.256 Đoạn & Lòng dẫn Khuyết Sâu
    const riversSource = map.getSource(RIVER_SOURCES.RIVERS) as any;
    if (!riversSource) {
      map.addSource(RIVER_SOURCES.RIVERS, {
        type: 'geojson',
        data: riversData || '/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson',
      });
    } else if (riversData && typeof riversSource.setData === 'function') {
      riversSource.setData(riversData);
    }

    // Biểu thức lọc cho phép các tuyến sông tùy biến (is_custom_edited) hiển thị cả ở cấp Strahler 5
    const baseStrahlerFilterExpr: any = [
      'any',
      ['!=', ['get', 'strahler'], 5],
      ['==', ['get', 'is_custom_edited'], true]
    ];

    // L0: Lòng dẫn khuyết sâu
    try {
      if (!map.getLayer(RIVER_LAYERS.RIVER_TRENCH)) {
        map.addLayer({
          id: RIVER_LAYERS.RIVER_TRENCH,
          type: 'line',
          source: RIVER_SOURCES.RIVERS,
          filter: baseStrahlerFilterExpr,
          layout: {
            visibility: showCenterlines ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': '#011726',
            'line-opacity': 0.55,
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              8, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 1.8, 2, 2.8, 3, 4.5, 4, 7.0, 5, 10.5,
              ],
              13, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 3.0, 2, 4.8, 3, 7.5, 4, 11.5, 5, 16.5,
              ],
            ],
            'line-blur': 2.5,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp RIVER_TRENCH:', e);
    }

    // L2 Halo Glow
    try {
      if (!map.getLayer(RIVER_LAYERS.RIVER_GLOW)) {
        map.addLayer({
          id: RIVER_LAYERS.RIVER_GLOW,
          type: 'line',
          source: RIVER_SOURCES.RIVERS,
          filter: baseStrahlerFilterExpr,
          layout: {
            visibility: showCenterlines ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': '#00ffff',
            'line-opacity': 0.78,
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              8, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 2.6, 2, 4.0, 3, 6.2, 4, 9.2, 5, 13.8,
              ],
              13, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 4.2, 2, 6.4, 3, 9.8, 4, 14.5, 5, 20.5,
              ],
            ],
            'line-blur': 3.6,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp RIVER_GLOW:', e);
    }

    // L2 Line: Tim sông phát quang
    try {
      if (!map.getLayer(RIVER_LAYERS.RIVER_LINE)) {
        map.addLayer({
          id: RIVER_LAYERS.RIVER_LINE,
          type: 'line',
          source: RIVER_SOURCES.RIVERS,
          filter: baseStrahlerFilterExpr,
          layout: {
            visibility: showCenterlines ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': [
              'interpolate', ['linear'], ['get', 'strahler'],
              1, '#00b4ff',
              2, '#00ccff',
              3, '#00e1ff',
              4, '#00f2ff',
              5, '#00ffff',
            ],
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              8, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 1.4, 2, 2.1, 3, 3.1, 4, 4.8, 5, 7.2,
              ],
              13, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 2.3, 2, 3.5, 3, 5.4, 4, 8.0, 5, 12.0,
              ],
            ],
            'line-opacity': 1.0,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp RIVER_LINE:', e);
    }

    // L2 Label
    try {
      if (!map.getLayer(RIVER_LAYERS.RIVER_LABEL)) {
        map.addLayer({
          id: RIVER_LAYERS.RIVER_LABEL,
          type: 'symbol',
          source: RIVER_SOURCES.RIVERS,
          minzoom: 8,
          filter: baseStrahlerFilterExpr,
          layout: {
            visibility: showCenterlines ? 'visible' : 'none',
            'symbol-placement': 'line',
            'text-field': ['concat', ['coalesce', ['get', 'river_system'], ['get', 'name'], ''], ' (Cấp ', ['to-string', ['coalesce', ['get', 'strahler'], '']], ')'],
            'text-size': [
              'interpolate', ['linear'], ['zoom'],
              8, 9.0,
              12, 11.0,
              15, 13.5,
            ],
            'text-font': ['Noto Sans Bold'],
            'text-offset': [0, 0.8],
            'symbol-spacing': 320,
            'text-max-angle': 45,
            'text-keep-upright': true,
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#021a30',
            'text-halo-width': 2.5,
          },
        });
      }
    } catch (e) {
      console.warn('Lỗi thêm lớp RIVER_LABEL:', e);
    }

    // 3-4. Các lớp phụ (SAR, GEBCO, Bathymetry) được nạp lười chỉ khi bật để giữ tải ban đầu tối nhẹ
    if (options.showSatelliteCompare) {
      void this.ensureSarLayerLoaded(map, true);
    }

    // 4b. Source & Layers: L6 Động (chỉ khởi tạo source rỗng nhẹ, không nạp json thô khi không dùng)
    const dynamicFloodSource = map.getSource(RIVER_SOURCES.DYNAMIC_FLOOD) as any;
    if (!dynamicFloodSource) {
      map.addSource(RIVER_SOURCES.DYNAMIC_FLOOD, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    if (!map.getLayer(RIVER_LAYERS.DYNAMIC_FLOOD_FILL)) {
      map.addLayer({
        id: RIVER_LAYERS.DYNAMIC_FLOOD_FILL,
        type: 'fill',
        source: RIVER_SOURCES.DYNAMIC_FLOOD,
        layout: {
          visibility: 'none', // Thay thế polygon thô 6 đỉnh bằng mặt nước liên tục WebGL 3D
        },
        paint: {
          'fill-color': '#0ea5e9',
          'fill-opacity': 0.0,
        },
      });
    }

    if (!map.getLayer(RIVER_LAYERS.DYNAMIC_FLOOD_LINE)) {
      map.addLayer({
        id: RIVER_LAYERS.DYNAMIC_FLOOD_LINE,
        type: 'line',
        source: RIVER_SOURCES.DYNAMIC_FLOOD,
        layout: {
          visibility: 'none',
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#0284c7',
          'line-width': 1.0,
          'line-opacity': 0.0,
        },
      });
    }

    // 4c. Lớp Mặt Nước 3D Liên Tục WebGL2 Custom Shader (đặt trước các lớp nhãn để nhãn nổi trên mặt nước)
    if (!map.getLayer(RIVER_LAYERS.WATER_SURFACE_3D)) {
      const waterLayer = new WaterSurface3DLayer();
      waterLayer.setVisible(showWaterSurface);
      waterLayer.setStyleMode(basemapMode);
      waterLayer.updateWaterState(options.timelineHour ?? 0, options.scenarioParams ?? {});
      const beforeLabelId = map.getLayer(RIVER_LAYERS.WATER_POLY_LABEL)
        ? RIVER_LAYERS.WATER_POLY_LABEL
        : map.getLayer(RIVER_LAYERS.RIVER_LABEL)
        ? RIVER_LAYERS.RIVER_LABEL
        : undefined;
      map.addLayer(waterLayer, beforeLabelId);
      this.waterSurfaceLayers.set(map, waterLayer);
    }

    // 5-6. Nạp lười GEBCO & Bathymetry chỉ khi đang bật
    if (showCoastalBathymetry) {
      void this.ensureGebcoLayerLoaded(map, true);
    }
    if (showBathymetry) {
      void this.ensureBathymetryLayerLoaded(map, true);
    }

    // ── Đăng ký sự kiện Click & Hover ──
    const handleRiverClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectRiver) {
        const props = { ...feat.properties };
        if (e.lngLat) {
          props.clickedCoords = [e.lngLat.lng, e.lngLat.lat];
        }
        onSelectRiver(props as unknown as StrahlerRiverProperties);
      }
    };

    const handleWaterPolyClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectLake) {
        const props = { ...feat.properties };
        if (e.lngLat) {
          props.clickedCoords = [e.lngLat.lng, e.lngLat.lat];
        }
        onSelectLake(props as unknown as LakeProperties);
      }
    };

    const handleBathyClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectStation) {
        onSelectStation(feat.properties.id);
      }
    };

    const handleFloodZoneClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && options.onSelectFloodZone) {
        options.onSelectFloodZone(feat.properties as unknown as FloodDepthProperties);
      }
    };

    const cursorHoverLayers: string[] = [
      RIVER_LAYERS.WATER_POLY_FILL,
      RIVER_LAYERS.BATHY_CIRCLES,
      RIVER_LAYERS.DYNAMIC_FLOOD_FILL,
      RIVER_LAYERS.SAR_FILL,
    ];
    if (onSelectRiver) {
      cursorHoverLayers.unshift(RIVER_LAYERS.RIVER_GLOW);
      map.on('click', RIVER_LAYERS.RIVER_LINE, handleRiverClick);
      map.on('click', RIVER_LAYERS.RIVER_GLOW, handleRiverClick);
    }
    const unregisterHover = MapHoverDispatcher.registerCursorLayers(
      map,
      'river-layers',
      cursorHoverLayers
    );

    map.on('click', RIVER_LAYERS.WATER_POLY_FILL, handleWaterPolyClick);
    map.on('click', RIVER_LAYERS.BATHY_CIRCLES, handleBathyClick);
    map.on('click', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, handleFloodZoneClick);

    this.updateRiverVisibility(map, {
      showCenterlines,
      showWaterSurface,
      showBathymetry,
      showCoastalBathymetry,
      showSatelliteCompare: options.showSatelliteCompare,
      naturalWaterMode,
    });

    if (strahlerFilter && strahlerFilter !== 'all') {
      this.applyStrahlerFilter(map, strahlerFilter);
    }

    if (options.timelineHour !== undefined) {
      this.updateRiverTimeline(map, options.timelineHour);
    }

    // Nạp lười sông cấp nhỏ khi zoom >= 10.6 & LOD ẩn nhãn nặng khi đang kéo camera
    let prevRiverLabelVis: any = null;
    let prevWaterLabelVis: any = null;
    const handleZoomForMinorRivers = () => {
      if (map.getZoom() >= 10.6 && !this.minorRiversLoaded.has(map)) {
        this.ensureMinorRiversLoaded(map);
      }
    };
    const handleLodMoveStart = () => {
      if (map.getLayer(RIVER_LAYERS.RIVER_LABEL)) {
        prevRiverLabelVis = map.getLayoutProperty(RIVER_LAYERS.RIVER_LABEL, 'visibility') ?? 'visible';
        if (prevRiverLabelVis === 'visible') map.setLayoutProperty(RIVER_LAYERS.RIVER_LABEL, 'visibility', 'none');
      }
      if (map.getLayer(RIVER_LAYERS.WATER_POLY_LABEL)) {
        prevWaterLabelVis = map.getLayoutProperty(RIVER_LAYERS.WATER_POLY_LABEL, 'visibility') ?? 'visible';
        if (prevWaterLabelVis === 'visible') map.setLayoutProperty(RIVER_LAYERS.WATER_POLY_LABEL, 'visibility', 'none');
      }
    };
    const handleLodMoveEnd = () => {
      if (prevRiverLabelVis === 'visible' && map.getLayer(RIVER_LAYERS.RIVER_LABEL)) {
        map.setLayoutProperty(RIVER_LAYERS.RIVER_LABEL, 'visibility', 'visible');
      }
      if (prevWaterLabelVis === 'visible' && map.getLayer(RIVER_LAYERS.WATER_POLY_LABEL)) {
        map.setLayoutProperty(RIVER_LAYERS.WATER_POLY_LABEL, 'visibility', 'visible');
      }
      prevRiverLabelVis = null;
      prevWaterLabelVis = null;
    };

    map.on('zoomend', handleZoomForMinorRivers);
    map.on('movestart', handleLodMoveStart);
    map.on('moveend', handleLodMoveEnd);
    if (map.getZoom() >= 10.6) {
      this.ensureMinorRiversLoaded(map);
    }

    this.registeredEvents.set(map, () => {
      unregisterHover();
      map.off('zoomend', handleZoomForMinorRivers);
      map.off('movestart', handleLodMoveStart);
      map.off('moveend', handleLodMoveEnd);

      map.off('click', RIVER_LAYERS.RIVER_LINE, handleRiverClick);
      map.off('click', RIVER_LAYERS.RIVER_GLOW, handleRiverClick);
      map.off('click', RIVER_LAYERS.WATER_POLY_FILL, handleWaterPolyClick);
      map.off('click', RIVER_LAYERS.BATHY_CIRCLES, handleBathyClick);
      map.off('click', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, handleFloodZoneClick);
    });

    // Đánh dấu đã áp xong sông/hồ tùy biến & tẩy xóa trong 1 lượt (không tải đúp 1.58MB lần 2)
    exportManager.markAppliedForMap(map);
    if (exportManager.syncCustomHydroToEngine()) {
      this.refreshWaterSurfaceGeometry(map);
    }
  }

  /**
   * Cập nhật trạng thái hiển thị (Visibility) của từng lớp thủy văn
   */
  public static updateRiverVisibility(
    map: MapLibreMap,
    options: {
      showCenterlines?: boolean;
      showWaterSurface?: boolean;
      showBathymetry?: boolean;
      showCoastalBathymetry?: boolean;
      showSatelliteCompare?: boolean;
      naturalWaterMode?: boolean;
    }
  ): void {
    if (!map || !map.style) return;

    const waterLayer = this.waterSurfaceLayers.get(map);
    const isWaterActive = options.showWaterSurface ?? Boolean(waterLayer?.isVisible());
    const naturalMode = options.naturalWaterMode ?? true;

    if (options.showCenterlines !== undefined || options.naturalWaterMode !== undefined) {
      const showLines = options.showCenterlines ?? (map.getLayer(RIVER_LAYERS.RIVER_LINE) ? map.getLayoutProperty(RIVER_LAYERS.RIVER_LINE, 'visibility') !== 'none' : true);
      const vis = showLines ? 'visible' : 'none';
      const glowVis = showLines ? 'visible' : 'none';
      if (map.getLayer(RIVER_LAYERS.RIVER_GLOW)) {
        map.setLayoutProperty(RIVER_LAYERS.RIVER_GLOW, 'visibility', glowVis);
      }
      [
        RIVER_LAYERS.RIVER_TRENCH,
        RIVER_LAYERS.RIVER_LINE,
        RIVER_LAYERS.RIVER_LABEL,
      ].forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      });
    }

    if (options.showWaterSurface !== undefined || options.naturalWaterMode !== undefined) {
      const vis = isWaterActive ? 'visible' : 'none';
      [
        RIVER_LAYERS.WATER_POLY_FILL,
        RIVER_LAYERS.WATER_POLY_LINE,
        RIVER_LAYERS.WATER_POLY_LABEL,
      ].forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      });
      if (waterLayer && options.showWaterSurface !== undefined) {
        waterLayer.setVisible(options.showWaterSurface);
      }
      // Giữ màu sông & hồ xanh neon đậm nét, nổi bật trên mọi chế độ nền
      if (map.getLayer(RIVER_LAYERS.WATER_POLY_FILL)) {
        map.setPaintProperty(RIVER_LAYERS.WATER_POLY_FILL, 'fill-opacity', naturalMode ? 0.68 : 0.86);
      }
      if (map.getLayer(RIVER_LAYERS.WATER_POLY_LINE)) {
        map.setPaintProperty(RIVER_LAYERS.WATER_POLY_LINE, 'line-opacity', naturalMode ? 0.78 : 0.95);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_GLOW)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_GLOW, 'line-opacity', naturalMode && isWaterActive ? 0.48 : isWaterActive ? 0.68 : 0.82);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_LINE)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_LINE, 'line-opacity', naturalMode && isWaterActive ? 0.88 : isWaterActive ? 0.96 : 1.0);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_TRENCH)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_TRENCH, 'line-opacity', naturalMode && isWaterActive ? 0.35 : isWaterActive ? 0.55 : 0.65);
      }
    }

    if (options.showBathymetry !== undefined) {
      if (options.showBathymetry && !map.getSource(RIVER_SOURCES.BATHYMETRY)) {
        void this.ensureBathymetryLayerLoaded(map, true);
      } else {
        const vis = options.showBathymetry ? 'visible' : 'none';
        [RIVER_LAYERS.BATHY_CIRCLES, RIVER_LAYERS.BATHY_LABELS].forEach((id) => {
          if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
        });
      }
    }

    if (options.showCoastalBathymetry !== undefined) {
      if (options.showCoastalBathymetry && !map.getSource(RIVER_SOURCES.GEBCO)) {
        void this.ensureGebcoLayerLoaded(map, true);
      } else {
        const vis = options.showCoastalBathymetry ? 'visible' : 'none';
        if (map.getLayer(RIVER_LAYERS.GEBCO_LINE)) {
          map.setLayoutProperty(RIVER_LAYERS.GEBCO_LINE, 'visibility', vis);
        }
      }
    }

    if (options.showSatelliteCompare !== undefined) {
      if (options.showSatelliteCompare && !map.getSource(RIVER_SOURCES.SATELLITE_SAR)) {
        void this.ensureSarLayerLoaded(map, true);
      } else {
        const vis = options.showSatelliteCompare ? 'visible' : 'none';
        [RIVER_LAYERS.SAR_FILL, RIVER_LAYERS.SAR_LINE].forEach((id) => {
          if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
        });
      }
    }
  }

  /**
   * Áp dụng bộ lọc cấp Strahler (1 - 5, major, medium, minor)
   */
  public static applyStrahlerFilter(map: MapLibreMap, filter: StrahlerFilterType): void {
    if (!map || !map.style) return;

    if ((filter === 'minor' || filter === 1 || filter === 2 || filter === 'all') && !this.minorRiversLoaded.has(map)) {
      if (filter === 'minor' || filter === 1 || filter === 2 || map.getZoom() >= 10.6) {
        this.ensureMinorRiversLoaded(map);
      }
    }

    let riverFilter: any = null;
    if (filter === 'major') {
      riverFilter = ['>=', ['get', 'strahler'], 4];
    } else if (filter === 'medium') {
      riverFilter = ['==', ['get', 'strahler'], 3];
    } else if (filter === 'minor') {
      riverFilter = ['<=', ['get', 'strahler'], 2];
    } else if (filter === 'anabranches') {
      riverFilter = ['==', ['get', 'is_anabranch_or_canal'], true];
    } else if (typeof filter === 'number') {
      riverFilter = ['==', ['get', 'strahler'], filter];
    }

    const noStrahler5: any = [
      'any',
      ['!=', ['get', 'strahler'], 5],
      ['==', ['get', 'is_custom_edited'], true]
    ];
    const finalFilter = riverFilter ? ['all', riverFilter, noStrahler5] : noStrahler5;

    [
      RIVER_LAYERS.RIVER_TRENCH,
      RIVER_LAYERS.RIVER_GLOW,
      RIVER_LAYERS.RIVER_LINE,
      RIVER_LAYERS.RIVER_LABEL,
    ].forEach((id) => {
      if (map.getLayer(id)) map.setFilter(id, finalFilter as any);
    });
  }

  /**
   * Đồng bộ độ dâng/hạ mặt nước theo dòng thời gian Timeline 2 Trạng Thái
   * 1. Trạng thái Tĩnh (Static Baseline): timelineHour <= 0 || timelineHour >= 72
   *    - Nước thu trọn trong lòng dẫn tự nhiên (0 ha ngập tràn bờ, mép nước phẳng lặng)
   *    - Lớp DYNAMIC_FLOOD_FILL & DYNAMIC_FLOOD_LINE ẩn hoàn toàn
   * 2. Trạng thái Động (Dynamic Flood Spreading): timelineHour > 0 && timelineHour < 72
   *    - Mực nước dâng lên theo vi phân mô hình AI thủy văn
   *    - Lớp DYNAMIC_FLOOD_FILL lan tỏa đa giác ngập theo vi phân cao trình địa hình
   *    - Dòng sông phình rộng lòng dẫn (surgeMultiplier lên đến 1.8x)
   */
  /**
   * Đồng bộ độ dâng/hạ mặt nước theo dòng thời gian & kịch bản thủy văn trên WebGL 3D
   * (Không tải lại bản đồ, chỉ cập nhật vùng raster bị ảnh hưởng qua texSubImage2D)
   */
  public static updateRiverTimeline(
    map: MapLibreMap,
    timelineHour: number,
    scenarioParams: FloodScenarioParams = {}
  ): void {
    if (!map || !map.style) return;

    // Ẩn các lớp polygon thô rời rạc cũ để mặt nước hiển thị liên tục qua WaterSurface3DLayer
    if (map.getLayer(RIVER_LAYERS.DYNAMIC_FLOOD_FILL)) {
      map.setLayoutProperty(RIVER_LAYERS.DYNAMIC_FLOOD_FILL, 'visibility', 'none');
      map.setPaintProperty(RIVER_LAYERS.DYNAMIC_FLOOD_FILL, 'fill-opacity', 0.0);
    }
    if (map.getLayer(RIVER_LAYERS.DYNAMIC_FLOOD_LINE)) {
      map.setLayoutProperty(RIVER_LAYERS.DYNAMIC_FLOOD_LINE, 'visibility', 'none');
      map.setPaintProperty(RIVER_LAYERS.DYNAMIC_FLOOD_LINE, 'line-opacity', 0.0);
    }

    const waterLayer = this.waterSurfaceLayers.get(map);
    if (waterLayer) {
      waterLayer.updateWaterState(timelineHour, scenarioParams);
    }

    // Đồng bộ sắc thái sông & hồ khi lũ dâng nhưng giữ độ đậm xanh neon nổi bật
    if (map.getLayer(RIVER_LAYERS.RIVER_LINE)) {
      const isWater3dActive = Boolean(waterLayer && waterLayer.isVisible());
      const glowOpacity = map.getLayer(RIVER_LAYERS.RIVER_GLOW)
        ? Number(map.getPaintProperty(RIVER_LAYERS.RIVER_GLOW, 'line-opacity') ?? 0.78)
        : 0.78;
      const isNaturalActive = isWater3dActive && glowOpacity <= 0.52;
      map.setPaintProperty(
        RIVER_LAYERS.RIVER_LINE,
        'line-opacity',
        isNaturalActive ? 0.88 : isWater3dActive ? 0.96 : 1.0
      );
    }
  }

  /**
   * Đồng bộ bảng màu nước 3D theo chế độ bản đồ nền (Vệ tinh / Hypsometric / Đô thị nền tối)
   */
  public static setWaterStyleMode(map: MapLibreMap, basemapMode: BasemapMode): void {
    const waterLayer = this.waterSurfaceLayers.get(map);
    if (waterLayer) {
      waterLayer.setStyleMode(basemapMode);
    }
  }

  public static setWaterQualityLow(map: MapLibreMap, low: boolean): void {
    const waterLayer = this.waterSurfaceLayers.get(map);
    if (waterLayer) {
      waterLayer.setQualityLow(low);
    }
  }

  public static setWaterAdaptiveFastPath(map: MapLibreMap, fast: boolean): void {
    const waterLayer = this.waterSurfaceLayers.get(map);
    if (waterLayer) {
      waterLayer.setAdaptiveFastPath(fast);
    }
  }

  /**
   * Làm mới hình học mặt nước 3D sau khi người dùng vẽ/chỉnh sửa sông hồ trong River Studio
   */
  public static refreshWaterSurfaceGeometry(map: MapLibreMap): void {
    const waterLayer = this.waterSurfaceLayers.get(map);
    if (waterLayer) {
      waterLayer.markGeometryAndStaticDirty();
    }
  }

  /**
   * Hủy đăng ký và giải phóng tài nguyên
   */
  public static cleanupRiverLayers(map: MapLibreMap): void {
    const unregister = this.registeredEvents.get(map);
    if (unregister) {
      unregister();
      this.registeredEvents.delete(map);
    }
    this.waterSurfaceLayers.delete(map);
  }
}

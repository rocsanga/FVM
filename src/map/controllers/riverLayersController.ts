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

    // Nạp dữ liệu GeoJSON từ main thread trước để tránh lỗi Web Worker
    let waterPolyData: any = null;
    let riversData: any = null;
    let dynamicFloodData: any = null;
    try {
      const [waterRes, riversRes, floodRes] = await Promise.all([
        fetch('/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson'),
        fetch('/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson'),
        fetch('/data/flood_forecast_stages.json'),
      ]);
      if (waterRes.ok) waterPolyData = await waterRes.json();
      if (riversRes.ok) {
        riversData = await riversRes.json();
        if (riversData && Array.isArray(riversData.features)) {
          riversData.features = riversData.features.filter(
            (f: any) => f.properties?.strahler !== 5 && !f.properties?.name?.includes('nắn vệ tinh')
          );
        }
      }
      if (floodRes.ok) dynamicFloodData = await floodRes.json();
    } catch (err) {
      console.warn('Lỗi nạp trực tiếp GeoJSON thủy văn:', err);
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
              ['has', 'volume_mcm'], '#0ea5e9',
              ['has', 'area_km2'], '#0284c7',
              '#0284c7',
            ],
            'fill-opacity': 0.72, // Giữ nền màu xanh hồ rõ nét kết hợp gợn sóng từ WaterSurface3DLayer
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
            'line-color': '#38bdf8',
            'line-width': 1.4,
            'line-opacity': 0.75,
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
            'line-color': '#00f2fe',
            'line-opacity': 0.68,
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              8, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 2.2, 2, 3.5, 3, 5.5, 4, 8.5, 5, 13.0,
              ],
              13, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 3.8, 2, 5.8, 3, 9.0, 4, 13.5, 5, 19.5,
              ],
            ],
            'line-blur': 3.2,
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
              1, '#bae6fd',
              2, '#7dd3fc',
              3, '#38bdf8',
              4, '#0ea5e9',
              5, '#00f2fe',
            ],
            'line-width': [
              'interpolate', ['linear'], ['zoom'],
              8, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 1.2, 2, 1.8, 3, 2.8, 4, 4.5, 5, 7.0,
              ],
              13, [
                'interpolate', ['linear'], ['get', 'strahler'],
                1, 2.0, 2, 3.2, 3, 5.0, 4, 7.5, 5, 11.5,
              ],
            ],
            'line-opacity': 0.98,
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

    // 3. Source & Layers: L6 HEC-RAS (Source giữ để hỗ trợ tra cứu)
    if (!map.getSource(RIVER_SOURCES.FLOOD_DEPTH)) {
      map.addSource(RIVER_SOURCES.FLOOD_DEPTH, {
        type: 'geojson',
        data: '/data/hydro/khanhhoa_ninhthuan_flood_depth_hecras.geojson',
      });
    }

    // 4. Source & Layers: Vệ tinh Radar Sentinel-1 SAR thực tế
    if (!map.getSource(RIVER_SOURCES.SATELLITE_SAR)) {
      map.addSource(RIVER_SOURCES.SATELLITE_SAR, {
        type: 'geojson',
        data: '/data/flood/sentinel1_flood_groundtruth_2017.geojson',
      });
    }

    if (!map.getLayer(RIVER_LAYERS.SAR_FILL)) {
      map.addLayer({
        id: RIVER_LAYERS.SAR_FILL,
        type: 'fill',
        source: RIVER_SOURCES.SATELLITE_SAR,
        layout: { visibility: 'none' },
        paint: {
          'fill-color': '#06b6d4',
          'fill-opacity': 0.45,
        },
      });
    }

    if (!map.getLayer(RIVER_LAYERS.SAR_LINE)) {
      map.addLayer({
        id: RIVER_LAYERS.SAR_LINE,
        type: 'line',
        source: RIVER_SOURCES.SATELLITE_SAR,
        layout: { visibility: 'none', 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': '#22d3ee',
          'line-width': 2.2,
          'line-dasharray': [4, 2],
          'line-opacity': 0.95,
        },
      });
    }

    // 4b. Source & Layers: L6 Động (Source giữ tương thích ngược; hiển thị được nâng cấp lên WaterSurface3DLayer)
    const dynamicFloodSource = map.getSource(RIVER_SOURCES.DYNAMIC_FLOOD) as any;
    if (!dynamicFloodSource) {
      map.addSource(RIVER_SOURCES.DYNAMIC_FLOOD, {
        type: 'geojson',
        data: dynamicFloodData || '/data/flood_forecast_stages.json',
      });
    } else if (dynamicFloodData && typeof dynamicFloodSource.setData === 'function') {
      dynamicFloodSource.setData(dynamicFloodData);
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

    // 5. Source & Layers: GEBCO 2023 Đo Sâu Cửa Biển
    if (!map.getSource(RIVER_SOURCES.GEBCO)) {
      map.addSource(RIVER_SOURCES.GEBCO, {
        type: 'geojson',
        data: '/data/hydro/gebco_bathymetry_zones.json',
      });
    }

    if (!map.getLayer(RIVER_LAYERS.GEBCO_LINE)) {
      map.addLayer({
        id: RIVER_LAYERS.GEBCO_LINE,
        type: 'line',
        source: RIVER_SOURCES.GEBCO,
        layout: { visibility: showCoastalBathymetry ? 'visible' : 'none' },
        paint: {
          'line-color': '#38bdf8',
          'line-width': 1.2,
          'line-dasharray': [3, 2],
          'line-opacity': 0.6,
        },
      });
    }

    // 6. Source & Layers: L5 Bathymetry Stations
    if (!map.getSource(RIVER_SOURCES.BATHYMETRY)) {
      try {
        const res = await fetch('/data/hydro/khanhhoa_ninhthuan_river_bathymetry.json');
        if (res.ok) {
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

          if (!map.getSource(RIVER_SOURCES.BATHYMETRY)) {
            map.addSource(RIVER_SOURCES.BATHYMETRY, {
              type: 'geojson',
              data: { type: 'FeatureCollection', features },
            });
          }

          if (!map.getLayer(RIVER_LAYERS.BATHY_CIRCLES)) {
            map.addLayer({
              id: RIVER_LAYERS.BATHY_CIRCLES,
              type: 'circle',
              source: RIVER_SOURCES.BATHYMETRY,
              layout: { visibility: showBathymetry ? 'visible' : 'none' },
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
                visibility: showBathymetry ? 'visible' : 'none',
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
        }
      } catch (err) {
        console.warn('Lỗi nạp bathymetry stations:', err);
      }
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

    const setCursorPointer = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = 'pointer';
    };
    const resetCursor = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = '';
    };

    if (onSelectRiver) {
      map.on('mouseenter', RIVER_LAYERS.RIVER_LINE, setCursorPointer);
      map.on('mouseleave', RIVER_LAYERS.RIVER_LINE, resetCursor);
      map.on('mouseenter', RIVER_LAYERS.RIVER_GLOW, setCursorPointer);
      map.on('mouseleave', RIVER_LAYERS.RIVER_GLOW, resetCursor);
      map.on('click', RIVER_LAYERS.RIVER_LINE, handleRiverClick);
      map.on('click', RIVER_LAYERS.RIVER_GLOW, handleRiverClick);
    }
    map.on('mouseenter', RIVER_LAYERS.WATER_POLY_FILL, setCursorPointer);
    map.on('mouseleave', RIVER_LAYERS.WATER_POLY_FILL, resetCursor);
    map.on('mouseenter', RIVER_LAYERS.BATHY_CIRCLES, setCursorPointer);
    map.on('mouseleave', RIVER_LAYERS.BATHY_CIRCLES, resetCursor);
    map.on('mouseenter', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, setCursorPointer);
    map.on('mouseleave', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, resetCursor);
    map.on('mouseenter', RIVER_LAYERS.SAR_FILL, setCursorPointer);
    map.on('mouseleave', RIVER_LAYERS.SAR_FILL, resetCursor);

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

    this.registeredEvents.set(map, () => {
      map.off('mouseenter', RIVER_LAYERS.RIVER_LINE, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.RIVER_LINE, resetCursor);
      map.off('mouseenter', RIVER_LAYERS.RIVER_GLOW, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.RIVER_GLOW, resetCursor);
      map.off('mouseenter', RIVER_LAYERS.WATER_POLY_FILL, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.WATER_POLY_FILL, resetCursor);
      map.off('mouseenter', RIVER_LAYERS.BATHY_CIRCLES, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.BATHY_CIRCLES, resetCursor);
      map.off('mouseenter', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, resetCursor);
      map.off('mouseenter', RIVER_LAYERS.SAR_FILL, setCursorPointer);
      map.off('mouseleave', RIVER_LAYERS.SAR_FILL, resetCursor);

      map.off('click', RIVER_LAYERS.RIVER_LINE, handleRiverClick);
      map.off('click', RIVER_LAYERS.RIVER_GLOW, handleRiverClick);
      map.off('click', RIVER_LAYERS.WATER_POLY_FILL, handleWaterPolyClick);
      map.off('click', RIVER_LAYERS.BATHY_CIRCLES, handleBathyClick);
      map.off('click', RIVER_LAYERS.DYNAMIC_FLOOD_FILL, handleFloodZoneClick);
    });

    // Tự động nạp chồng các sông & hồ tùy biến đã lưu từ River Studio
    try {
      await RiverExportManager.getInstance().applyToRuntimeMap(map);
    } catch (e) {
      console.warn('Lỗi tự động nạp RiverExportManager vào bản đồ:', e);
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
      const glowVis = showLines && !(naturalMode && isWaterActive) ? 'visible' : 'none';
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
      // Chế độ Mặt Nước Chân Thực: đồng bộ tuyệt đối màu & độ mờ của sông/hồ chỉnh sửa với sông/hồ nền để WaterSurface3DLayer hiển thị liền mạch
      if (map.getLayer(RIVER_LAYERS.WATER_POLY_FILL)) {
        map.setPaintProperty(RIVER_LAYERS.WATER_POLY_FILL, 'fill-opacity', naturalMode ? 0.16 : 0.72);
      }
      if (map.getLayer(RIVER_LAYERS.WATER_POLY_LINE)) {
        map.setPaintProperty(RIVER_LAYERS.WATER_POLY_LINE, 'line-opacity', naturalMode ? 0.22 : 0.75);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_GLOW)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_GLOW, 'line-opacity', naturalMode && isWaterActive ? 0.0 : isWaterActive ? 0.45 : 0.68);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_LINE)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_LINE, 'line-opacity', naturalMode && isWaterActive ? 0.28 : isWaterActive ? 0.92 : 0.98);
      }
      if (map.getLayer(RIVER_LAYERS.RIVER_TRENCH)) {
        map.setPaintProperty(RIVER_LAYERS.RIVER_TRENCH, 'line-opacity', naturalMode && isWaterActive ? 0.14 : isWaterActive ? 0.42 : 0.55);
      }
    }

    if (options.showBathymetry !== undefined) {
      const vis = options.showBathymetry ? 'visible' : 'none';
      [RIVER_LAYERS.BATHY_CIRCLES, RIVER_LAYERS.BATHY_LABELS].forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      });
    }

    if (options.showCoastalBathymetry !== undefined) {
      const vis = options.showCoastalBathymetry ? 'visible' : 'none';
      if (map.getLayer(RIVER_LAYERS.GEBCO_LINE)) {
        map.setLayoutProperty(RIVER_LAYERS.GEBCO_LINE, 'visibility', vis);
      }
    }

    if (options.showSatelliteCompare !== undefined) {
      const vis = options.showSatelliteCompare ? 'visible' : 'none';
      [RIVER_LAYERS.SAR_FILL, RIVER_LAYERS.SAR_LINE].forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
      });
    }
  }

  /**
   * Áp dụng bộ lọc cấp Strahler (1 - 5, major, medium, minor)
   */
  public static applyStrahlerFilter(map: MapLibreMap, filter: StrahlerFilterType): void {
    if (!map || !map.style) return;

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

    // Đồng bộ sắc thái sông & hồ khi lũ dâng nhưng giữ hài hòa với chế độ mặt nước hiện tại
    if (map.getLayer(RIVER_LAYERS.RIVER_LINE)) {
      const isWater3dActive = Boolean(waterLayer && waterLayer.isVisible());
      const glowVis = map.getLayer(RIVER_LAYERS.RIVER_GLOW)
        ? map.getLayoutProperty(RIVER_LAYERS.RIVER_GLOW, 'visibility')
        : 'visible';
      const isNaturalActive = isWater3dActive && glowVis === 'none';
      map.setPaintProperty(
        RIVER_LAYERS.RIVER_LINE,
        'line-opacity',
        isNaturalActive ? 0.28 : isWater3dActive ? 0.92 : 0.98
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

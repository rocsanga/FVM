/**
 * src/map/controllers/symbol3DController.ts
 * Điều Khiển Bản Đồ 3D - Biểu Tượng Nổi 3D & Thân Neo Cắm Đất FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine) - Map Controller thuần túy (Không JSX null)
 *
 * Tích hợp nguồn GeoJSON thủy văn liên tỉnh vào MapLibre GL JS,
 * dựng biểu tượng lơ lửng trên không trung với symbol-elevation-reference: "ground"
 * và các lớp circle/symbol nổi hoàn toàn trên địa hình 3D gồ ghề.
 */

import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import type { HydrologyFeature, HydrologyFeatureCollection } from '../../types/hydrology.types';

export const ALERT_COLORS: Record<string, string> = {
  normal: '#22d3ee',   // Cyan  - Dưới ngưỡng BĐ1 (Mô phỏng giả lập)
  alert1: '#facc15',   // Vàng  - Báo động 1
  alert2: '#f97316',   // Cam   - Báo động 2
  alert3: '#ef4444',   // Đỏ    - Báo động 3 khẩn cấp
};

export const ALERT_GLOW_COLORS: Record<string, string> = {
  normal: 'rgba(34,211,238,0.35)',
  alert1: 'rgba(250,204,21,0.40)',
  alert2: 'rgba(249,115,22,0.45)',
  alert3: 'rgba(239,68,68,0.55)',
};

export const ALERT_LABELS: Record<string, string> = {
  normal: 'Dưới BĐ1 (Mô phỏng giả lập)',
  alert1: 'Báo Động 1',
  alert2: 'Báo Động 2',
  alert3: 'Báo Động 3 ⚠',
};

export const SYMBOL_LAYER_IDS = {
  SOURCE: 'hydrology-phase3-source',
  HALO: 'hydrology-halo-layer',
  CIRCLE: 'hydrology-circle-layer',
  ICON_TEXT: 'hydrology-icon-text-layer',
  LABEL: 'hydrology-label-layer',
} as const;

export interface Symbol3DControllerOptions {
  visible?: boolean;
  regionFilter?: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  typeFilter?: 'all' | 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station';
  onFeatureClick?: (feature: HydrologyFeature) => void;
}

export class Symbol3DController {
  private static registeredEvents = new WeakMap<MapLibreMap, () => void>();

  /**
   * Tạo SVG Data URI cho từng loại biểu tượng
   */
  public static createSvgDataUri(iconType: string, color: string): string {
    const c = encodeURIComponent(color);
    const bg = encodeURIComponent('rgba(2,8,20,0.85)');

    const icons: Record<string, string> = {
      station: `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>
        <circle cx='18' cy='18' r='16' fill='${bg}' stroke='${c}' stroke-width='2.5'/>
        <path d='M12 24 L18 10 L24 24' stroke='${c}' stroke-width='2.2' fill='none' stroke-linecap='round' stroke-linejoin='round'/>
        <line x1='13.5' y1='21' x2='22.5' y2='21' stroke='${c}' stroke-width='1.8'/>
        <circle cx='18' cy='27' r='2' fill='${c}'/>
      </svg>`,

      reservoir: `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>
        <circle cx='18' cy='18' r='16' fill='${bg}' stroke='${c}' stroke-width='2.5'/>
        <path d='M10 26 Q18 10 26 26 Z' stroke='${c}' stroke-width='2' fill='${c}' fill-opacity='0.25'/>
        <path d='M9 22 Q18 14 27 22' stroke='${c}' stroke-width='2.2' fill='none' stroke-linecap='round'/>
        <circle cx='18' cy='18' r='2.5' fill='${c}'/>
      </svg>`,

      hydropower: `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>
        <circle cx='18' cy='18' r='16' fill='${bg}' stroke='${c}' stroke-width='2.5'/>
        <path d='M18 10 L21 16 L27 16 L22 20 L24 27 L18 23 L12 27 L14 20 L9 16 L15 16 Z' stroke='${c}' stroke-width='1.5' fill='${c}' fill-opacity='0.3'/>
      </svg>`,

      rain: `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 36 36'>
        <circle cx='18' cy='18' r='16' fill='${bg}' stroke='${c}' stroke-width='2.5'/>
        <path d='M12 16 Q12 10 18 10 Q24 10 24 16 Q28 16 28 21 Q28 25 24 25 L12 25 Q8 25 8 21 Q8 16 12 16Z' stroke='${c}' stroke-width='1.8' fill='${c}' fill-opacity='0.2'/>
        <line x1='14' y1='26.5' x2='12' y2='29.5' stroke='${c}' stroke-width='1.8' stroke-linecap='round'/>
        <line x1='18' y1='26.5' x2='16' y2='29.5' stroke='${c}' stroke-width='1.8' stroke-linecap='round'/>
        <line x1='22' y1='26.5' x2='20' y2='29.5' stroke='${c}' stroke-width='1.8' stroke-linecap='round'/>
      </svg>`,
    };

    const svg = icons[iconType] ?? icons['station'];
    return `data:image/svg+xml;charset=utf-8,${svg}`;
  }

  /**
   * Tải hình ảnh SVG vào Image Registry của MapLibre
   */
  public static async loadSvgIcons(map: MapLibreMap): Promise<void> {
    if (typeof window === 'undefined') return;

    const types = [
      { key: 'station', iconType: 'station' },
      { key: 'reservoir', iconType: 'reservoir' },
      { key: 'hydropower', iconType: 'hydropower' },
      { key: 'rain_station', iconType: 'rain' },
    ];
    const alertStatuses = ['normal', 'alert1', 'alert2', 'alert3'];

    for (const t of types) {
      for (const status of alertStatuses) {
        const imageId = `icon-${t.key}-${status}`;
        if (map.hasImage(imageId)) continue;

        const color = ALERT_COLORS[status];
        const uri = this.createSvgDataUri(t.iconType, color);
        await new Promise<void>((resolve) => {
          const img = new Image(36, 36);
          img.onload = () => {
            if (!map.hasImage(imageId)) {
              map.addImage(imageId, img, { sdf: false });
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = uri;
        });
      }
    }
  }

  /**
   * Thiết lập và gắn kết các lớp Biểu Tượng Nổi 3D
   */
  public static async setup3DSymbolLayers(
    map: MapLibreMap,
    geojsonData: HydrologyFeatureCollection | null,
    options: Symbol3DControllerOptions = {}
  ): Promise<void> {
    if (!map || !map.style) return;

    await this.loadSvgIcons(map);

    const {
      visible = true,
      onFeatureClick,
    } = options;

    const emptyFc: HydrologyFeatureCollection = { type: 'FeatureCollection', features: [] };
    const data = geojsonData || emptyFc;

    const existingSource = map.getSource(SYMBOL_LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(data as GeoJSON.FeatureCollection);
      return;
    }

    // Xóa layer cũ nếu có
    Object.values(SYMBOL_LAYER_IDS).forEach((id) => {
      if (id !== SYMBOL_LAYER_IDS.SOURCE && map.getLayer(id)) map.removeLayer(id);
    });
    if (map.getSource(SYMBOL_LAYER_IDS.SOURCE)) map.removeSource(SYMBOL_LAYER_IDS.SOURCE);

    // Thêm GeoJSON source với buffer lớn để di chuyển mượt mà
    map.addSource(SYMBOL_LAYER_IDS.SOURCE, {
      type: 'geojson',
      data: data as GeoJSON.FeatureCollection,
      generateId: true,
      buffer: 128,
      tolerance: 0.375,
    });

    // Lớp 1: Halo Layer (ẩn mặc định để tránh chớp nháy)
    map.addLayer({
      id: SYMBOL_LAYER_IDS.HALO,
      type: 'circle',
      source: SYMBOL_LAYER_IDS.SOURCE,
      minzoom: 11.0,
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': 0,
        'circle-opacity': 0,
      },
    });

    // Lớp 2: Vòng tròn trung tâm biểu tượng (zoom >= 11.0)
    map.addLayer({
      id: SYMBOL_LAYER_IDS.CIRCLE,
      type: 'circle',
      source: SYMBOL_LAYER_IDS.SOURCE,
      minzoom: 11.0,
      layout: { visibility: visible ? 'visible' : 'none' },
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          11, 10,
          14, 18,
        ],
        'circle-color': [
          'match', ['get', 'alert_status'],
          'normal', ALERT_COLORS['normal'],
          'alert1', ALERT_COLORS['alert1'],
          'alert2', ALERT_COLORS['alert2'],
          'alert3', ALERT_COLORS['alert3'],
          ALERT_COLORS['normal'],
        ],
        'circle-stroke-width': 2,
        'circle-stroke-color': 'rgba(255,255,255,0.8)',
        'circle-pitch-alignment': 'viewport',
        'circle-translate': [0, -4],
        'circle-translate-anchor': 'viewport',
      },
    });

    // Lớp 3: Icon Symbol 3D nổi trên cao độ địa hình
    map.addLayer({
      id: SYMBOL_LAYER_IDS.ICON_TEXT,
      type: 'symbol',
      source: SYMBOL_LAYER_IDS.SOURCE,
      minzoom: 11.0,
      layout: {
        visibility: visible ? 'visible' : 'none',
        'icon-image': [
          'concat',
          'icon-',
          ['get', 'type'],
          '-',
          ['get', 'alert_status'],
        ],
        'icon-size': [
          'interpolate', ['linear'], ['zoom'],
          11, 0.65,
          14, 1.0,
        ],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'icon-offset': [0, -4],
      },
    });

    // Lớp 4: Nhãn tên và thông số đo (ẩn khi zoom xa, chỉ hiện khi zoom gần >= 12.2)
    map.addLayer({
      id: SYMBOL_LAYER_IDS.LABEL,
      type: 'symbol',
      source: SYMBOL_LAYER_IDS.SOURCE,
      minzoom: 12.2,
      layout: {
        visibility: visible ? 'visible' : 'none',
        'text-field': [
          'concat',
          ['get', 'name'],
          '\n',
          [
            'case',
            ['==', ['get', 'type'], 'reservoir'],
            ['concat', ['to-string', ['coalesce', ['get', 'capacity_current_pct'], ['get', 'capacity_pct'], 0]], '% dung tích'],
            ['==', ['get', 'type'], 'hydropower'],
            ['concat', ['to-string', ['coalesce', ['get', 'power_output_mw'], 28]], ' MW • ', ['to-string', ['coalesce', ['get', 'capacity_current_pct'], ['get', 'capacity_pct'], 0]], '%'],
            ['==', ['get', 'type'], 'rain_station'],
            ['concat', ['to-string', ['coalesce', ['get', 'rainfall_24h'], ['get', 'rainfall_1h_mm'], 0]], ' mm'],
            ['concat', ['to-string', ['coalesce', ['get', 'water_level_m'], ['get', 'water_level'], 0]], ' m (giả lập)'],
          ],
        ],
        'text-size': [
          'interpolate', ['linear'], ['zoom'],
          11.5, 9,
          14, 11,
        ],
        'text-offset': [0, 1.4],
        'text-anchor': 'top',
        'text-font': ['Noto Sans Bold'],
        'text-allow-overlap': false,
        'text-pitch-alignment': 'viewport',
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': 'rgba(2, 8, 20, 0.9)',
        'text-halo-width': 2,
      },
    });

    // Đăng ký tương tác chuột
    const handleFeatureClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0] as HydrologyFeature;
      if (feat && onFeatureClick) {
        onFeatureClick(feat);
      }
    };

    const setCursor = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = 'pointer';
    };
    const resetCursor = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = '';
    };

    [SYMBOL_LAYER_IDS.CIRCLE, SYMBOL_LAYER_IDS.ICON_TEXT].forEach((layerId) => {
      map.on('click', layerId, handleFeatureClick);
      map.on('mouseenter', layerId, setCursor);
      map.on('mouseleave', layerId, resetCursor);
    });

    // LOD khi di chuyển bản đồ: tạm ẩn nhãn chữ dày đặc trong lúc xoay/kéo
    let prevLabelVis: any = null;
    const onMoveStart = () => {
      if (map.getLayer(SYMBOL_LAYER_IDS.LABEL)) {
        prevLabelVis = map.getLayoutProperty(SYMBOL_LAYER_IDS.LABEL, 'visibility') ?? 'visible';
        if (prevLabelVis === 'visible') {
          map.setLayoutProperty(SYMBOL_LAYER_IDS.LABEL, 'visibility', 'none');
        }
      }
    };
    const onMoveEnd = () => {
      if (prevLabelVis === 'visible' && map.getLayer(SYMBOL_LAYER_IDS.LABEL)) {
        map.setLayoutProperty(SYMBOL_LAYER_IDS.LABEL, 'visibility', 'visible');
      }
      prevLabelVis = null;
    };
    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);

    this.registeredEvents.set(map, () => {
      map.off('movestart', onMoveStart);
      map.off('moveend', onMoveEnd);
      [SYMBOL_LAYER_IDS.CIRCLE, SYMBOL_LAYER_IDS.ICON_TEXT].forEach((layerId) => {
        map.off('click', layerId, handleFeatureClick);
        map.off('mouseenter', layerId, setCursor);
        map.off('mouseleave', layerId, resetCursor);
      });
    });
  }

  /**
   * Cập nhật dữ liệu GeoJSON tức thời vào Source
   */
  public static updateSymbolData(map: MapLibreMap, data: HydrologyFeatureCollection | null): void {
    if (!map || !map.style) return;
    const src = map.getSource(SYMBOL_LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (src && data) {
      src.setData(data as GeoJSON.FeatureCollection);
    }
  }

  /**
   * Bật/tắt hiển thị biểu tượng
   */
  public static updateSymbolVisibility(map: MapLibreMap, visible: boolean): void {
    if (!map || !map.style) return;
    const vis = visible ? 'visible' : 'none';
    [SYMBOL_LAYER_IDS.CIRCLE, SYMBOL_LAYER_IDS.ICON_TEXT, SYMBOL_LAYER_IDS.LABEL].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });
  }

  /**
   * Áp dụng bộ lọc theo vùng và loại trạm
   */
  public static applySymbolFilters(
    map: MapLibreMap,
    regionFilter: 'all' | 'Khanh Hoa' | 'Ninh Thuan' = 'all',
    typeFilter: 'all' | 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station' = 'all'
  ): void {
    if (!map || !map.style) return;

    const filters: any[] = ['all'];
    if (regionFilter !== 'all') {
      filters.push(['==', ['get', 'region'], regionFilter]);
    }
    if (typeFilter !== 'all') {
      filters.push(['==', ['get', 'type'], typeFilter]);
    }

    const appliedFilter = filters.length > 1 ? filters : null;
    [SYMBOL_LAYER_IDS.CIRCLE, SYMBOL_LAYER_IDS.ICON_TEXT, SYMBOL_LAYER_IDS.LABEL].forEach((id) => {
      if (map.getLayer(id)) map.setFilter(id, appliedFilter as any);
    });
  }

  /**
   * Hủy sự kiện và giải phóng
   */
  public static cleanup3DSymbolLayers(map: MapLibreMap): void {
    const unregister = this.registeredEvents.get(map);
    if (unregister) {
      unregister();
      this.registeredEvents.delete(map);
    }
  }
}

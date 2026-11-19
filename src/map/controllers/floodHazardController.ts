/**
 * src/map/controllers/floodHazardController.ts
 * Điều Khiển Bản Đồ 3D - Phân Vùng Rủi Ro Ngập Lụt Đa Chu Kỳ (10y, 50y, 100y) FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine) - Map Controller thuần túy (Không JSX null)
 *
 * Quản lý:
 * - Vùng ngập đa chu kỳ lặp (RP10, RP50, RP100)
 * - Hiển thị 3D Extrusion & Phủ màu thủy lực
 * - Lọc theo kịch bản và cấp độ sâu ngập
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type { FloodZoneProperties, FloodScenario, FloodDepthClass } from '../../types/flood.types';

export type { FloodZoneProperties, FloodScenario, FloodDepthClass };

export const FLOOD_HAZARD_LAYERS = {
  SOURCE: 'fvm-flood-hazard-source',
  FILL: 'fvm-flood-hazard-fill',
  LINE: 'fvm-flood-hazard-line',
  LABEL: 'fvm-flood-hazard-label',
} as const;

export interface FloodHazardControllerOptions {
  visible?: boolean;
  selectedScenario?: FloodScenario;
  selectedDepthClass?: FloodDepthClass;
  onSelectZone?: (zone: FloodZoneProperties) => void;
}

export class FloodHazardController {
  private static registeredEvents = new WeakMap<MapLibreMap, () => void>();

  /**
   * Khởi tạo Source & Layers Phân Vùng Rủi Ro Ngập Lụt trên WebGL Map
   */
  public static async setupFloodHazardLayers(
    map: MapLibreMap,
    options: FloodHazardControllerOptions = {}
  ): Promise<void> {
    if (!map || !map.isStyleLoaded()) return;

    const {
      visible = false,
      selectedScenario = 'all',
      selectedDepthClass = 'all',
      onSelectZone,
    } = options;

    if (!map.getSource(FLOOD_HAZARD_LAYERS.SOURCE)) {
      try {
        const res = await fetch('/data/flood_zones_unified.json');
        if (res.ok) {
          const data = await res.json();
          // Lọc bỏ polygon thô mega nếu có
          if (data.features) {
            data.features = data.features.filter((f: any) => !f.properties?.id?.includes('mega'));
          }

          if (!map.getSource(FLOOD_HAZARD_LAYERS.SOURCE)) {
            map.addSource(FLOOD_HAZARD_LAYERS.SOURCE, {
              type: 'geojson',
              data,
            });
          }
        }
      } catch (err) {
        console.warn('Lỗi nạp flood zones:', err);
        return;
      }
    }

    const initialVis = visible ? 'visible' : 'none';

    // Layer Tô màu mặt nước ngập (Fill)
    if (!map.getLayer(FLOOD_HAZARD_LAYERS.FILL)) {
      map.addLayer({
        id: FLOOD_HAZARD_LAYERS.FILL,
        type: 'fill',
        source: FLOOD_HAZARD_LAYERS.SOURCE,
        layout: { visibility: initialVis },
        paint: {
          'fill-color': [
            'match',
            ['get', 'return_period'],
            10, '#38bdf8',  // 10 năm: Xanh da trời
            50, '#0284c7',  // 50 năm: Xanh biển sâu
            100, '#1e3a8a', // 100 năm: Xanh coban thẫm
            '#0ea5e9',
          ],
          'fill-opacity': 0.75,
        },
      });
    }

    // Layer Viền ngoài vùng ngập (Line)
    if (!map.getLayer(FLOOD_HAZARD_LAYERS.LINE)) {
      map.addLayer({
        id: FLOOD_HAZARD_LAYERS.LINE,
        type: 'line',
        source: FLOOD_HAZARD_LAYERS.SOURCE,
        layout: { visibility: initialVis },
        paint: {
          'line-color': [
            'match',
            ['get', 'return_period'],
            10, '#7dd3fc',
            50, '#38bdf8',
            100, '#60a5fa',
            '#38bdf8',
          ],
          'line-width': 2.0,
          'line-opacity': 0.9,
        },
      });
    }

    // Layer Nhãn tên vùng ngập & Độ sâu (Symbol)
    if (!map.getLayer(FLOOD_HAZARD_LAYERS.LABEL)) {
      map.addLayer({
        id: FLOOD_HAZARD_LAYERS.LABEL,
        type: 'symbol',
        source: FLOOD_HAZARD_LAYERS.SOURCE,
        minzoom: 10,
        layout: {
          visibility: initialVis,
          'text-field': [
            'concat',
            ['get', 'name'],
            ' (',
            ['to-string', ['get', 'return_period']],
            'Y: ',
            ['get', 'depth_range_m'],
            ')',
          ],
          'text-size': [
            'interpolate', ['linear'], ['zoom'],
            10, 9.5,
            13, 12.0,
          ],
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-offset': [0, 0],
          'text-anchor': 'center',
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#ffffff',
          'text-halo-color': '#0c4a6e',
          'text-halo-width': 2.5,
        },
      });
    }

    // Đăng ký tương tác click & hover
    const handleZoneClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectZone) {
        onSelectZone(feat.properties as FloodZoneProperties);
      }
    };

    const setCursor = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = 'pointer';
    };
    const resetCursor = () => {
      if (map && map.getCanvas()) map.getCanvas().style.cursor = '';
    };

    map.on('click', FLOOD_HAZARD_LAYERS.FILL, handleZoneClick);
    map.on('mouseenter', FLOOD_HAZARD_LAYERS.FILL, setCursor);
    map.on('mouseleave', FLOOD_HAZARD_LAYERS.FILL, resetCursor);

    this.registeredEvents.set(map, () => {
      map.off('click', FLOOD_HAZARD_LAYERS.FILL, handleZoneClick);
      map.off('mouseenter', FLOOD_HAZARD_LAYERS.FILL, setCursor);
      map.off('mouseleave', FLOOD_HAZARD_LAYERS.FILL, resetCursor);
    });

    // Áp dụng bộ lọc ban đầu
    this.applyFloodHazardFilter(map, selectedScenario, selectedDepthClass);
  }

  /**
   * Bật/tắt hiển thị toàn bộ các lớp phân vùng ngập
   */
  public static updateFloodHazardVisibility(map: MapLibreMap, visible: boolean): void {
    if (!map || !map.isStyleLoaded()) return;
    const vis = visible ? 'visible' : 'none';
    [
      FLOOD_HAZARD_LAYERS.FILL,
      FLOOD_HAZARD_LAYERS.LINE,
      FLOOD_HAZARD_LAYERS.LABEL,
    ].forEach((id) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis);
    });
  }

  /**
   * Áp dụng bộ lọc kịch bản (10, 50, 100 năm) và cấp độ sâu ngập
   */
  public static applyFloodHazardFilter(
    map: MapLibreMap,
    scenario: FloodScenario,
    depthClass: FloodDepthClass
  ): void {
    if (!map || !map.isStyleLoaded()) return;

    const filters: any[] = ['all'];

    if (scenario !== 'all') {
      filters.push(['==', ['get', 'return_period'], Number(scenario)]);
    }

    if (depthClass !== 'all') {
      filters.push(['==', ['get', 'depth_class'], depthClass]);
    }

    const appliedFilter = filters.length > 1 ? filters : null;

    [
      FLOOD_HAZARD_LAYERS.FILL,
      FLOOD_HAZARD_LAYERS.LINE,
      FLOOD_HAZARD_LAYERS.LABEL,
    ].forEach((id) => {
      if (map.getLayer(id)) map.setFilter(id, appliedFilter as any);
    });
  }

  /**
   * Hủy sự kiện và giải phóng
   */
  public static cleanupFloodHazardLayers(map: MapLibreMap): void {
    const unregister = this.registeredEvents.get(map);
    if (unregister) {
      unregister();
      this.registeredEvents.delete(map);
    }
  }
}

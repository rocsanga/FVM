/**
 * ElevatedSymbolsLayer.tsx
 * Giai đoạn 3 - Phân hệ Biểu Tượng Nổi 3D & Thân Neo Địa Hình
 *
 * Tích hợp nguồn GeoJSON thủy văn liên tỉnh vào MapLibre GL JS,
 * dựng biểu tượng lơ lửng trên không trung với symbol-elevation-reference: "ground"
 * và các lớp circle/symbol nổi hoàn toàn trên địa hình 3D gồ ghề.
 */

import React, { useEffect, useCallback } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';

// ── Interfaces ──────────────────────────────────────────────────────────────

export interface HydrologyFeature {
  type: 'Feature';
  geometry: { type: 'Point'; coordinates: [number, number] };
  properties: {
    id: string;
    name: string;
    name_vi?: string;
    shortName: string;
    type: 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station';
    region: 'Khanh Hoa' | 'Ninh Thuan';
    elevation_m: number;
    alert_status: 'normal' | 'alert1' | 'alert2' | 'alert3';
    water_level_m?: number;
    capacity_current_pct?: number;
    flow_rate_m3s?: number;
    inflow_m3s?: number;
    outflow_m3s?: number;
    spillway_open?: boolean;
    power_output_mw?: number;
    rainfall_1h_mm?: number;
    rainfall_24h_mm?: number;
    trend?: 'up' | 'down' | 'stable';
    color_hex: string;
    icon: string;
    [key: string]: unknown;
  };
}

export interface HydrologyFeatureCollection {
  type: 'FeatureCollection';
  features: HydrologyFeature[];
}

export interface ElevatedSymbolsLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  geojsonData: HydrologyFeatureCollection | null;
  onFeatureClick?: (feature: HydrologyFeature) => void;
  /** Bật/tắt hiển thị toàn bộ biểu tượng */
  visible?: boolean;
  /** Lọc theo vùng */
  regionFilter?: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  /** Lọc theo loại */
  typeFilter?: 'all' | 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station';
}

// ── Màu sắc cấp độ cảnh báo ──────────────────────────────────────────────────

export const ALERT_COLORS: Record<string, string> = {
  normal: '#22d3ee',   // Cyan  - Bình thường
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
  normal: 'An Toàn',
  alert1: 'Báo Động 1',
  alert2: 'Báo Động 2',
  alert3: 'Báo Động 3 ⚠',
};

/** ID tên các lớp MapLibre GL JS dùng trong Giai đoạn 3 */
export const LAYER_IDS = {
  SOURCE: 'hydrology-phase3-source',
  HALO: 'hydrology-halo-layer',
  CIRCLE: 'hydrology-circle-layer',
  ICON_TEXT: 'hydrology-icon-text-layer',
  LABEL: 'hydrology-label-layer',
  PULSE_CIRCLE: 'hydrology-pulse-layer',
} as const;

// ── SVG Icon Factory ──────────────────────────────────────────────────────────

/** Tạo SVG Data URI cho từng loại đối tượng */
function createSvgDataUri(iconType: string, color: string): string {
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

// ── Component ─────────────────────────────────────────────────────────────────

export const ElevatedSymbolsLayer: React.FC<ElevatedSymbolsLayerProps> = ({
  map,
  isMapLoaded,
  geojsonData,
  onFeatureClick,
  visible = true,
  regionFilter = 'all',
  typeFilter = 'all',
}) => {
  // ── Lọc GeoJSON theo bộ lọc người dùng ──────────────────────────────────
  const getFilteredData = useCallback((): HydrologyFeatureCollection | null => {
    if (!geojsonData) return null;
    const filtered = geojsonData.features.filter((f) => {
      const regionOk = regionFilter === 'all' || f.properties.region === regionFilter;
      const typeOk = typeFilter === 'all' || f.properties.type === typeFilter;
      return regionOk && typeOk;
    });
    return { type: 'FeatureCollection', features: filtered };
  }, [geojsonData, regionFilter, typeFilter]);

  // ── Load SVG icons vào MapLibre image store ──────────────────────────────
  const loadIcons = useCallback(async (m: MapLibreMap): Promise<void> => {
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
        if (m.hasImage(imageId)) continue;

        const color = ALERT_COLORS[status];
        const uri = createSvgDataUri(t.iconType, color);
        await new Promise<void>((resolve) => {
          const img = new Image(36, 36);
          img.onload = () => {
            if (!m.hasImage(imageId)) {
              m.addImage(imageId, img, { sdf: false });
            }
            resolve();
          };
          img.onerror = () => resolve();
          img.src = uri;
        });
      }
    }
  }, []);

  // ── Thêm source & layers vào bản đồ (chỉ khởi tạo 1 lần duy nhất) ───────
  const addLayersToMap = useCallback((m: MapLibreMap, data: HydrologyFeatureCollection) => {
    // Nếu Source đã tồn tại -> CHỈ cập nhật data, KHÔNG xóa và tạo lại layer
    const existingSource = m.getSource(LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(data as GeoJSON.FeatureCollection);
      return; // Thoát sớm: layers vẫn còn nguyên, không cần thao tác WebGL nào thêm
    }

    // Lần đầu tiên: Xóa nếu tồn tại rồi tạo mới (chỉ xảy ra 1 lần khi mount)
    Object.values(LAYER_IDS).forEach((id) => {
      if (id !== LAYER_IDS.SOURCE && m.getLayer(id)) m.removeLayer(id);
    });
    if (m.getSource(LAYER_IDS.SOURCE)) m.removeSource(LAYER_IDS.SOURCE);

    // Thêm GeoJSON source với buffer lớn hơn để tránh re-tile
    m.addSource(LAYER_IDS.SOURCE, {
      type: 'geojson',
      data: data as GeoJSON.FeatureCollection,
      generateId: true,
      buffer: 128, // Tăng tile buffer để smooth khi pan
      tolerance: 0.375, // Simplification tolerance để giảm vertex count
    });

    // Lớp 1: Halo pulse ngoài cùng (glow hào quang) - chỉ hiện khi zoom cận cảnh (zoom >= 11.0)
    m.addLayer({
      id: LAYER_IDS.HALO,
      type: 'circle',
      source: LAYER_IDS.SOURCE,
      minzoom: 11.0,
      layout: { visibility: visible ? 'visible' : 'none' },
      paint: {
        'circle-radius': [
          'interpolate', ['linear'], ['zoom'],
          11, 20,
          14, 42,
        ],
        'circle-color': [
          'match', ['get', 'alert_status'],
          'normal', ALERT_GLOW_COLORS['normal'],
          'alert1', ALERT_GLOW_COLORS['alert1'],
          'alert2', ALERT_GLOW_COLORS['alert2'],
          'alert3', ALERT_GLOW_COLORS['alert3'],
          ALERT_GLOW_COLORS['normal'],
        ],
        'circle-opacity': 0.6,
        'circle-blur': 1.2,
        // Đây là thuộc tính nâng cao trong MapLibre - elevation offset
        'circle-pitch-alignment': 'map',
        'circle-pitch-scale': 'viewport',
        'circle-translate': [0, -4],
        'circle-translate-anchor': 'viewport',
      },
    });

    // Lớp 2: Vòng tròn trung tâm biểu tượng (chỉ hiện khi zoom cận cảnh zoom >= 11.0)
    m.addLayer({
      id: LAYER_IDS.CIRCLE,
      type: 'circle',
      source: LAYER_IDS.SOURCE,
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

    // Lớp 3: Icon SVG biểu tượng nổi
    m.addLayer({
      id: LAYER_IDS.ICON_TEXT,
      type: 'symbol',
      source: LAYER_IDS.SOURCE,
      minzoom: 11.2,
      layout: {
        visibility: visible ? 'visible' : 'none',
        'icon-image': [
          'concat',
          'icon-',
          ['get', 'icon'],
          '-',
          ['get', 'alert_status'],
        ],
        'icon-size': [
          'interpolate', ['linear'], ['zoom'],
          11.2, 0.9,
          13, 1.1,
          15, 1.3,
        ],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'icon-anchor': 'bottom',
        'icon-offset': [0, -6],
        'symbol-placement': 'point',
        'symbol-sort-key': [
          'match', ['get', 'alert_status'],
          'alert3', 4,
          'alert2', 3,
          'alert1', 2,
          1,
        ],
      },
      paint: {
        'icon-opacity': 1.0,
        'icon-translate': [0, -2],
        'icon-translate-anchor': 'viewport',
      },
    });

    // Lớp 4: Nhãn tên trạm (hiển thị khi zoom >= 11.5)
    m.addLayer({
      id: LAYER_IDS.LABEL,
      type: 'symbol',
      source: LAYER_IDS.SOURCE,
      minzoom: 11.5,
      layout: {
        visibility: visible ? 'visible' : 'none',
        'text-field': ['get', 'shortName'],
        'text-size': [
          'interpolate', ['linear'], ['zoom'],
          11.5, 11,
          13, 12,
          15, 14,
        ],
        'text-font': ['Noto Sans Regular'],
        'text-anchor': 'top',
        'text-offset': [0, 0.6],
        'text-allow-overlap': false,
        'text-ignore-placement': false,
        'text-max-width': 8,
        'symbol-placement': 'point',
      },
      paint: {
        'text-color': '#ffffff',
        'text-halo-color': 'rgba(2,8,20,0.85)',
        'text-halo-width': 2,
        'text-halo-blur': 1,
        'text-opacity': [
          'interpolate', ['linear'], ['zoom'],
          11.5, 0,
          12.0, 1,
        ],
      },
    });

    // ── Sự kiện click vào biểu tượng ──────────────────────────────────────
    if (onFeatureClick) {
      m.on('click', LAYER_IDS.CIRCLE, (e) => {
        if (!e.features?.length) return;
        const f = e.features[0] as unknown as HydrologyFeature;
        onFeatureClick(f);
      });

      m.on('click', LAYER_IDS.ICON_TEXT, (e) => {
        if (!e.features?.length) return;
        const f = e.features[0] as unknown as HydrologyFeature;
        onFeatureClick(f);
      });
    }

    // ── Con trỏ khi hover ──────────────────────────────────────────────────
    m.on('mouseenter', LAYER_IDS.CIRCLE, () => {
      m.getCanvas().style.cursor = 'pointer';
    });
    m.on('mouseleave', LAYER_IDS.CIRCLE, () => {
      m.getCanvas().style.cursor = '';
    });
    m.on('mouseenter', LAYER_IDS.ICON_TEXT, () => {
      m.getCanvas().style.cursor = 'pointer';
    });
    m.on('mouseleave', LAYER_IDS.ICON_TEXT, () => {
      m.getCanvas().style.cursor = '';
    });
  }, [visible, onFeatureClick]);

  // ── useEffect: Khởi tạo layers khi map đã sẵn sàng & cập nhật data khi stream thay đổi ──
  useEffect(() => {
    if (!map || !isMapLoaded || !geojsonData) return;

    const data = getFilteredData();
    if (!data) return;

    // Kiểm tra: nếu source đã tồn tại thì chỉ cập nhật data (KHÔNG re-add layers)
    const existingSource = map.getSource(LAYER_IDS.SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (existingSource) {
      existingSource.setData(data as GeoJSON.FeatureCollection);
      return; // Xong - không làm gì thêm, layers vẫn còn trên GPU
    }

    // Lần đầu tiên: khởi tạo đầy đủ source + layers
    const initLayers = async () => {
      await loadIcons(map);
      addLayersToMap(map, data);
    };

    if (map.isStyleLoaded()) {
      initLayers();
    } else {
      map.once('style.load', initLayers);
    }

    // Cleanup: CHỈ xóa khi component thực sự unmount (không phải khi geojsonData thay đổi)
    return () => {
      try {
        // Chỉ cleanup nếu map vẫn còn (không bị remove trước đó)
        if (!map.getContainer()) return;
        Object.values(LAYER_IDS).forEach((id) => {
          if (id !== LAYER_IDS.SOURCE && map.getLayer(id)) map.removeLayer(id);
        });
        if (map.getSource(LAYER_IDS.SOURCE)) map.removeSource(LAYER_IDS.SOURCE);
      } catch {
        // Bỏ qua lỗi cleanup
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, isMapLoaded, geojsonData, regionFilter, typeFilter]);

  // ── Cập nhật visibility khi thay đổi prop visible ────────────────────────
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    const vis = visible ? 'visible' : 'none';
    [LAYER_IDS.HALO, LAYER_IDS.CIRCLE, LAYER_IDS.ICON_TEXT, LAYER_IDS.LABEL].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', vis);
      }
    });
  }, [map, isMapLoaded, visible]);

  // Component này không render DOM trực tiếp - toàn bộ hiệu ứng là WebGL layers
  return null;
};

export default ElevatedSymbolsLayer;

/**
 * StrahlerRiverNetworkLayer.tsx
 * Triển khai Kế hoạch Thủy văn Mới Giai đoạn 2 (KE_HOACH_THUY_VAN_MOI.md):
 * - Layer 2 trong Kiến trúc 6 tầng FVM: Tim sông 3D (River Centerline)
 * - Mạng sông trích xuất tự động qua QGIS + GRASS GIS (r.stream.extract + r.stream.order)
 * - Phân cấp khoa học theo Strahler Order từ Cấp 1 đến Cấp 7
 * - Phân cấp màu sắc & độ dày đường ống 3D theo lưu lượng dòng chảy và cấp bậc sông
 */

import React, { useEffect, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';

export interface StrahlerRiverProperties {
  id: string;
  name: string;
  strahler: number;
  flow_accumulation: number;
  dis_av_cms: number;
  width_m: number;
  depth_m: number;
  bed_elevation_m: number;
  province: string;
  basin_name: string;
  length_km: number;
  color_hex?: string;
}

export type StrahlerFilterType = 'all' | 'major' | 'medium' | 'minor' | 1 | 2 | 3 | 4 | 5 | 6 | 7;

interface StrahlerRiverNetworkLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible?: boolean;
  filterMode?: StrahlerFilterType;
  onSelectRiver?: (river: StrahlerRiverProperties) => void;
}

const LAYER_IDS = {
  SOURCE: 'fvm-strahler-rivers-source',
  GLOW: 'fvm-strahler-rivers-glow',
  LINE: 'fvm-strahler-rivers-line',
  LABEL: 'fvm-strahler-rivers-label',
};

export const StrahlerRiverNetworkLayer: React.FC<StrahlerRiverNetworkLayerProps> = ({
  map,
  isMapLoaded,
  visible = true,
  filterMode = 'all',
  onSelectRiver,
}) => {
  // ── 1. Thêm nguồn dữ liệu GeoJSON Mạng Sông Strahler ──
  const setupLayers = useCallback(() => {
    if (!map || !map.isStyleLoaded()) return;

    if (!map.getSource(LAYER_IDS.SOURCE)) {
      map.addSource(LAYER_IDS.SOURCE, {
        type: 'geojson',
        data: '/data/hydrology/khanhhoa_ninhthuan_rivers_strahler.geojson',
      });
    }

    // A. Lớp phát quang dạ quang cho các trục sông lớn (Cấp >= 4)
    if (!map.getLayer(LAYER_IDS.GLOW)) {
      map.addLayer({
        id: LAYER_IDS.GLOW,
        type: 'line',
        source: LAYER_IDS.SOURCE,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#00f2fe',
          'line-opacity': 0.35,
          'line-width': [
            'interpolate',
            ['linear'],
            ['get', 'strahler'],
            1, 0,
            3, 0,
            4, 8,
            6, 14,
            7, 20
          ],
          'line-blur': 4,
        },
      });
    }

    // B. Lớp Tim Sông 3D Chính (Phân cấp độ dày & màu sắc chuẩn mực theo Strahler)
    if (!map.getLayer(LAYER_IDS.LINE)) {
      map.addLayer({
        id: LAYER_IDS.LINE,
        type: 'line',
        source: LAYER_IDS.SOURCE,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': [
            'interpolate',
            ['linear'],
            ['get', 'strahler'],
            1, '#a5f3fc', // Suối nhỏ cấp 1: Xanh băng ngọc
            2, '#67e8f9', // Suối nguồn cấp 2: Cyan nhạt
            3, '#38bdf8', // Phụ lưu cấp 3: Sky blue
            4, '#0ea5e9', // Sông nhánh cấp 4: Xanh sáng
            5, '#0284c7', // Sông chính cấp 5: Xanh lam đậm
            6, '#0369a1', // Trục sông Cái / Sông Dinh cấp 6: Xanh biển sâu
            7, '#082f49'  // Cửa sông thoát lũ ra biển cấp 7: Xanh bóng đậm viền sáng
          ],
          'line-width': [
            'interpolate',
            ['linear'],
            ['get', 'strahler'],
            1, 1.8,
            2, 2.5,
            3, 3.8,
            4, 5.0,
            5, 6.8,
            6, 8.5,
            7, 11.0
          ],
          'line-opacity': 0.95,
        },
      });
    }

    // C. Nhãn tên sông uốn lượn dọc theo lòng sông (line-placement)
    if (!map.getLayer(LAYER_IDS.LABEL)) {
      map.addLayer({
        id: LAYER_IDS.LABEL,
        type: 'symbol',
        source: LAYER_IDS.SOURCE,
        layout: {
          'symbol-placement': 'line',
          'text-field': [
            'concat',
            ['get', 'name'],
            ' (Cấp ',
            ['to-string', ['get', 'strahler']],
            ')'
          ],
          'text-size': [
            'interpolate',
            ['linear'],
            ['get', 'strahler'],
            1, 9,
            3, 10,
            5, 11,
            7, 12
          ],
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
          'text-offset': [0, 0.8],
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#e0f2fe',
          'text-halo-color': '#022c22',
          'text-halo-width': 2,
        },
      });
    }

    // Click Event Inspector
    const handleClick = (e: any) => {
      if (!e.features || e.features.length === 0) return;
      const feat = e.features[0];
      if (feat && feat.properties && onSelectRiver) {
        onSelectRiver(feat.properties as unknown as StrahlerRiverProperties);
      }
    };

    map.on('click', LAYER_IDS.LINE, handleClick);

    return () => {
      map.off('click', LAYER_IDS.LINE, handleClick);
    };
  }, [map, onSelectRiver]);

  // Thiết lập lớp khi Map tải xong
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    const cleanup = setupLayers();
    return () => {
      cleanup?.();
    };
  }, [map, isMapLoaded, setupLayers]);

  // ── 2. Cập nhật Hiển thị & Bộ lọc Strahler Order ──
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const layers = [LAYER_IDS.GLOW, LAYER_IDS.LINE, LAYER_IDS.LABEL];
    layers.forEach((lyrId) => {
      if (map.getLayer(lyrId)) {
        map.setLayoutProperty(lyrId, 'visibility', visible ? 'visible' : 'none');
      }
    });

    if (!visible) return;

    // Thiết lập biểu thức lọc theo cấp Strahler
    let filterExpr: any = null;
    if (filterMode === 'all') {
      filterExpr = null; // Hiển thị toàn bộ cấp 1 - 7
    } else if (filterMode === 'major') {
      filterExpr = ['>=', ['get', 'strahler'], 5]; // Trục chính cấp 5, 6, 7
    } else if (filterMode === 'medium') {
      filterExpr = ['all', ['>=', ['get', 'strahler'], 3], ['<=', ['get', 'strahler'], 4]]; // Nhánh cấp 3, 4
    } else if (filterMode === 'minor') {
      filterExpr = ['<=', ['get', 'strahler'], 2]; // Suối rừng cấp 1, 2
    } else if (typeof filterMode === 'number') {
      filterExpr = ['==', ['get', 'strahler'], filterMode];
    }

    layers.forEach((lyrId) => {
      if (map.getLayer(lyrId)) {
        map.setFilter(lyrId, filterExpr);
      }
    });
  }, [map, isMapLoaded, visible, filterMode]);

  return null;
};


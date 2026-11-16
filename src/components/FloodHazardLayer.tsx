/**
 * FloodHazardLayer.tsx
 * Quản lý các lớp Bản đồ Phân Vùng Rủi Ro Ngập Lụt Đa Chu Kỳ (10y, 50y, 100y)
 * trên nền WebGL MapLibre GL JS
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export type FloodScenario = 'all' | 10 | 50 | 100;
export type FloodDepthClass = 'all' | 'low' | 'medium' | 'high' | 'extreme';

export interface FloodZoneProperties {
  id: string;
  name: string;
  return_period: number;
  probability_pct: number;
  depth_class: string;
  depth_range_m: string;
  inundated_area_km2: number;
  affected_population: number;
  basin: string;
  region: 'Khanh Hoa' | 'Ninh Thuan';
  color: string;
}

export interface FloodHazardLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  selectedScenario: FloodScenario;
  selectedDepthClass: FloodDepthClass;
  onSelectZone?: (zone: FloodZoneProperties) => void;
}

const LAYER_IDS = {
  SOURCE: 'fvm-flood-hazard-source',
  FILL: 'fvm-flood-hazard-fill',
  LINE: 'fvm-flood-hazard-line',
  LABEL: 'fvm-flood-hazard-label',
};

export const FloodHazardLayer: React.FC<FloodHazardLayerProps> = ({
  map,
  isMapLoaded,
  visible,
  selectedScenario,
  selectedDepthClass,
  onSelectZone,
}) => {
  const isInitializedRef = useRef(false);
  const rawDataRef = useRef<any>(null);

  // 1. Tải và khởi tạo Source & Layers
  useEffect(() => {
    if (!map || !isMapLoaded || isInitializedRef.current) return;

    fetch('/data/flood_zones_unified.json')
      .then((res) => res.json())
      .then((data) => {
        // Loại bỏ hoàn toàn các polygon mega bao phủ thô toàn tỉnh gây che khuất bản đồ
        if (data.features) {
          data.features = data.features.filter((f: any) => !f.properties?.id?.includes('mega'));
        }
        rawDataRef.current = data;

        if (map.getSource(LAYER_IDS.SOURCE)) return;

        map.addSource(LAYER_IDS.SOURCE, {
          type: 'geojson',
          data: data,
        });

        const initialVisibility = visible ? 'visible' : 'none';

        // Layer Tô màu mặt nước ngập (Fill) - Chuẩn dải xanh thủy lực Ảnh 2
        map.addLayer({
          id: LAYER_IDS.FILL,
          type: 'fill',
          source: LAYER_IDS.SOURCE,
          layout: {
            visibility: initialVisibility,
          },
          paint: {
            'fill-color': [
              'match',
              ['get', 'return_period'],
              10, '#38bdf8', // 10 năm: Xanh da trời trung tính (0.5 - 1.0m)
              50, '#0284c7', // 50 năm: Xanh biển sâu (1.0 - 2.0m)
              100, '#1e3a8a', // 100 năm: Xanh coban thẫm (>2.0m)
              '#0ea5e9'
            ],
            'fill-opacity': 0.75,
          },
        });

        // Layer Viền ngoài vùng ngập (Line)
        map.addLayer({
          id: LAYER_IDS.LINE,
          type: 'line',
          source: LAYER_IDS.SOURCE,
          layout: {
            visibility: initialVisibility,
          },
          paint: {
            'line-color': [
              'match',
              ['get', 'return_period'],
              10, '#0284c7',
              50, '#0369a1',
              100, '#0f172a',
              '#0284c7'
            ],
            'line-width': 2,
            'line-dasharray': [3, 1],
          },
        });

        // Layer Nhãn tên vùng ngập (Chỉ hiển thị tên địa phương / khu vực khi zoom >= 11.0)
        map.addLayer({
          id: LAYER_IDS.LABEL,
          type: 'symbol',
          source: LAYER_IDS.SOURCE,
          minzoom: 11.0,
          layout: {
            visibility: initialVisibility,
            'text-field': ['get', 'name'],
            'text-size': 11,
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-offset': [0, 0],
            'text-anchor': 'center',
            'text-max-width': 12,
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#0f172a',
            'text-halo-width': 2,
          },
        });

        // Click Event Inspector
        map.on('click', LAYER_IDS.FILL, (e) => {
          if (!e.features || e.features.length === 0) return;
          const feat = e.features[0];
          if (onSelectZone && feat.properties) {
            onSelectZone(feat.properties as unknown as FloodZoneProperties);
          }
        });

        // Hover cursor
        map.on('mouseenter', LAYER_IDS.FILL, () => {
          map.getCanvas().style.cursor = 'pointer';
        });
        map.on('mouseleave', LAYER_IDS.FILL, () => {
          map.getCanvas().style.cursor = '';
        });

        isInitializedRef.current = true;
      })
      .catch((err) => console.warn('Không thể nạp dữ liệu vùng ngập lụt:', err));
  }, [map, isMapLoaded, onSelectZone]);

  // 2. Cập nhật Visibility và Lọc theo Kịch bản & Độ sâu
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;

    const layers = [LAYER_IDS.FILL, LAYER_IDS.LINE, LAYER_IDS.LABEL];
    const visibilityVal = visible ? 'visible' : 'none';

    layers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibilityVal);
      }
    });

    if (!visible) return;

    // Xây dựng biểu thức Filter
    const filters: any[] = ['all'];

    if (selectedScenario !== 'all') {
      filters.push(['==', ['get', 'return_period'], selectedScenario]);
    }

    if (selectedDepthClass !== 'all') {
      filters.push(['==', ['get', 'depth_class'], selectedDepthClass]);
    }

    const finalFilter = filters.length > 1 ? (filters as any) : null;

    layers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setFilter(id, finalFilter);
      }
    });
  }, [map, isMapLoaded, visible, selectedScenario, selectedDepthClass]);

  return null;
};

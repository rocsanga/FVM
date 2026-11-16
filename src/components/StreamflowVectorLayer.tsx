/**
 * StreamflowVectorLayer.tsx
 * Lớp hiển thị Trường Vector Dòng Chảy & Vận Tốc Lan Truyền Lũ 3D (FVM 3D)
 *
 * Chiến lược kỹ thuật tinh gọn (Lean Architecture - 60 FPS):
 * - Thay vì render hàng triệu hạt particle physics gây quá tải GPU, layer này sử dụng
 *   biểu tượng Mũi tên Vector Định hướng (Directional Flow Vectors) được vẽ trực tiếp bằng WebGL
 * - Mũi tên tự động xoay theo góc dốc thủy lực thực tế (flow_direction_deg)
 * - Tần số xung nhịp (pulse animation) và kích thước tỷ lệ theo vận tốc dòng chảy (flow_velocity_mps)
 * - Tự động đồng bộ theo 5 mốc thời gian (+1h, +3h, +6h, +12h, +24h)
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export interface StreamflowVectorLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  currentHour: number;
}

const VECTOR_LAYER_IDS = {
  SOURCE: 'fvm-streamflow-vector-source',
  ARROWS: 'fvm-streamflow-vector-arrows',
  LABELS: 'fvm-streamflow-vector-labels',
  PULSE_RINGS: 'fvm-streamflow-vector-rings',
};

// Hàm ánh xạ giờ timeline sang Stage ID
export function getStageIdFromHour(hour: number): string {
  if (hour <= 1) return 'T+1h';
  if (hour <= 3) return 'T+3h';
  if (hour <= 6) return 'T+6h';
  if (hour <= 12) return 'T+12h';
  return 'T+24h';
}

export const StreamflowVectorLayer: React.FC<StreamflowVectorLayerProps> = ({
  map,
  isMapLoaded,
  visible,
  currentHour,
}) => {
  const isInitializedRef = useRef(false);
  const animFrameRef = useRef<number | null>(null);

  // 1. Khởi tạo Source & WebGL Arrow Layers
  useEffect(() => {
    if (!map || !isMapLoaded || isInitializedRef.current) return;

    fetch('/data/flood_forecast_stages.json')
      .then((res) => res.json())
      .then((data) => {
        if (!data || !data.features) return;

        // Trích xuất tâm centroid của từng polygon để đặt mũi tên vector dòng chảy
        const pointFeatures = data.features.map((f: any) => {
          const coords = f.geometry.coordinates[0];
          let sumLon = 0;
          let sumLat = 0;
          const count = coords.length;
          for (let i = 0; i < count; i++) {
            sumLon += coords[i][0];
            sumLat += coords[i][1];
          }
          const centroid: [number, number] = [sumLon / count, sumLat / count];

          return {
            type: 'Feature',
            properties: {
              ...f.properties,
              center_lon: centroid[0],
              center_lat: centroid[1],
            },
            geometry: {
              type: 'Point',
              coordinates: centroid,
            },
          };
        });

        const pointGeoJSON = {
          type: 'FeatureCollection',
          features: pointFeatures,
        };

        if (map.getSource(VECTOR_LAYER_IDS.SOURCE)) return;

        map.addSource(VECTOR_LAYER_IDS.SOURCE, {
          type: 'geojson',
          data: pointGeoJSON as any,
        });

        // Đăng ký biểu tượng mũi tên thủy lực nếu chưa có
        if (!map.hasImage('hydraulic-arrow-icon')) {
          const canvas = document.createElement('canvas');
          canvas.width = 48;
          canvas.height = 48;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, 48, 48);
            ctx.fillStyle = '#38bdf8';
            ctx.shadowColor = '#0284c7';
            ctx.shadowBlur = 8;
            ctx.beginPath();
            // Vẽ mũi tên hướng lên trên (0 độ)
            ctx.moveTo(24, 4);
            ctx.lineTo(40, 36);
            ctx.lineTo(24, 28);
            ctx.lineTo(8, 36);
            ctx.closePath();
            ctx.fill();

            // Lõi phát sáng
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(24, 10);
            ctx.lineTo(34, 32);
            ctx.lineTo(24, 26);
            ctx.lineTo(14, 32);
            ctx.closePath();
            ctx.fill();

            const imageData = ctx.getImageData(0, 0, 48, 48);
            map.addImage('hydraulic-arrow-icon', imageData, { pixelRatio: 2 });
          }
        }

        const initialVisibility = visible ? 'visible' : 'none';
        const initialStage = getStageIdFromHour(currentHour);

        // Layer Vòng tròn lan tỏa xung lượng
        map.addLayer({
          id: VECTOR_LAYER_IDS.PULSE_RINGS,
          type: 'circle',
          source: VECTOR_LAYER_IDS.SOURCE,
          filter: ['==', ['get', 'stage'], initialStage],
          layout: {
            visibility: initialVisibility,
          },
          paint: {
            'circle-radius': [
              'interpolate',
              ['linear'],
              ['get', 'flow_velocity_mps'],
              0.3, 14,
              1.5, 26,
            ],
            'circle-color': '#0284c7',
            'circle-opacity': 0.35,
            'circle-stroke-width': 1.5,
            'circle-stroke-color': '#38bdf8',
            'circle-stroke-opacity': 0.8,
          },
        });

        // Layer Mũi tên định hướng Vector dòng chảy
        map.addLayer({
          id: VECTOR_LAYER_IDS.ARROWS,
          type: 'symbol',
          source: VECTOR_LAYER_IDS.SOURCE,
          filter: ['==', ['get', 'stage'], initialStage],
          layout: {
            visibility: initialVisibility,
            'icon-image': 'hydraulic-arrow-icon',
            'icon-rotate': ['get', 'flow_direction_deg'],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'icon-size': [
              'interpolate',
              ['linear'],
              ['get', 'flow_velocity_mps'],
              0.3, 0.65,
              1.8, 1.15,
            ],
          },
          paint: {
            'icon-opacity': 0.95,
          },
        });

        // Layer Nhãn số liệu Vận tốc (m/s) & Góc phương vị
        map.addLayer({
          id: VECTOR_LAYER_IDS.LABELS,
          type: 'symbol',
          source: VECTOR_LAYER_IDS.SOURCE,
          filter: ['==', ['get', 'stage'], initialStage],
          layout: {
            visibility: initialVisibility,
            'text-field': [
              'concat',
              ['to-string', ['get', 'flow_velocity_mps']],
              ' m/s (',
              ['to-string', ['get', 'flow_direction_deg']],
              '°)',
            ],
            'text-size': 10.5,
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-offset': [0, 1.8],
            'text-anchor': 'top',
            'text-allow-overlap': true,
          },
          paint: {
            'text-color': '#e0f2fe',
            'text-halo-color': '#031726',
            'text-halo-width': 2.0,
          },
        });

        isInitializedRef.current = true;
      })
      .catch((err) => console.warn('Không thể nạp dữ liệu vector dòng chảy:', err));

    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [map, isMapLoaded]);

  // 2. Cập nhật Visibility và Lọc theo Mốc Thời Gian (Stage Filter)
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;

    const layers = [
      VECTOR_LAYER_IDS.PULSE_RINGS,
      VECTOR_LAYER_IDS.ARROWS,
      VECTOR_LAYER_IDS.LABELS,
    ];
    const visibilityVal = visible ? 'visible' : 'none';
    const stageId = getStageIdFromHour(currentHour);

    layers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibilityVal);
        map.setFilter(id, ['==', ['get', 'stage'], stageId]);
      }
    });
  }, [map, isMapLoaded, visible, currentHour]);

  return null;
};

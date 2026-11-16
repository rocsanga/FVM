/**
 * MajorLandmarksLayer.tsx
 * Lớp Chỉ Báo Địa Danh Trọng Điểm ở Góc Nhìn Vĩ Mô (Macro Overview)
 *
 * Chỉ hiển thị ở mức zoom toàn cảnh (zoom < 11.2):
 * - TP. Nha Trang
 * - Huyện Diên Khánh
 * - TP. Phan Rang - Tháp Chàm
 * - Thị xã Ninh Hòa
 * - TP. Cam Ranh
 *
 * Sử dụng WebGL Native Layer (MapLibre Symbol & Circle), hoàn toàn không tốn DOM element,
 * giữ vững 60 FPS cố định và tự động ẩn khi người dùng zoom lại gần (zoom >= 11.2).
 */

import React, { useEffect } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export interface MajorLandmark {
  id: string;
  name: string;
  province: string;
  coords: [number, number];
  zoom: number;
  pitch: number;
  role: 'center' | 'subcenter';
}

export const MAJOR_LANDMARKS: MajorLandmark[] = [
  { id: 'lm_nt', name: 'TP. Nha Trang', province: 'Khánh Hòa', coords: [109.1967, 12.2388], zoom: 12.8, pitch: 58, role: 'center' },
  { id: 'lm_dk', name: 'Huyện Diên Khánh', province: 'Khánh Hòa', coords: [109.0944, 12.2611], zoom: 12.5, pitch: 60, role: 'center' },
  { id: 'lm_pr', name: 'TP. Phan Rang - Tháp Chàm', province: 'Ninh Thuận', coords: [108.9950, 11.5650], zoom: 13.0, pitch: 56, role: 'center' },
  { id: 'lm_nh', name: 'Phường Ninh Hòa (TX. Ninh Hòa)', province: 'Khánh Hòa', coords: [109.1306, 12.4961], zoom: 12.0, pitch: 55, role: 'subcenter' },
  { id: 'lm_cr', name: 'TP. Cam Ranh', province: 'Khánh Hòa', coords: [109.1417, 11.9167], zoom: 12.5, pitch: 55, role: 'subcenter' },
];

export interface MajorLandmarksLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible?: boolean;
  onSelectLandmark?: (coords: [number, number], zoom: number, pitch: number) => void;
}

const LAYER_IDS = {
  SOURCE: 'fvm-major-landmarks-source',
  GLOW: 'fvm-major-landmarks-glow',
  CIRCLE: 'fvm-major-landmarks-circle',
  LABEL: 'fvm-major-landmarks-label',
} as const;

export const MajorLandmarksLayer: React.FC<MajorLandmarksLayerProps> = ({
  map,
  isMapLoaded,
  visible = true,
  onSelectLandmark,
}) => {
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const geojson: GeoJSON.FeatureCollection = {
      type: 'FeatureCollection',
      features: MAJOR_LANDMARKS.map((lm) => ({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: lm.coords,
        },
        properties: {
          id: lm.id,
          name: lm.name,
          province: lm.province,
          zoom: lm.zoom,
          pitch: lm.pitch,
          role: lm.role,
        },
      })),
    };

    // Khởi tạo Source
    if (!map.getSource(LAYER_IDS.SOURCE)) {
      map.addSource(LAYER_IDS.SOURCE, {
        type: 'geojson',
        data: geojson,
      });
    }

    // Lớp 1: Hào quang phát sáng (Glow aura) - chỉ hiện ở zoom < 11.2
    if (!map.getLayer(LAYER_IDS.GLOW)) {
      map.addLayer({
        id: LAYER_IDS.GLOW,
        type: 'circle',
        source: LAYER_IDS.SOURCE,
        maxzoom: 11.2,
        layout: { visibility: visible ? 'visible' : 'none' },
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            7, 16,
            9, 24,
            11.2, 30,
          ],
          'circle-color': [
            'match', ['get', 'role'],
            'center', 'rgba(6, 182, 212, 0.45)', // Cyan
            'rgba(16, 185, 129, 0.35)', // Emerald
          ],
          'circle-blur': 0.8,
          'circle-opacity': [
            'interpolate', ['linear'], ['zoom'],
            8.0, 0.7,
            10.5, 0.5,
            11.2, 0,
          ],
        },
      });
    }

    // Lớp 2: Vòng tròn tâm (Core point) - chỉ hiện ở zoom < 11.2
    if (!map.getLayer(LAYER_IDS.CIRCLE)) {
      map.addLayer({
        id: LAYER_IDS.CIRCLE,
        type: 'circle',
        source: LAYER_IDS.SOURCE,
        maxzoom: 11.2,
        layout: { visibility: visible ? 'visible' : 'none' },
        paint: {
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            7, 4,
            9, 6,
            11.2, 7,
          ],
          'circle-color': [
            'match', ['get', 'role'],
            'center', '#22d3ee', // Cyan 400
            '#34d399', // Emerald 400
          ],
          'circle-stroke-width': 2,
          'circle-stroke-color': '#ffffff',
          'circle-opacity': [
            'interpolate', ['linear'], ['zoom'],
            8.0, 1.0,
            10.5, 0.8,
            11.2, 0,
          ],
          'circle-stroke-opacity': [
            'interpolate', ['linear'], ['zoom'],
            8.0, 0.9,
            10.5, 0.7,
            11.2, 0,
          ],
        },
      });
    }

    // Lớp 3: Nhãn tên địa danh (Label) - nổi bật, dễ đọc, chỉ hiện ở zoom < 11.2
    if (!map.getLayer(LAYER_IDS.LABEL)) {
      map.addLayer({
        id: LAYER_IDS.LABEL,
        type: 'symbol',
        source: LAYER_IDS.SOURCE,
        maxzoom: 11.2,
        layout: {
          visibility: visible ? 'visible' : 'none',
          'text-field': ['concat', '📍 ', ['get', 'name']],
          'text-size': [
            'interpolate', ['linear'], ['zoom'],
            7, 11,
            9, 13,
            11.2, 14,
          ],
          'text-font': ['Noto Sans Regular', 'Arial Unicode MS Bold'],
          'text-offset': [0, 1.2],
          'text-anchor': 'top',
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: {
          'text-color': '#f8fafc',
          'text-halo-color': 'rgba(2, 6, 23, 0.92)',
          'text-halo-width': 2.5,
          'text-halo-blur': 0.8,
          'text-opacity': [
            'interpolate', ['linear'], ['zoom'],
            8.0, 1.0,
            10.5, 0.9,
            11.2, 0,
          ],
        },
      });
    }

    // Tương tác click: Click vào địa danh ở góc nhìn vĩ mô sẽ bay đến khu vực đó
    const handleClick = (e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
      if (!e.features?.length) return;
      const feat = e.features[0];
      const p = feat.properties as { name: string; zoom: number; pitch: number; id: string };
      const geom = feat.geometry as GeoJSON.Point;
      const coords = geom.coordinates as [number, number];

      if (onSelectLandmark) {
        onSelectLandmark(coords, p.zoom || 12.5, p.pitch || 58);
      } else {
        map.flyTo({
          center: coords,
          zoom: p.zoom || 12.5,
          pitch: p.pitch || 58,
          duration: 2000,
          essential: true,
        });
      }
    };

    const handleMouseEnter = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const handleMouseLeave = () => {
      map.getCanvas().style.cursor = '';
    };

    map.on('click', LAYER_IDS.LABEL, handleClick);
    map.on('click', LAYER_IDS.CIRCLE, handleClick);
    map.on('mouseenter', LAYER_IDS.LABEL, handleMouseEnter);
    map.on('mouseleave', LAYER_IDS.LABEL, handleMouseLeave);
    map.on('mouseenter', LAYER_IDS.CIRCLE, handleMouseEnter);
    map.on('mouseleave', LAYER_IDS.CIRCLE, handleMouseLeave);

    return () => {
      map.off('click', LAYER_IDS.LABEL, handleClick);
      map.off('click', LAYER_IDS.CIRCLE, handleClick);
      map.off('mouseenter', LAYER_IDS.LABEL, handleMouseEnter);
      map.off('mouseleave', LAYER_IDS.LABEL, handleMouseLeave);
      map.off('mouseenter', LAYER_IDS.CIRCLE, handleMouseEnter);
      map.off('mouseleave', LAYER_IDS.CIRCLE, handleMouseLeave);

      Object.values(LAYER_IDS).forEach((id) => {
        if (id !== LAYER_IDS.SOURCE && map.getLayer(id)) {
          map.removeLayer(id);
        }
      });
      if (map.getSource(LAYER_IDS.SOURCE)) {
        map.removeSource(LAYER_IDS.SOURCE);
      }
    };
  }, [map, isMapLoaded, visible, onSelectLandmark]);

  return null;
};

export default MajorLandmarksLayer;

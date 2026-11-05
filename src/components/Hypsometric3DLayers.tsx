/**
 * Hypsometric3DLayers.tsx
 * Lớp phủ Phân Tầng Cao Độ Núi 3D (Hypsometric Tinting) & Đường Đồng Mức 3D
 * Chuẩn thị giác theo Ảnh Mẫu 1: Xanh lam thềm biển -> Xanh lục đồng bằng -> Vàng đồi -> Cam sườn -> Đỏ đỉnh núi cao
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export interface Hypsometric3DLayersProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  opacity?: number;
}

const LAYER_IDS = {
  SOURCE: 'fvm-hypsometric-source',
  FILL: 'fvm-hypso-fill',
  CONTOUR_LINE: 'fvm-hypso-contour-line',
  CONTOUR_LABEL: 'fvm-hypso-contour-label',
};

export const Hypsometric3DLayers: React.FC<Hypsometric3DLayersProps> = ({
  map,
  isMapLoaded,
  visible,
  opacity = 0.58,
}) => {
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!map || !isMapLoaded || isInitializedRef.current) return;

    fetch('/data/hypsometric_elevation_bands.json')
      .then((res) => res.json())
      .then((data) => {
        if (map.getSource(LAYER_IDS.SOURCE)) return;

        map.addSource(LAYER_IDS.SOURCE, {
          type: 'geojson',
          data,
        });

        // 1. Layer tô màu phân tầng độ cao (Fill - Polygon)
        map.addLayer({
          id: LAYER_IDS.FILL,
          type: 'fill',
          source: LAYER_IDS.SOURCE,
          filter: ['==', '$type', 'Polygon'],
          layout: {
            visibility: visible ? 'visible' : 'none',
          },
          paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': opacity,
          },
        });

        // 2. Layer đường đồng mức 3D (Contour Lines - LineString)
        map.addLayer({
          id: LAYER_IDS.CONTOUR_LINE,
          type: 'line',
          source: LAYER_IDS.SOURCE,
          filter: ['==', '$type', 'LineString'],
          layout: {
            visibility: visible ? 'visible' : 'none',
            'line-join': 'round',
            'line-cap': 'round',
          },
          paint: {
            'line-color': '#ffffff',
            'line-width': 1.2,
            'line-opacity': 0.75,
            'line-dasharray': [3, 1.5],
          },
        });

        // 3. Nhãn số đo cao trình trên đường đồng mức (+500m, +1000m...)
        map.addLayer({
          id: LAYER_IDS.CONTOUR_LABEL,
          type: 'symbol',
          source: LAYER_IDS.SOURCE,
          filter: ['==', '$type', 'LineString'],
          minzoom: 10,
          layout: {
            visibility: visible ? 'visible' : 'none',
            'symbol-placement': 'line',
            'text-field': ['concat', '+', ['to-string', ['get', 'elevation']], 'm'],
            'text-size': 10,
            'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
            'text-offset': [0, 0.5],
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#0f172a',
            'text-halo-width': 2,
          },
        });

        isInitializedRef.current = true;
      })
      .catch((err) => console.warn('Không thể nạp dữ liệu màu núi 3D Hypsometric:', err));
  }, [map, isMapLoaded, visible, opacity]);

  // Cập nhật visibility khi prop thay đổi
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;

    const layers = [LAYER_IDS.FILL, LAYER_IDS.CONTOUR_LINE, LAYER_IDS.CONTOUR_LABEL];
    const val = visible ? 'visible' : 'none';

    layers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', val);
      }
    });

    if (visible && map.getLayer(LAYER_IDS.FILL)) {
      map.setPaintProperty(LAYER_IDS.FILL, 'fill-opacity', opacity);
    }
  }, [map, isMapLoaded, visible, opacity]);

  return null;
};


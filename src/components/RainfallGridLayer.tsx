/**
 * RainfallGridLayer.tsx
 * Lớp hiển thị Lưới Mưa Dự Báo Không Gian (QPF Grid) & Sinh Dòng Chảy SCS-CN
 * Khu vực: Khánh Hòa - Ninh Thuận (8.500+ km2)
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export interface RainfallGridLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  currentHour: number;
}

const RAIN_LAYER_IDS = {
  SOURCE: 'fvm-rainfall-grid-source',
  FILL: 'fvm-rainfall-grid-fill',
  LINE: 'fvm-rainfall-grid-line',
  LABEL: 'fvm-rainfall-grid-label',
};

export const RainfallGridLayer: React.FC<RainfallGridLayerProps> = React.memo(({
  map,
  isMapLoaded,
  visible,
  currentHour,
}) => {
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!map || !isMapLoaded || !visible || isInitializedRef.current) return;
    isInitializedRef.current = true;

    fetch('/data/rainfall_forecast_grid.json')
      .then((res) => res.json())
      .then((data) => {
        if (!data || !data.features) return;
        if (map.getSource(RAIN_LAYER_IDS.SOURCE)) return;

        map.addSource(RAIN_LAYER_IDS.SOURCE, {
          type: 'geojson',
          data: data,
        });

        const initialVisibility = visible ? 'visible' : 'none';

        // Fill nhiệt mưa
        map.addLayer({
          id: RAIN_LAYER_IDS.FILL,
          type: 'fill',
          source: RAIN_LAYER_IDS.SOURCE,
          layout: { visibility: initialVisibility },
          paint: {
            'fill-color': ['get', 'color'],
            'fill-opacity': 0.35,
          },
        });

        // Line ranh giới ô cờ
        map.addLayer({
          id: RAIN_LAYER_IDS.LINE,
          type: 'line',
          source: RAIN_LAYER_IDS.SOURCE,
          layout: { visibility: initialVisibility },
          paint: {
            'line-color': '#94a3b8',
            'line-width': 0.8,
            'line-opacity': 0.6,
          },
        });

        // Label hiển thị lượng mưa theo giờ
        map.addLayer({
          id: RAIN_LAYER_IDS.LABEL,
          type: 'symbol',
          source: RAIN_LAYER_IDS.SOURCE,
          minzoom: 9.5,
          layout: {
            visibility: initialVisibility,
            'text-field': [
              'concat',
              ['get', 'terrain_type'],
              '\nΔQ: +',
              ['to-string', ['get', 'surge_delta_q_m3s']],
              ' m³/s',
            ],
            'text-size': 10,
            'text-font': ['Noto Sans Regular'],
            'text-anchor': 'center',
          },
          paint: {
            'text-color': '#ffffff',
            'text-halo-color': '#0f172a',
            'text-halo-width': 1.5,
          },
        });
      })
      .catch((err) => {
        isInitializedRef.current = false;
        console.warn('Không thể nạp lưới mưa dự báo:', err);
      });
  }, [map, isMapLoaded, visible]);

  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;
    const layers = [RAIN_LAYER_IDS.FILL, RAIN_LAYER_IDS.LINE, RAIN_LAYER_IDS.LABEL];
    const visibilityVal = visible ? 'visible' : 'none';
    layers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibilityVal);
      }
    });
  }, [map, isMapLoaded, visible, currentHour]);

  return null;
});

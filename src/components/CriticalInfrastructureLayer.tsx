/**
 * CriticalInfrastructureLayer.tsx
 * Lớp hiển thị Hạ Tầng Trọng Yếu & Các Đoạn Tuyến Giao Thông Bị Chia Cắt
 * Bao gồm: Trường học, Bệnh viện/Trạm xá, Quốc lộ 1A/27, Điểm sơ tán an toàn
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';

export interface CriticalInfrastructureLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  currentHour: number;
  onSelectPOI?: (poi: any) => void;
}

const POI_LAYER_IDS = {
  SOURCE: 'fvm-critical-poi-source',
  CIRCLES: 'fvm-critical-poi-circles',
  LABELS: 'fvm-critical-poi-labels',
  SHELTER_SOURCE: 'fvm-shelters-verified-source',
  SHELTER_POINTS: 'fvm-shelters-verified-points',
  SHELTER_LINES: 'fvm-shelters-verified-lines',
  SHELTER_LABELS: 'fvm-shelters-verified-labels',
};

export const CriticalInfrastructureLayer: React.FC<CriticalInfrastructureLayerProps> = ({
  map,
  isMapLoaded,
  visible,
  currentHour,
  onSelectPOI,
}) => {
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!map || !isMapLoaded || isInitializedRef.current) return;

    // 1. Tải danh mục hạ tầng trọng yếu (trường học, viện, đường cắt)
    fetch('/data/critical_infrastructure_poi.json')
      .then((res) => res.json())
      .then((poiData) => {
        if (!poiData || !poiData.features) return;
        if (!map.getSource(POI_LAYER_IDS.SOURCE)) {
          map.addSource(POI_LAYER_IDS.SOURCE, {
            type: 'geojson',
            data: poiData,
          });

          const initialVis = visible ? 'visible' : 'none';

          map.addLayer({
            id: POI_LAYER_IDS.CIRCLES,
            type: 'circle',
            source: POI_LAYER_IDS.SOURCE,
            layout: { visibility: initialVis },
            paint: {
              'circle-radius': [
                'match',
                ['get', 'category'],
                'severed_road', 9,
                'hospital', 8,
                'school', 7,
                6,
              ],
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#ffffff',
            },
          });

          map.addLayer({
            id: POI_LAYER_IDS.LABELS,
            type: 'symbol',
            source: POI_LAYER_IDS.SOURCE,
            minzoom: 11,
            layout: {
              visibility: initialVis,
              'text-field': ['get', 'name'],
              'text-size': 11,
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
              'text-offset': [0, 1.2],
              'text-anchor': 'top',
            },
            paint: {
              'text-color': '#ffffff',
              'text-halo-color': '#0f172a',
              'text-halo-width': 2,
            },
          });

          map.on('click', POI_LAYER_IDS.CIRCLES, (e) => {
            if (e.features && e.features[0] && onSelectPOI) {
              onSelectPOI(e.features[0].properties);
            }
          });
        }
      })
      .catch((err) => console.warn('Lỗi nạp POI hạ tầng:', err));

    // 2. Tải danh mục điểm sơ tán kiên cố & tuyến thoát lũ
    fetch('/data/evacuation_shelters_verified.json')
      .then((res) => res.json())
      .then((shelterData) => {
        if (!shelterData || !shelterData.features) return;
        if (!map.getSource(POI_LAYER_IDS.SHELTER_SOURCE)) {
          map.addSource(POI_LAYER_IDS.SHELTER_SOURCE, {
            type: 'geojson',
            data: shelterData,
          });

          const initialVis = visible ? 'visible' : 'none';

          // Tuyến đường an toàn (LineString)
          map.addLayer({
            id: POI_LAYER_IDS.SHELTER_LINES,
            type: 'line',
            source: POI_LAYER_IDS.SHELTER_SOURCE,
            filter: ['==', '$type', 'LineString'],
            layout: { visibility: initialVis },
            paint: {
              'line-color': '#10b981',
              'line-width': 3.5,
              'line-dasharray': [2, 1],
            },
          });

          // Điểm trú ẩn (Point)
          map.addLayer({
            id: POI_LAYER_IDS.SHELTER_POINTS,
            type: 'circle',
            source: POI_LAYER_IDS.SHELTER_SOURCE,
            filter: ['==', '$type', 'Point'],
            layout: { visibility: initialVis },
            paint: {
              'circle-radius': 8,
              'circle-color': '#10b981',
              'circle-stroke-width': 2,
              'circle-stroke-color': '#ffffff',
            },
          });

          // Label điểm trú ẩn
          map.addLayer({
            id: POI_LAYER_IDS.SHELTER_LABELS,
            type: 'symbol',
            source: POI_LAYER_IDS.SHELTER_SOURCE,
            filter: ['==', '$type', 'Point'],
            minzoom: 10.5,
            layout: {
              visibility: initialVis,
              'text-field': ['concat', '🛡️ ', ['get', 'name']],
              'text-size': 11,
              'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
              'text-offset': [0, -1.4],
              'text-anchor': 'bottom',
            },
            paint: {
              'text-color': '#6ee7b7',
              'text-halo-color': '#064e3b',
              'text-halo-width': 2,
            },
          });
        }
      })
      .catch((err) => console.warn('Lỗi nạp điểm sơ tán kiên cố:', err));

    isInitializedRef.current = true;
  }, [map, isMapLoaded, onSelectPOI]);

  // Cập nhật Visibility
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;
    const allLayers = [
      POI_LAYER_IDS.CIRCLES,
      POI_LAYER_IDS.LABELS,
      POI_LAYER_IDS.SHELTER_LINES,
      POI_LAYER_IDS.SHELTER_POINTS,
      POI_LAYER_IDS.SHELTER_LABELS,
    ];
    const visibilityVal = visible ? 'visible' : 'none';
    allLayers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibilityVal);
      }
    });
  }, [map, isMapLoaded, visible, currentHour]);

  return null;
};

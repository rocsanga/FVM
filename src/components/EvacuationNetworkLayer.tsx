/**
 * EvacuationNetworkLayer.tsx
 * Quản lý Mạng Lưới Tuyến Đường Sơ Tán An Toàn & Điểm Trú Ẩn Khẩn Cấp trên MapLibre GL
 */

import React, { useEffect, useRef } from 'react';
import { Map as MapLibreMap } from 'maplibre-gl';
import { ENABLE_EVACUATION_ROUTE_FEATURE } from '../types/flood.types';
import { MapHoverDispatcher } from '../map/controllers/mapHoverDispatcher';

export interface EmergencyShelter {
  id: string;
  name: string;
  type: string;
  capacity_people: number;
  elevation_safe_m: number;
  contact_phone: string;
  address: string;
  district: string;
  province: string;
  supplies: string;
}

export interface EvacuationRoute {
  id: string;
  name: string;
  origin: string;
  destination: string;
  distance_km: number;
  status: string;
  priority: string;
  elevation_profile: string;
}

export interface EvacuationNetworkLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  onSelectShelter?: (shelter: EmergencyShelter, coords: [number, number]) => void;
  onSelectRoute?: (route: EvacuationRoute) => void;
}

const LAYER_IDS = {
  SOURCE: 'fvm-evac-network-source',
  ROUTES_GLOW: 'fvm-evac-routes-glow',
  ROUTES_LINE: 'fvm-evac-routes-line',
  ROUTES_LABEL: 'fvm-evac-routes-label',
  SHELTERS_GLOW: 'fvm-evac-shelters-glow',
  SHELTERS_CIRCLE: 'fvm-evac-shelters-circle',
  SHELTERS_LABEL: 'fvm-evac-shelters-label',
};

export const EvacuationNetworkLayer: React.FC<EvacuationNetworkLayerProps> = React.memo(({
  map,
  isMapLoaded,
  visible,
  onSelectShelter,
  onSelectRoute,
}) => {
  const isInitializedRef = useRef(false);

  useEffect(() => {
    if (!map || !isMapLoaded || !visible || isInitializedRef.current) return;
    isInitializedRef.current = true;

    fetch('/data/evacuation_points_unified.json')
      .then((res) => res.json())
      .then((data) => {
        if (map.getSource(LAYER_IDS.SOURCE)) return;

        map.addSource(LAYER_IDS.SOURCE, {
          type: 'geojson',
          data: data,
        });

        const initialVisibility = visible ? 'visible' : 'none';
        const initialRouteVisibility = visible && ENABLE_EVACUATION_ROUTE_FEATURE ? 'visible' : 'none';

        // 1. TUYẾN ĐƯỜNG SƠ TÁN (LineStrings) - Chỉ hiện khi zoom cận cảnh (zoom >= 11.0)
        // Hào quang phát sáng bảo vệ (Glow)
        map.addLayer({
          id: LAYER_IDS.ROUTES_GLOW,
          type: 'line',
          source: LAYER_IDS.SOURCE,
          minzoom: 11.0,
          filter: ['==', '$type', 'LineString'],
          layout: {
            visibility: initialRouteVisibility,
          },
          paint: {
            'line-color': '#10b981',
            'line-width': 7,
            'line-opacity': 0.45,
            'line-blur': 3,
          },
        });

        // Đường chỉ hướng nét đứt
        map.addLayer({
          id: LAYER_IDS.ROUTES_LINE,
          type: 'line',
          source: LAYER_IDS.SOURCE,
          minzoom: 11.0,
          filter: ['==', '$type', 'LineString'],
          layout: {
            visibility: initialRouteVisibility,
          },
          paint: {
            'line-color': '#34d399',
            'line-width': 3.5,
            'line-dasharray': [3, 1.5],
          },
        });

        // Nhãn tên tuyến
        map.addLayer({
          id: LAYER_IDS.ROUTES_LABEL,
          type: 'symbol',
          source: LAYER_IDS.SOURCE,
          minzoom: 11.5,
          filter: ['==', '$type', 'LineString'],
          layout: {
            visibility: initialRouteVisibility,
            'symbol-placement': 'line',
            'text-field': ['concat', '➔ ', ['get', 'name'], ' (', ['get', 'distance_km'], ' km)'],
            'text-size': 10,
            'text-font': ['Noto Sans Bold'],
            'text-offset': [0, 1],
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#a7f3d0',
            'text-halo-color': '#064e3b',
            'text-halo-width': 2,
          },
        });

        // 2. ĐIỂM TRÚ ẨN AN TOÀN (Points) - ĐẬM MÀU, TĨNH, KHÔNG CHỚP NHÁY
        // Vòng tròn điểm trú ẩn chính - 100% Opaque, Đứng yên, Không mờ
        map.addLayer({
          id: LAYER_IDS.SHELTERS_CIRCLE,
          type: 'circle',
          source: LAYER_IDS.SOURCE,
          minzoom: 10.0,
          filter: ['==', '$type', 'Point'],
          layout: {
            visibility: initialVisibility,
          },
          paint: {
            'circle-radius': [
              'interpolate', ['linear'], ['zoom'],
              10, 7.0,
              13, 9.0,
              15, 11.0
            ],
            'circle-color': '#059669', // ĐẬM MÀU XANH LỤC
            'circle-opacity': 1.0,     // 100% OPAQUE, ĐẬM MÀU, KHÔNG MỜ
            'circle-stroke-width': 2.5,
            'circle-stroke-color': '#ffffff',
            'circle-blur': 0,          // HOÀN TOÀN KHÔNG MỜ
          },
        });

        // Nhãn tên khu vực / điểm tiếp nhận sơ tán (Chỉ giữ tên, loại bỏ thông số sức chứa thừa)
        map.addLayer({
          id: LAYER_IDS.SHELTERS_LABEL,
          type: 'symbol',
          source: LAYER_IDS.SOURCE,
          minzoom: 11.5,
          filter: ['==', '$type', 'Point'],
          layout: {
            visibility: initialVisibility,
            'text-field': ['concat', '🛡️ ', ['get', 'name']],
            'text-size': 11,
            'text-font': ['Noto Sans Bold'],
            'text-offset': [0, 1.8],
            'text-anchor': 'top',
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#6ee7b7',
            'text-halo-color': '#022c22',
            'text-halo-width': 2,
          },
        });

        // 3. TƯƠNG TÁC SỰ KIỆN CLICK
        // Click Shelter Point
        map.on('click', LAYER_IDS.SHELTERS_CIRCLE, (e) => {
          if (!e.features || e.features.length === 0) return;
          const feat = e.features[0];
          const coords = (feat.geometry as any).coordinates as [number, number];
          if (onSelectShelter && feat.properties) {
            onSelectShelter(feat.properties as unknown as EmergencyShelter, coords);
          }
        });

        // Click Route Line
        if (ENABLE_EVACUATION_ROUTE_FEATURE) {
          map.on('click', LAYER_IDS.ROUTES_LINE, (e) => {
            if (!e.features || e.features.length === 0) return;
            const feat = e.features[0];
            if (onSelectRoute && feat.properties) {
              onSelectRoute(feat.properties as unknown as EvacuationRoute);
            }
          });
        }

        // Hover cursor (tập trung qua MapHoverDispatcher có throttle)
        const hoverLayers = ENABLE_EVACUATION_ROUTE_FEATURE
          ? [LAYER_IDS.SHELTERS_CIRCLE, LAYER_IDS.ROUTES_LINE]
          : [LAYER_IDS.SHELTERS_CIRCLE];
        MapHoverDispatcher.registerCursorLayers(map, 'evac-network', hoverLayers);
      })
      .catch((err) => {
        isInitializedRef.current = false;
        console.warn('Không thể nạp dữ liệu mạng lưới sơ tán:', err);
      });
  }, [map, isMapLoaded, visible, onSelectShelter, onSelectRoute]);

  // Cập nhật visibility
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;

    const routeLayers = [
      LAYER_IDS.ROUTES_GLOW,
      LAYER_IDS.ROUTES_LINE,
      LAYER_IDS.ROUTES_LABEL,
    ];
    const shelterLayers = [
      LAYER_IDS.SHELTERS_GLOW,
      LAYER_IDS.SHELTERS_CIRCLE,
      LAYER_IDS.SHELTERS_LABEL,
    ];

    const routeVal = visible && ENABLE_EVACUATION_ROUTE_FEATURE ? 'visible' : 'none';
    routeLayers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', routeVal);
      }
    });

    const shelterVal = visible ? 'visible' : 'none';
    shelterLayers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', shelterVal);
      }
    });
  }, [map, isMapLoaded, visible]);

  return null;
});


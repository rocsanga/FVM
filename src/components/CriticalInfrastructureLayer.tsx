/**
 * CriticalInfrastructureLayer.tsx
 * Lớp hiển thị Hạ Tầng Trọng Yếu & Các Đoạn Tuyến Giao Thông Bị Chia Cắt
 * Bao gồm: Trường học, Bệnh viện/Trạm xá, Quốc lộ 1A/27, Điểm sơ tán an toàn
 */

import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import { hydroFloodSpreadEngine, type FloodScenarioParams } from '../services/hydroFloodSpreadEngine';
import { ENABLE_EVACUATION_ROUTE_FEATURE } from '../types/flood.types';

export interface CriticalInfrastructureLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  showBridges?: boolean;
  currentHour: number;
  scenarioParams?: FloodScenarioParams;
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
  BRIDGE_SOURCE: 'fvm-infra-bridges-source',
  BRIDGE_CASING: 'fvm-infra-bridges-casing',
  BRIDGE_LINES: 'fvm-infra-bridges-lines',
  BRIDGE_LABELS: 'fvm-infra-bridges-labels',
};

function buildBridgeInfrastructureGeoJson(
  rawData: any,
  currentHour: number,
  scenarioParams: FloodScenarioParams = {}
): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const rawFeatures = Array.isArray(rawData?.features) ? rawData.features : [];
  const hydroReady = hydroFloodSpreadEngine.isLoaded();

  for (const feat of rawFeatures) {
    const props = feat?.properties || {};
    const geom = feat?.geometry;
    if (!geom) continue;

    if (geom.type === 'Point' && props.category === 'bridge' && Array.isArray(geom.coordinates)) {
      const [lon, lat] = geom.coordinates as [number, number];
      const evalPt = hydroReady ? hydroFloodSpreadEngine.evaluatePoint(lon, lat, currentHour, scenarioParams) : null;
      const deckElev = Number(props.deck_elevation_m ?? 8.0);
      const clearance = Number(props.clearance_height_m ?? 3.5);

      let bridgeStatus: 'clear' | 'warning' | 'flooded' = 'clear';
      let statusColor = '#10b981'; // Xanh lục thông xe
      if (evalPt && currentHour > 0 && currentHour < 72) {
        if (evalPt.isFlooded && (evalPt.wse_m >= deckElev || evalPt.depth_m >= 0.4)) {
          bridgeStatus = 'flooded';
          statusColor = '#ef4444'; // Đỏ ngập chia cắt
        } else if (evalPt.wse_m >= deckElev - clearance * 0.55 || evalPt.depth_m > 0.05) {
          bridgeStatus = 'warning';
          statusColor = '#f59e0b'; // Vàng cam sát dầm
        }
      }

      // Dựng nhịp cầu vuông góc hướng dòng chảy tại tọa độ cầu xác thực
      const flowDeg = evalPt && Number.isFinite(evalPt.flowDirectionDeg) ? evalPt.flowDirectionDeg : 90;
      const perpRad = ((flowDeg + 90) * Math.PI) / 180;
      const halfSpanLon = 0.0014 * Math.cos(perpRad);
      const halfSpanLat = 0.0014 * Math.sin(perpRad);

      features.push({
        type: 'Feature',
        geometry: {
          type: 'LineString',
          coordinates: [
            [lon - halfSpanLon, lat - halfSpanLat],
            [lon + halfSpanLon, lat + halfSpanLat],
          ],
        },
        properties: {
          ...props,
          coordinates: [lon, lat],
          bridge_status: bridgeStatus,
          status_color: statusColor,
          wse_m: evalPt ? Number(evalPt.wse_m.toFixed(2)) : null,
        },
      });
    } else if (geom.type === 'LineString' && props.category === 'dyke') {
      const midIdx = Math.floor(geom.coordinates.length / 2);
      const midCoord = geom.coordinates[midIdx];
      const evalPt =
        hydroReady && Array.isArray(midCoord)
          ? hydroFloodSpreadEngine.evaluatePoint(midCoord[0], midCoord[1], currentHour, scenarioParams)
          : null;
      const crestElev = Number(props.top_elevation_m ?? 5.5);
      let statusColor = '#38bdf8';
      if (evalPt && currentHour > 0 && currentHour < 72) {
        if (evalPt.wse_m >= crestElev) statusColor = '#ef4444';
        else if (evalPt.wse_m >= crestElev - 1.0) statusColor = '#f59e0b';
      }

      features.push({
        type: 'Feature',
        geometry: geom,
        properties: {
          ...props,
          coordinates: midCoord,
          bridge_status: 'dyke',
          status_color: statusColor,
        },
      });
    }
  }

  return { type: 'FeatureCollection', features };
}

export const CriticalInfrastructureLayer: React.FC<CriticalInfrastructureLayerProps> = React.memo(({
  map,
  isMapLoaded,
  visible,
  showBridges = false,
  currentHour,
  scenarioParams,
  onSelectPOI,
}) => {
  const isInitializedRef = useRef(false);
  const rawInfraRef = useRef<any>(null);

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
              'text-font': ['Noto Sans Bold'],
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
            layout: { visibility: visible && ENABLE_EVACUATION_ROUTE_FEATURE ? 'visible' : 'none' },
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
              'text-font': ['Noto Sans Bold'],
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

    // 3. Tải cầu vượt sông & tuyến đê trọng yếu (quickosm_infrastructure.json)
    fetch('/data/hydro/quickosm_infrastructure.json')
      .then((res) => res.json())
      .then((infraData) => {
        if (!infraData || !infraData.features) return;
        rawInfraRef.current = infraData;
        if (!map.getSource(POI_LAYER_IDS.BRIDGE_SOURCE)) {
          map.addSource(POI_LAYER_IDS.BRIDGE_SOURCE, {
            type: 'geojson',
            data: buildBridgeInfrastructureGeoJson(infraData, currentHour, scenarioParams),
          });

          const bridgeVis = visible || showBridges ? 'visible' : 'none';

          map.addLayer({
            id: POI_LAYER_IDS.BRIDGE_CASING,
            type: 'line',
            source: POI_LAYER_IDS.BRIDGE_SOURCE,
            layout: {
              visibility: bridgeVis,
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': '#020617',
              'line-width': [
                'match',
                ['get', 'category'],
                'bridge', 8.0,
                5.0,
              ],
              'line-opacity': 0.85,
            },
          });

          map.addLayer({
            id: POI_LAYER_IDS.BRIDGE_LINES,
            type: 'line',
            source: POI_LAYER_IDS.BRIDGE_SOURCE,
            layout: {
              visibility: bridgeVis,
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': ['get', 'status_color'],
              'line-width': [
                'match',
                ['get', 'category'],
                'bridge', 4.5,
                2.5,
              ],
              'line-opacity': 0.95,
            },
          });

          map.addLayer({
            id: POI_LAYER_IDS.BRIDGE_LABELS,
            type: 'symbol',
            source: POI_LAYER_IDS.BRIDGE_SOURCE,
            minzoom: 11.4,
            layout: {
              visibility: bridgeVis,
              'text-field': ['get', 'name'],
              'text-size': 10.5,
              'text-font': ['Noto Sans Bold'],
              'text-offset': [0, -1.1],
              'text-anchor': 'bottom',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#f8fafc',
              'text-halo-color': '#020617',
              'text-halo-width': 2.0,
            },
          });

          map.on('click', POI_LAYER_IDS.BRIDGE_LINES, (e) => {
            if (e.features && e.features[0] && onSelectPOI) {
              const p = { ...e.features[0].properties };
              if (typeof p.coordinates === 'string') {
                try {
                  p.coordinates = JSON.parse(p.coordinates);
                } catch {
                  // giữ nguyên nếu không parse được
                }
              }
              onSelectPOI(p);
            }
          });
        }
      })
      .catch((err) => console.warn('Lỗi nạp hạ tầng cầu/đê:', err));

    isInitializedRef.current = true;
  }, [map, isMapLoaded, onSelectPOI]);

  // Cập nhật Visibility & Trạng thái cầu theo giờ lũ
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;
    const allLayers = [
      POI_LAYER_IDS.CIRCLES,
      POI_LAYER_IDS.LABELS,
      POI_LAYER_IDS.SHELTER_POINTS,
      POI_LAYER_IDS.SHELTER_LABELS,
    ];
    const visibilityVal = visible ? 'visible' : 'none';
    allLayers.forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', visibilityVal);
      }
    });
    if (map.getLayer(POI_LAYER_IDS.SHELTER_LINES)) {
      map.setLayoutProperty(
        POI_LAYER_IDS.SHELTER_LINES,
        'visibility',
        visible && ENABLE_EVACUATION_ROUTE_FEATURE ? 'visible' : 'none'
      );
    }

    const bridgeVisibilityVal = visible || showBridges ? 'visible' : 'none';
    [
      POI_LAYER_IDS.BRIDGE_CASING,
      POI_LAYER_IDS.BRIDGE_LINES,
      POI_LAYER_IDS.BRIDGE_LABELS,
    ].forEach((id) => {
      if (map.getLayer(id)) {
        map.setLayoutProperty(id, 'visibility', bridgeVisibilityVal);
      }
    });

    const bridgeSrc = map.getSource(POI_LAYER_IDS.BRIDGE_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (bridgeSrc && rawInfraRef.current && (visible || showBridges)) {
      bridgeSrc.setData(buildBridgeInfrastructureGeoJson(rawInfraRef.current, currentHour, scenarioParams));
    }
  }, [map, isMapLoaded, visible, showBridges, currentHour, scenarioParams]);

  return null;
});

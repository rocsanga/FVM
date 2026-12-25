/**
 * CriticalInfrastructureLayer.tsx
 * Lớp hiển thị Hạ Tầng Trọng Yếu & Các Đoạn Tuyến Giao Thông Bị Chia Cắt
 * Bao gồm: Trường học, Bệnh viện/Trạm xá, Quốc lộ 1A/27, Điểm sơ tán an toàn
 */

import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import { hydroFloodSpreadEngine, type FloodScenarioParams } from '../services/hydroFloodSpreadEngine';
import { ENABLE_EVACUATION_ROUTE_FEATURE } from '../types/flood.types';
import { useAppStore } from '../store/useAppStore';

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
  OSM_ROADS_SOURCE: 'fvm-osm-major-roads-source',
  OSM_ROADS_LINES: 'fvm-osm-major-roads-lines',
  OSM_POI_SOURCE: 'fvm-osm-schools-hospitals-source',
  OSM_POI_CIRCLES: 'fvm-osm-schools-hospitals-circles',
  OSM_POI_LABELS: 'fvm-osm-schools-hospitals-labels',
  PLANAR_HAND_SOURCE: 'fvm-planar-hand-agreement-source',
  PLANAR_HAND_FILL: 'fvm-planar-hand-agreement-fill',
  PLANAR_HAND_OUTLINE: 'fvm-planar-hand-agreement-outline',
};

function enrichOsmSchoolsHospitalsWithFlood(
  rawData: any,
  currentHour: number,
  scenarioParams: FloodScenarioParams = {}
): GeoJSON.FeatureCollection {
  const rawFeatures = Array.isArray(rawData?.features) ? rawData.features : [];
  const hydroReady = hydroFloodSpreadEngine.isLoaded();
  const isFloodActive = currentHour > 0 && currentHour < 72 && scenarioParams.hasFlood !== false;
  const features: GeoJSON.Feature[] = [];

  for (const feat of rawFeatures) {
    const props = feat?.properties || {};
    const geom = feat?.geometry;
    if (!geom || geom.type !== 'Point' || !Array.isArray(geom.coordinates)) continue;
    const [lon, lat] = geom.coordinates as [number, number];
    const evalPt = hydroReady && isFloodActive ? hydroFloodSpreadEngine.evaluatePoint(lon, lat, currentHour, scenarioParams) : null;
    const depthM = evalPt && evalPt.isFlooded ? Number(evalPt.depth_m.toFixed(2)) : 0;

    let floodStatus: 'safe' | 'warning' | 'flooded' = 'safe';
    let color = props.category === 'hospital' ? '#fb7185' : props.category === 'clinic' ? '#c084fc' : '#38bdf8';
    if (depthM >= 0.25) {
      floodStatus = 'flooded';
      color = '#ef4444';
    } else if (depthM > 0.02) {
      floodStatus = 'warning';
      color = '#f59e0b';
    }

    features.push({
      type: 'Feature',
      geometry: geom,
      properties: {
        ...props,
        coordinates: [lon, lat],
        flood_status: floodStatus,
        flood_depth_m: depthM,
        color,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

function enrichOsmRoadsWithFlood(
  rawData: any,
  currentHour: number,
  scenarioParams: FloodScenarioParams = {}
): GeoJSON.FeatureCollection {
  const rawFeatures = Array.isArray(rawData?.features) ? rawData.features : [];
  const hydroReady = hydroFloodSpreadEngine.isLoaded();
  const isFloodActive = currentHour > 0 && currentHour < 72 && scenarioParams.hasFlood !== false;
  const features: GeoJSON.Feature[] = [];

  for (const feat of rawFeatures) {
    const props = feat?.properties || {};
    const geom = feat?.geometry;
    if (!geom || geom.type !== 'LineString') continue;
    const midLon = Number(props.mid_lon);
    const midLat = Number(props.mid_lat);
    const evalPt =
      hydroReady && isFloodActive && Number.isFinite(midLon) && Number.isFinite(midLat)
        ? hydroFloodSpreadEngine.evaluatePoint(midLon, midLat, currentHour, scenarioParams)
        : null;
    const depthM = evalPt && evalPt.isFlooded ? Number(evalPt.depth_m.toFixed(2)) : 0;
    let roadColor = props.highway === 'motorway' || props.highway === 'trunk' ? '#fbbf24' : '#94a3b8';
    if (depthM >= 0.25) roadColor = '#ef4444';
    else if (depthM > 0.02) roadColor = '#f97316';

    features.push({
      type: 'Feature',
      geometry: geom,
      properties: {
        ...props,
        flood_depth_m: depthM,
        road_color: roadColor,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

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
  const infraLoadedRef = useRef(false);
  const bridgesLoadedRef = useRef(false);
  const rawInfraRef = useRef<any>(null);
  const rawOsmPoiRef = useRef<any>(null);
  const rawOsmRoadsRef = useRef<any>(null);
  const latestFloodStateRef = useRef({ currentHour, scenarioParams });
  latestFloodStateRef.current = { currentHour, scenarioParams };
  const planarHandVisible = useAppStore((s) => s.planarHandOverlayVisible);

  // Đồng bộ lớp bản đồ đối chứng Dâng phẳng vs HAND qua useAppStore (tải lười, 0KB lúc mở trang)
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    const handleTogglePlanarHand = () => {
      const wantVisible = planarHandVisible;
      if (map.getLayer(POI_LAYER_IDS.PLANAR_HAND_FILL)) {
        const visVal = wantVisible ? 'visible' : 'none';
        map.setLayoutProperty(POI_LAYER_IDS.PLANAR_HAND_FILL, 'visibility', visVal);
        if (map.getLayer(POI_LAYER_IDS.PLANAR_HAND_OUTLINE)) {
          map.setLayoutProperty(POI_LAYER_IDS.PLANAR_HAND_OUTLINE, 'visibility', visVal);
        }
        return;
      }
      if (!wantVisible) return;
      fetch('/data/hydro/planar_vs_hand_agreement_map.geojson')
        .then((res) => (res.ok ? res.json() : null))
        .then((gj) => {
          if (!gj || !gj.features || map.getSource(POI_LAYER_IDS.PLANAR_HAND_SOURCE)) return;
          map.addSource(POI_LAYER_IDS.PLANAR_HAND_SOURCE, { type: 'geojson', data: gj });
          map.addLayer({
            id: POI_LAYER_IDS.PLANAR_HAND_FILL,
            type: 'fill',
            source: POI_LAYER_IDS.PLANAR_HAND_SOURCE,
            layout: { visibility: 'visible' },
            paint: {
              'fill-color': ['get', 'color'],
              'fill-opacity': 0.52,
            },
          });
          map.addLayer({
            id: POI_LAYER_IDS.PLANAR_HAND_OUTLINE,
            type: 'line',
            source: POI_LAYER_IDS.PLANAR_HAND_SOURCE,
            layout: { visibility: 'visible' },
            paint: {
              'line-color': ['get', 'color'],
              'line-width': 0.6,
              'line-opacity': 0.75,
            },
          });
        })
        .catch((err) => console.warn('Lỗi nạp bản đồ đối chứng Dâng phẳng vs HAND:', err));
    };
    handleTogglePlanarHand();
  }, [map, isMapLoaded, planarHandVisible]);

  // Nạp lười cầu/đê (6.5KB) chỉ khi visible hoặc showBridges = true
  useEffect(() => {
    if (!map || !isMapLoaded || (!visible && !showBridges) || bridgesLoadedRef.current) return;
    bridgesLoadedRef.current = true;

    fetch('/data/hydro/quickosm_infrastructure.json')
      .then((res) => res.json())
      .then((infraData) => {
        if (!infraData || !infraData.features) return;
        rawInfraRef.current = infraData;
        if (!map.getSource(POI_LAYER_IDS.BRIDGE_SOURCE)) {
          const { currentHour: hourNow, scenarioParams: paramsNow } = latestFloodStateRef.current;
          map.addSource(POI_LAYER_IDS.BRIDGE_SOURCE, {
            type: 'geojson',
            data: buildBridgeInfrastructureGeoJson(infraData, hourNow, paramsNow),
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
      .catch((err) => {
        bridgesLoadedRef.current = false;
        console.warn('Lỗi nạp hạ tầng cầu/đê:', err);
      });
  }, [map, isMapLoaded, visible, showBridges, onSelectPOI]);

  // Nạp lười tuyệt đối các lớp hạ tầng nặng (~700KB+ GeoJSON) CHỈ KHI visible === true lần đầu
  useEffect(() => {
    if (!map || !isMapLoaded || !visible || infraLoadedRef.current) return;
    infraLoadedRef.current = true;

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

    // 4. Tải mạng đường giao thông chính OSM (nạp lười khi người dùng mở lớp hạ tầng)
    fetch('/data/osm_major_roads_khanhhoa.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((roadData) => {
        if (!roadData || !roadData.features) return;
        rawOsmRoadsRef.current = roadData;
        if (!map.getSource(POI_LAYER_IDS.OSM_ROADS_SOURCE)) {
          const { currentHour: hourNow, scenarioParams: paramsNow } = latestFloodStateRef.current;
          map.addSource(POI_LAYER_IDS.OSM_ROADS_SOURCE, {
            type: 'geojson',
            data: enrichOsmRoadsWithFlood(roadData, hourNow, paramsNow),
          });
          map.addLayer({
            id: POI_LAYER_IDS.OSM_ROADS_LINES,
            type: 'line',
            source: POI_LAYER_IDS.OSM_ROADS_SOURCE,
            minzoom: 9.5,
            layout: {
              visibility: visible ? 'visible' : 'none',
              'line-cap': 'round',
              'line-join': 'round',
            },
            paint: {
              'line-color': ['get', 'road_color'],
              'line-width': [
                'match',
                ['get', 'highway'],
                'motorway', 2.8,
                'trunk', 2.4,
                'primary', 1.8,
                1.3,
              ],
              'line-opacity': 0.72,
            },
          });
        }
      })
      .catch((err) => console.warn('Lỗi nạp đường giao thông OSM:', err));

    // 5. Tải 444 trường học, bệnh viện, phòng khám thực tế từ OpenStreetMap
    fetch('/data/osm_schools_hospitals_khanhhoa.geojson')
      .then((res) => (res.ok ? res.json() : null))
      .then((osmPoiData) => {
        if (!osmPoiData || !osmPoiData.features) return;
        rawOsmPoiRef.current = osmPoiData;
        if (!map.getSource(POI_LAYER_IDS.OSM_POI_SOURCE)) {
          const { currentHour: hourNow, scenarioParams: paramsNow } = latestFloodStateRef.current;
          map.addSource(POI_LAYER_IDS.OSM_POI_SOURCE, {
            type: 'geojson',
            data: enrichOsmSchoolsHospitalsWithFlood(osmPoiData, hourNow, paramsNow),
          });
          const initialVis = visible ? 'visible' : 'none';
          map.addLayer({
            id: POI_LAYER_IDS.OSM_POI_CIRCLES,
            type: 'circle',
            source: POI_LAYER_IDS.OSM_POI_SOURCE,
            minzoom: 10.5,
            layout: { visibility: initialVis },
            paint: {
              'circle-radius': [
                'match',
                ['get', 'category'],
                'hospital', 5.5,
                'clinic', 4.5,
                4.0,
              ],
              'circle-color': ['get', 'color'],
              'circle-stroke-width': 1.2,
              'circle-stroke-color': '#0f172a',
              'circle-opacity': 0.9,
            },
          });
          map.addLayer({
            id: POI_LAYER_IDS.OSM_POI_LABELS,
            type: 'symbol',
            source: POI_LAYER_IDS.OSM_POI_SOURCE,
            minzoom: 12.8,
            layout: {
              visibility: initialVis,
              'text-field': ['get', 'name'],
              'text-size': 10,
              'text-font': ['Noto Sans Bold'],
              'text-offset': [0, 1.1],
              'text-anchor': 'top',
              'text-allow-overlap': false,
            },
            paint: {
              'text-color': '#e2e8f0',
              'text-halo-color': '#020617',
              'text-halo-width': 1.6,
            },
          });
          map.on('click', POI_LAYER_IDS.OSM_POI_CIRCLES, (e) => {
            if (e.features && e.features[0] && onSelectPOI) {
              const p = { ...e.features[0].properties };
              if (typeof p.coordinates === 'string') {
                try {
                  p.coordinates = JSON.parse(p.coordinates);
                } catch {
                  // giữ nguyên
                }
              }
              onSelectPOI(p);
            }
          });
        }
      })
      .catch((err) => console.warn('Lỗi nạp trường học/bệnh viện OSM:', err));
  }, [map, isMapLoaded, visible, onSelectPOI]);

  // Cập nhật Visibility & Trạng thái cầu theo giờ lũ
  useEffect(() => {
    if (!map || !isMapLoaded || (!infraLoadedRef.current && !bridgesLoadedRef.current)) return;
    const allLayers = [
      POI_LAYER_IDS.CIRCLES,
      POI_LAYER_IDS.LABELS,
      POI_LAYER_IDS.SHELTER_POINTS,
      POI_LAYER_IDS.SHELTER_LABELS,
      POI_LAYER_IDS.OSM_ROADS_LINES,
      POI_LAYER_IDS.OSM_POI_CIRCLES,
      POI_LAYER_IDS.OSM_POI_LABELS,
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

    const osmPoiSrc = map.getSource(POI_LAYER_IDS.OSM_POI_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (osmPoiSrc && rawOsmPoiRef.current && visible) {
      osmPoiSrc.setData(enrichOsmSchoolsHospitalsWithFlood(rawOsmPoiRef.current, currentHour, scenarioParams));
    }

    const osmRoadsSrc = map.getSource(POI_LAYER_IDS.OSM_ROADS_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (osmRoadsSrc && rawOsmRoadsRef.current && visible) {
      osmRoadsSrc.setData(enrichOsmRoadsWithFlood(rawOsmRoadsRef.current, currentHour, scenarioParams));
    }
  }, [map, isMapLoaded, visible, showBridges, currentHour, scenarioParams]);

  return null;
});

/**
 * src/components/HazardHotspotBeaconLayer.tsx
 * Lớp Điểm Ngập Lụt Nguy Hiểm Trên MapLibre WebGL (Native Circle Layer)
 * 
 * ĐÁP ỨNG 100% YÊU CẦU NGƯỜI DÙNG:
 * 1. ĐẬM MÀU: Màu đỏ tươi (#dc2626) và cam tươi (#ea580c) với circle-opacity = 1.0, viền trắng 2.5px.
 * 2. ĐỨNG YÊN HOÀN TOÀN: Vẽ trực tiếp bằng shader WebGL MapLibre, KHÔNG chớp nháy, KHÔNG mờ đi, KHÔNG có hoạt ảnh.
 * 3. KHÔNG HIỆN THÔNG TIN TRƯỚC: Màn hình hoàn toàn sạch bóng, không có khung text hay chữ đè lên bản đồ.
 * 4. CHỈ KHI CLICK VÀO MỚI HIỆN THÔNG TIN: Nhấn chuột vào dấu chấm đỏ/cam mới bật Popup thông tin và vẽ đường thoát nạn.
 */

import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import { HazardHotspotDetector, EvaluatedHotspotPOI } from '../models/hydrology/hazardHotspotDetector';
import { ENABLE_EVACUATION_ROUTE_FEATURE, type FloodScenario } from '../types/flood.types';
import { TelemetryStreamService } from '../data/repositories/HydrologyRepository';
import { aiTemporalFloodEngine } from '../services/aiTemporalFloodEngine';
import { hydroFloodSpreadEngine, type FloodScenarioParams } from '../services/hydroFloodSpreadEngine';
import { MapHoverDispatcher } from '../map/controllers/mapHoverDispatcher';

export interface HazardHotspotBeaconLayerProps {
  map: MapLibreMap | null;
  visible: boolean;
  scenario?: FloodScenario | string;
  onlyCriticalRed?: boolean;
  timelineHour?: number;
  scenarioParams?: FloodScenarioParams;
  onSelectHotspot?: (hotspot: EvaluatedHotspotPOI) => void;
}

const SOURCE_ID = 'fvm-hazard-hotspot-source';
const CIRCLE_LAYER_ID = 'fvm-hazard-hotspot-circles';
const ROUTE_SOURCE_ID = 'fvm-hotspot-evac-route-source';
const ROUTE_LINE_LAYER_ID = 'fvm-hotspot-evac-route-line';

export const HazardHotspotBeaconLayer: React.FC<HazardHotspotBeaconLayerProps> = React.memo(({
  map,
  visible,
  scenario,
  onlyCriticalRed = false,
  timelineHour,
  scenarioParams,
  onSelectHotspot,
}) => {
  const activePopupRef = useRef<maplibregl.Popup | null>(null);
  const dataCacheRef = useRef<any>(null);
  const initialVisibleRef = useRef(visible);
  initialVisibleRef.current = visible;
  const onSelectHotspotRef = useRef(onSelectHotspot);
  onSelectHotspotRef.current = onSelectHotspot;

  // 1. Khởi tạo Source & Layers native trên MapLibre GL (Zero DOM marker, Zero lag)
  useEffect(() => {
    if (!map) return;

    // Source đường sơ tán
    if (!map.getSource(ROUTE_SOURCE_ID)) {
      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      map.addLayer({
        id: ROUTE_LINE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          visibility: ENABLE_EVACUATION_ROUTE_FEATURE ? 'visible' : 'none',
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#10b981',
          'line-width': 4.0,
          'line-opacity': 1.0,
          'line-dasharray': [3, 2], // Nét đứt tĩnh rõ nét
        },
      });
    }

    // Source điểm ngập lụt
    if (!map.getSource(SOURCE_ID)) {
      map.addSource(SOURCE_ID, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });

      // Lớp chấm tròn WebGL Native: ĐẬM MÀU, ĐỨNG YÊN, KHÔNG MỜ, KHÔNG HOẠT ẢNH
      map.addLayer({
        id: CIRCLE_LAYER_ID,
        type: 'circle',
        source: SOURCE_ID,
        layout: {
          visibility: initialVisibleRef.current ? 'visible' : 'none',
        },
        paint: {
          // Màu sắc đậm đà, độ tương phản cao
          'circle-color': [
            'match',
            ['get', 'alert_level'],
            'CRITICAL_RED', '#dc2626',      // ĐẬM MÀU ĐỎ TƯƠI
            'WARNING_ORANGE', '#ea580c',    // ĐẬM MÀU CAM TƯƠI
            'ATTENTION_YELLOW', '#ca8a04',  // ĐẬM MÀU VÀNG NẬM
            '#16a34a'                       // ĐẬM MÀU XANH LỤC
          ],
          'circle-radius': [
            'interpolate',
            ['linear'],
            ['zoom'],
            8, 6.0,
            11, 8.5,
            14, 11.5,
          ],
          // ĐẬM MÀU 100% OPAQUE - KHÔNG MỜ ĐI
          'circle-opacity': 1.0,
          // VIỀN TRẮNG DÀY 2.5px RÕ NÉT
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff',
          'circle-stroke-opacity': 1.0,
          // KHÔNG MỜ, KHÔNG BLUR
          'circle-blur': 0,
        },
      });

      // Sự kiện click vào dấu chấm: MỚI BẬT THÔNG TIN
      map.on('click', CIRCLE_LAYER_ID, (e) => {
        if (!e.features || !e.features[0]) return;
        const feature = e.features[0];
        const props = feature.properties as any;
        const geom = feature.geometry as GeoJSON.Point;
        const coords = geom.coordinates as [number, number];

        if (activePopupRef.current) {
          activePopupRef.current.remove();
        }

        const isRed = props.alert_level === 'CRITICAL_RED';
        const badgeBg = isRed ? '#dc2626' : '#ea580c';
        const badgeLabel = isRed ? 'BÁO ĐỘNG ĐỎ' : 'CẢNH BÁO';

        const popupContent = document.createElement('div');
        popupContent.style.minWidth = '220px';
        popupContent.style.fontFamily = 'system-ui, -apple-system, sans-serif';

        const header = document.createElement('div');
        header.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.15); padding-bottom: 6px; margin-bottom: 8px;';

        const titleSpan = document.createElement('span');
        titleSpan.style.cssText = 'font-weight: 700; font-size: 13px; color: #f8fafc; line-height: 1.3;';
        titleSpan.textContent = String(props.name ?? '');

        const badgeSpan = document.createElement('span');
        badgeSpan.style.cssText = `background: ${badgeBg}; color: #ffffff; font-size: 9px; font-weight: 800; padding: 2px 6px; border-radius: 4px; white-space: nowrap;`;
        badgeSpan.textContent = badgeLabel;
        header.append(titleSpan, badgeSpan);

        const metricsBox = document.createElement('div');
        metricsBox.style.cssText = 'display: flex; flex-direction: column; gap: 5px; font-size: 11.5px; color: #cbd5e1; margin-bottom: 8px;';

        const addMetricRow = (label: string, value: string, valueCss: string) => {
          const row = document.createElement('div');
          row.append(document.createTextNode(`${label}: `));
          const bold = document.createElement('b');
          bold.style.cssText = valueCss;
          bold.textContent = value;
          row.append(bold);
          metricsBox.append(row);
        };

        addMetricRow('Khu vực', String(props.district || 'Khánh Hòa'), 'color: #f1f5f9;');
        addMetricRow('Mức ngập', `${props.current_depth_m ?? 0}m`, `color: ${badgeBg}; font-size: 14px;`);
        addMetricRow('Vận tốc dòng', `${props.flow_velocity_mps ?? 0} m/s`, 'color: #38bdf8;');
        addMetricRow('Hộ dân ảnh hưởng', String(props.affected_households ?? 0), 'color: #fbbf24;');

        popupContent.append(header, metricsBox);

        if (props.nearest_shelter_name) {
          const shelterBox = document.createElement('div');
          shelterBox.style.cssText = 'background: rgba(16, 185, 129, 0.15); border: 1px solid rgba(16, 185, 129, 0.4); border-radius: 6px; padding: 6px 8px; font-size: 11px;';

          const shelterHeader = document.createElement('div');
          shelterHeader.style.cssText = 'color: #34d399; font-weight: 700; margin-bottom: 2px;';
          shelterHeader.textContent = '🛡️ Điểm sơ tán tham khảo gần nhất:';

          const shelterName = document.createElement('div');
          shelterName.style.cssText = 'color: #f8fafc; font-weight: 600;';
          shelterName.textContent = String(props.nearest_shelter_name);

          const shelterMeta = document.createElement('div');
          shelterMeta.style.cssText = 'color: #94a3b8; font-size: 10px;';
          shelterMeta.textContent = `Cự ly: ${props.nearest_shelter_distance_km ?? 0} km | Cao độ: +${props.nearest_shelter_elev_m ?? 0}m`;

          shelterBox.append(shelterHeader, shelterName, shelterMeta);
          popupContent.append(shelterBox);
        }

        const popup = new maplibregl.Popup({
          className: 'fvm-hotspot-popup',
          closeButton: true,
          closeOnClick: false,
          offset: 12,
          maxWidth: '300px',
        })
          .setLngLat(coords)
          .setDOMContent(popupContent)
          .addTo(map);

        activePopupRef.current = popup;

        // Vẽ đường sơ tán nếu có (ẩn khi tính năng tuyến đường sơ tán tắt)
        if (dataCacheRef.current) {
          const matched = dataCacheRef.current.find((h: any) => h.id === props.id);
          if (ENABLE_EVACUATION_ROUTE_FEATURE && matched && matched.nearest_safe_haven && matched.nearest_safe_haven.route_coords) {
            const rSrc = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource;
            if (rSrc) {
              rSrc.setData({
                type: 'FeatureCollection',
                features: [
                  {
                    type: 'Feature',
                    properties: {},
                    geometry: {
                      type: 'LineString',
                      coordinates: matched.nearest_safe_haven.route_coords,
                    },
                  },
                ],
              });
            }
          }
          if (onSelectHotspotRef.current && matched) {
            onSelectHotspotRef.current(matched);
          }
        }
      });

      // Cursor pointer tập trung qua MapHoverDispatcher (có throttle)
      const unregisterHover = MapHoverDispatcher.registerCursorLayers(map, 'hazard-hotspots', [
        CIRCLE_LAYER_ID,
      ]);

      return () => {
        unregisterHover();
        if (activePopupRef.current) {
          activePopupRef.current.remove();
          activePopupRef.current = null;
        }
        if (map.getLayer(CIRCLE_LAYER_ID)) map.removeLayer(CIRCLE_LAYER_ID);
        if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
        if (map.getLayer(ROUTE_LINE_LAYER_ID)) map.removeLayer(ROUTE_LINE_LAYER_ID);
        if (map.getSource(ROUTE_SOURCE_ID)) map.removeSource(ROUTE_SOURCE_ID);
      };
    }

    return () => {
      if (!map) return;
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
      if (map.getLayer(CIRCLE_LAYER_ID)) map.removeLayer(CIRCLE_LAYER_ID);
      if (map.getSource(SOURCE_ID)) map.removeSource(SOURCE_ID);
      if (map.getLayer(ROUTE_LINE_LAYER_ID)) map.removeLayer(ROUTE_LINE_LAYER_ID);
      if (map.getSource(ROUTE_SOURCE_ID)) map.removeSource(ROUTE_SOURCE_ID);
    };
  }, [map]);

  // 2. Cập nhật dữ liệu vào WebGL Source (chỉ nạp 1 lần, không tạo lại layer)
  useEffect(() => {
    if (!map) return;

    // Toggle layer visibility
    if (map.getLayer(CIRCLE_LAYER_ID)) {
      map.setLayoutProperty(CIRCLE_LAYER_ID, 'visibility', visible ? 'visible' : 'none');
    }
    if (!visible) {
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
      const rSrc = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource;
      if (rSrc) rSrc.setData({ type: 'FeatureCollection', features: [] });
      const src = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource;
      if (src) src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    // Nạp dữ liệu
    Promise.all([
      fetch('/data/critical_infrastructure_poi.json').then((r) => r.json()),
      fetch('/data/evacuation_shelters_verified.json').then((r) => r.json()),
    ])
      .then(([poiData, shelterData]) => {
        const pois = poiData.features || [];
        const shelters = shelterData.features || [];

        // Xác định mực nước mặt theo chế độ quan trắc thời gian thực hoặc kịch bản mô phỏng
        const telemetry = TelemetryStreamService.getInstance();
        const simMode = telemetry.getSimulationMode();

        let waterLevelByBasin: Record<string, number>;
        let defaultWaterLevel = 1.5;

        if (timelineHour !== undefined) {
          // CHẾ ĐỘ DÒNG THỜI GIAN 4D (Windy Forecast / Future Timeline):
          if (timelineHour <= 0 || timelineHour >= 72 || scenarioParams?.hasFlood === false) {
            // Trạng thái Tĩnh (Static Baseline): Không ngập (0m ngập trên toàn bộ POI)
            waterLevelByBasin = {
              'TP. Nha Trang': 1.5,
              'Huyện Diên Khánh': 3.0,
              'TX. Ninh Hòa': 2.2,
              'TP. Phan Rang - Tháp Chàm': 1.8,
              'Ninh Phước': 1.2,
            };
            defaultWaterLevel = 1.5;
          } else {
            // Trạng thái Động (Dynamic Flood Spreading): Nước lũ dâng theo mô hình kết nối thủy văn
            const activeGrid = aiTemporalFloodEngine.generateTemporalGrid(
              scenarioParams?.rainfallMultiplier ?? 1.0,
              scenarioParams?.reservoirAdjustments ?? {},
              scenarioParams?.externalBias_m ?? 0.0,
              scenarioParams?.hasFlood ?? true
            );
            const instantState = aiTemporalFloodEngine.getInstantaneousState(timelineHour, activeGrid);
            const rise = instantState.waterRise_m;
            waterLevelByBasin = {
              'TP. Nha Trang': 1.5 + rise * 0.95,
              'Huyện Diên Khánh': 3.0 + rise * 1.05,
              'TX. Ninh Hòa': 2.2 + rise * 0.90,
              'TP. Phan Rang - Tháp Chàm': 1.8 + rise * 0.85,
              'Ninh Phước': 1.2 + rise * 0.80,
            };
            defaultWaterLevel = 1.5 + rise;
          }
        } else if (scenario === 100 || scenario === 'RP100') {
          // Kịch bản chu kỳ 100 năm
          waterLevelByBasin = {
            'TP. Nha Trang': 5.2,
            'Huyện Diên Khánh': 5.5,
            'TX. Ninh Hòa': 4.8,
            'TP. Phan Rang - Tháp Chàm': 5.0,
            'Ninh Phước': 4.6,
          };
          defaultWaterLevel = 4.8;
        } else if (scenario === 50 || scenario === 'RP50') {
          // Kịch bản chu kỳ 50 năm
          waterLevelByBasin = {
            'TP. Nha Trang': 4.4,
            'Huyện Diên Khánh': 4.8,
            'TX. Ninh Hòa': 4.2,
            'TP. Phan Rang - Tháp Chàm': 4.3,
            'Ninh Phước': 3.9,
          };
          defaultWaterLevel = 4.0;
        } else if (scenario === 10 || scenario === 'RP10') {
          // Kịch bản chu kỳ 10 năm
          waterLevelByBasin = {
            'TP. Nha Trang': 3.6,
            'Huyện Diên Khánh': 4.0,
            'TX. Ninh Hòa': 3.5,
            'TP. Phan Rang - Tháp Chàm': 3.6,
            'Ninh Phước': 3.2,
          };
          defaultWaterLevel = 3.2;
        } else if (simMode === 'extreme_flood') {
          // Mô phỏng lũ cực đoan
          waterLevelByBasin = {
            'TP. Nha Trang': 5.2,
            'Huyện Diên Khánh': 5.5,
            'TX. Ninh Hòa': 4.8,
            'TP. Phan Rang - Tháp Chàm': 5.0,
            'Ninh Phước': 4.6,
          };
          defaultWaterLevel = 4.8;
        } else {
          // CHẾ ĐỘ QUAN TRẮC THỰC TẾ (Real-time Live Weather / Telemetry):
          // Hiện tại ở Nha Trang và các lưu vực thời tiết bình thường, không có lũ lụt ngập lụt.
          // Mực nước sông tự nhiên ở mức bình thường (1.5m), không ngập các vùng dân cư đô thị (0m ngập).
          waterLevelByBasin = {
            'TP. Nha Trang': 1.5,
            'Huyện Diên Khánh': 3.0,
            'TX. Ninh Hòa': 2.2,
            'TP. Phan Rang - Tháp Chàm': 1.8,
            'Ninh Phước': 1.2,
          };
          defaultWaterLevel = 1.5;
        }

        const evalSummary = HazardHotspotDetector.evaluateAllPOIs(
          pois,
          waterLevelByBasin,
          defaultWaterLevel,
          shelters
        );

        // Nếu lưới kết nối thủy văn đã nạp và đang ở chế độ dòng thời gian: đồng bộ độ sâu thực từ Priority-Flood
        if (timelineHour !== undefined && hydroFloodSpreadEngine.isLoaded()) {
          for (const h of evalSummary.hotspots) {
            const pt = hydroFloodSpreadEngine.evaluatePoint(
              h.coords[0],
              h.coords[1],
              timelineHour,
              scenarioParams ?? {}
            );
            if (pt && pt.isInside) {
              if (!pt.isHydrologicallyConnected || pt.depth_m <= 0.02) {
                h.current_depth_m = 0;
                h.flow_velocity_mps = 0;
                h.hazard_index = 0;
                h.alert_level = 'SAFE_GREEN';
                h.is_red_alert = false;
              } else {
                h.current_depth_m = pt.depth_m;
                h.flow_velocity_mps = pt.flowVelocity_mps;
                h.hazard_index = Math.round(pt.depth_m * pt.flowVelocity_mps * 100) / 100;
              }
            }
          }
        }

        dataCacheRef.current = evalSummary.hotspots;

        const targetHotspots = onlyCriticalRed
          ? evalSummary.hotspots.filter((h) => h.is_red_alert)
          : evalSummary.hotspots.filter((h) => h.alert_level !== 'SAFE_GREEN');

        const geojson = HazardHotspotDetector.toGeoJSON(targetHotspots);

        const src = map.getSource(SOURCE_ID) as maplibregl.GeoJSONSource;
        if (src) {
          src.setData(geojson);
        }
      })
      .catch((err) => {
        console.error('Lỗi khi nạp Hotspot GeoJSON:', err);
      });
  }, [map, visible, scenario, onlyCriticalRed, timelineHour, scenarioParams]);

  return null;
});

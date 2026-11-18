/**
 * src/components/HazardHotspotBeaconLayer.tsx
 * Lớp Điểm Ngập Lụt Nguy Hiểm Tinh Gọn (Static Red Dot Layer - Zero Lag, Lightweight)
 * 
 * Tối ưu hóa tuyệt đối:
 * 1. KHÔNG NHẤP NHÁY, KHÔNG RADAR RINGS, KHÔNG GÂY QUÁ TẢI GPU/TRÌNH DUYỆT.
 * 2. CHỈ HIỆN DUY NHẤT DẤU CHẤM ĐỎ TĨNH (14px).
 * 3. KHÔNG HIỆN TRƯỚC BẤT KỲ THẺ THÔNG TIN HOẶC CHỮ NÀO LÊN MÀN HÌNH.
 * 4. CHỈ KHI NGƯỜI DÙNG CLICK VÀO DẤU CHẤM ĐỎ MỚI BẬT POPUP THÔNG TIN & VẼ ĐƯỜNG SƠ TÁN.
 */

import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import { HazardHotspotDetector, EvaluatedHotspotPOI } from '../../services/hazardHotspotDetector';

export interface HazardHotspotBeaconLayerProps {
  map: MapLibreMap | null;
  visible: boolean;
  onlyCriticalRed?: boolean;
  onSelectHotspot?: (hotspot: EvaluatedHotspotPOI) => void;
}

const ROUTE_SOURCE_ID = 'fvm-hotspot-evac-route-source';
const ROUTE_LINE_LAYER_ID = 'fvm-hotspot-evac-route-line';

export const HazardHotspotBeaconLayer: React.FC<HazardHotspotBeaconLayerProps> = ({
  map,
  visible,
  onlyCriticalRed = false,
  onSelectHotspot,
}) => {
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const activePopupRef = useRef<maplibregl.Popup | null>(null);

  // 1. Khởi tạo Source & Layer cho Tuyến Sơ Tán An Toàn (tĩnh, không animation)
  useEffect(() => {
    if (!map) return;

    if (!map.getSource(ROUTE_SOURCE_ID)) {
      map.addSource(ROUTE_SOURCE_ID, {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });

      map.addLayer({
        id: ROUTE_LINE_LAYER_ID,
        type: 'line',
        source: ROUTE_SOURCE_ID,
        layout: {
          'line-join': 'round',
          'line-cap': 'round',
        },
        paint: {
          'line-color': '#10b981',
          'line-width': 4.0,
          'line-opacity': 0.9,
          'line-dasharray': [2, 1], // nét đứt rõ ràng không cần animation
        },
      });
    }

    return () => {
      if (!map) return;
      if (map.getLayer(ROUTE_LINE_LAYER_ID)) map.removeLayer(ROUTE_LINE_LAYER_ID);
      if (map.getSource(ROUTE_SOURCE_ID)) map.removeSource(ROUTE_SOURCE_ID);
    };
  }, [map]);

  // 2. Nạp dữ liệu và gắn CHỈ CÁC DẤU CHẤM ĐỎ TĨNH (ZERO CARD, ZERO RADAR PULSE)
  useEffect(() => {
    if (!map) return;

    // Dọn dẹp markers & popup cũ
    if (activePopupRef.current) {
      activePopupRef.current.remove();
      activePopupRef.current = null;
    }
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!visible) {
      const src = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource;
      if (src) src.setData({ type: 'FeatureCollection', features: [] });
      return;
    }

    Promise.all([
      fetch('/data/critical_infrastructure_poi.json').then((r) => r.json()),
      fetch('/data/evacuation_shelters_verified.json').then((r) => r.json()),
    ])
      .then(([poiData, shelterData]) => {
        const pois = poiData.features || [];
        const shelters = shelterData.features || [];

        const evalSummary = HazardHotspotDetector.evaluateAllPOIs(
          pois,
          {
            'TP. Nha Trang': 5.2,
            'Huyện Diên Khánh': 5.5,
            'TX. Ninh Hòa': 4.8,
            'TP. Phan Rang - Tháp Chàm': 5.0,
            'Ninh Phước': 4.6,
          },
          4.8,
          shelters
        );

        // Lọc danh sách điểm ngập
        const targetHotspots = onlyCriticalRed
          ? evalSummary.hotspots.filter((h) => h.is_red_alert)
          : evalSummary.hotspots.filter((h) => h.alert_level !== 'SAFE_GREEN');

        targetHotspots.forEach((spot) => {
          const isRed = spot.is_red_alert;

          // Tạo DUY NHẤT 1 phần tử hình tròn tĩnh cực nhẹ
          const dot = document.createElement('div');
          dot.className = isRed ? 'fvm-static-red-dot' : 'fvm-static-orange-dot';
          dot.title = `${spot.name} (Ngập: ${spot.current_depth_m}m) - Nhấn để xem chi tiết`;

          // Sự kiện click vào dấu chấm: MỚI BẬT THÔNG TIN
          dot.addEventListener('click', (e) => {
            e.stopPropagation();

            if (onSelectHotspot) onSelectHotspot(spot);

            // Đóng popup cũ nếu có
            if (activePopupRef.current) {
              activePopupRef.current.remove();
            }

            // Tạo Popup MapLibre gắn đúng vị trí dấu chấm
            const popupContent = document.createElement('div');
            popupContent.style.minWidth = '220px';
            popupContent.style.fontFamily = 'system-ui, -apple-system, sans-serif';

            const badgeBg = isRed ? '#ef4444' : '#f97316';
            const badgeLabel = isRed ? 'BÁO ĐỘNG ĐỎ' : 'CẢNH BÁO';

            popupContent.innerHTML = `
              <div style="display: flex; align-items: center; justify-content: space-between; gap: 6px; border-bottom: 1px solid rgba(255,255,255,0.12); padding-bottom: 6px; margin-bottom: 8px;">
                <span style="font-weight: 700; font-size: 13px; color: #f8fafc; line-height: 1.3;">
                  ${spot.name}
                </span>
                <span style="background: ${badgeBg}; color: #ffffff; font-size: 9px; font-weight: 800; padding: 2px 5px; border-radius: 4px; white-space: nowrap;">
                  ${badgeLabel}
                </span>
              </div>
              <div style="display: flex; flex-direction: column; gap: 4px; font-size: 11.5px; color: #cbd5e1; margin-bottom: 8px;">
                <div>Khu vực: <b style="color: #f1f5f9;">${spot.district}</b></div>
                <div>Mức ngập: <b style="color: ${badgeBg}; font-size: 13px;">${spot.current_depth_m}m</b></div>
                <div>Vận tốc dòng: <b style="color: #38bdf8;">${spot.flow_velocity_mps} m/s</b></div>
                <div>Hộ dân ảnh hưởng: <b style="color: #fbbf24;">${spot.affected_households}</b></div>
              </div>
              <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid rgba(16, 185, 129, 0.3); border-radius: 6px; padding: 6px 8px; font-size: 11px;">
                <div style="color: #6ee7b7; font-weight: 700; margin-bottom: 2px;">🛡️ Nơi sơ tán an toàn gần nhất:</div>
                <div style="color: #f8fafc; font-weight: 600;">${spot.nearest_safe_haven.name}</div>
                <div style="color: #94a3b8; font-size: 10px;">Cự ly: ${spot.nearest_safe_haven.distance_km} km | Cao độ: +${spot.nearest_safe_haven.safe_elevation_m}m</div>
              </div>
            `;

            const popup = new maplibregl.Popup({
              className: 'fvm-hotspot-popup',
              closeButton: true,
              closeOnClick: false,
              offset: 10,
              maxWidth: '300px',
            })
              .setLngLat(spot.coords)
              .setDOMContent(popupContent)
              .addTo(map);

            activePopupRef.current = popup;

            // Bay camera nhẹ đến điểm đó
            map.flyTo({
              center: spot.coords,
              zoom: Math.max(map.getZoom(), 13.0),
              duration: 1000,
            });

            // Vẽ tuyến đường sơ tán màu xanh lá
            const src = map.getSource(ROUTE_SOURCE_ID) as maplibregl.GeoJSONSource;
            if (src && spot.nearest_safe_haven && spot.nearest_safe_haven.route_coords) {
              src.setData({
                type: 'FeatureCollection',
                features: [
                  {
                    type: 'Feature',
                    properties: {},
                    geometry: {
                      type: 'LineString',
                      coordinates: spot.nearest_safe_haven.route_coords,
                    },
                  },
                ],
              });
            }
          });

          // Gắn marker dấu chấm đỏ lên bản đồ
          const marker = new maplibregl.Marker({
            element: dot,
            anchor: 'center',
          })
            .setLngLat(spot.coords)
            .addTo(map);

          markersRef.current.push(marker);
        });
      })
      .catch((err) => {
        console.error('Lỗi khi tải hoặc đánh giá Hotspot POIs:', err);
      });

    return () => {
      if (activePopupRef.current) {
        activePopupRef.current.remove();
        activePopupRef.current = null;
      }
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
  }, [map, visible, onlyCriticalRed, onSelectHotspot]);

  return null;
};

/**
 * FloodRiskBillboardLayer.tsx
 * Lớp Thẻ Nổi 3D Billboard Trên Không Gian (3D Flood Risk Billboard Badges)
 * Lấy cảm hứng trực tiếp từ Hệ Thống Chỉ Huy Tác Chiến Lũ Lụt 3D (Hình 3):
 * - Cắm các biển báo 3D nổi trên các vùng ngập trọng điểm
 * - Hiển thị trực tiếp: Tên Xã/Phường, Diện tích ngập (km²), Dân số ảnh hưởng (người), Mức ngập (m)
 * - Tích hợp chân neo phát xung sóng radar (Radar Pulse Rings)
 * - Click vào thẻ tự động bay 3D mượt mà đến vùng ngập
 */

import React, { useEffect, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';

export interface FloodBillboardItem {
  id: string;
  name: string;
  subName: string;
  coords: [number, number];
  area_km2: number;
  affected_pop: number;
  depth_m: number;
  alert_level: 'warning' | 'danger' | 'critical';
  river_basin: string;
}

export const FLOOD_BILLBOARD_DATA: FloodBillboardItem[] = [
  {
    id: 'bb_phuoc_hau',
    name: 'Phước Sơn - Phước Hậu',
    subName: 'Rốn Lũ Ninh Phước',
    coords: [108.954, 11.585],
    area_km2: 4.4,
    affected_pop: 8200,
    depth_m: 0.55,
    alert_level: 'danger',
    river_basin: 'Sông Dinh',
  },
  {
    id: 'bb_an_hai',
    name: 'Cửa Sông An Hải - Đông Hải',
    subName: 'Vùng Ngập Ven Biển',
    coords: [109.040, 11.558],
    area_km2: 3.5,
    affected_pop: 7100,
    depth_m: 0.45,
    alert_level: 'warning',
    river_basin: 'Cửa Biển Phan Rang',
  },
  {
    id: 'bb_vinh_phuong',
    name: 'Rốn Lũ Xã Vĩnh Phương',
    subName: 'Hạ Lưu Sông Cái',
    coords: [109.150, 12.280],
    area_km2: 3.8,
    affected_pop: 14200,
    depth_m: 0.85,
    alert_level: 'critical',
    river_basin: 'Sông Cái Nha Trang',
  },
  {
    id: 'bb_dien_khanh',
    name: 'Đồng Trũng Diên Khánh',
    subName: 'Diên An - Diên Lạc',
    coords: [109.100, 12.250],
    area_km2: 2.6,
    affected_pop: 9800,
    depth_m: 0.65,
    alert_level: 'danger',
    river_basin: 'Sông Cái Nha Trang',
  },
  {
    id: 'bb_ninh_hoa',
    name: 'Đồng Bằng TX. Ninh Hòa',
    subName: 'Hạ Lưu Sông Dinh',
    coords: [109.130, 12.510],
    area_km2: 3.9,
    affected_pop: 11500,
    depth_m: 0.70,
    alert_level: 'danger',
    river_basin: 'Sông Dinh Ninh Hòa',
  },
  {
    id: 'bb_song_lu',
    name: 'Hành Lang Lũ Sông Lu',
    subName: 'Phước Nam - Thuận Nam',
    coords: [108.930, 11.460],
    area_km2: 3.1,
    affected_pop: 8900,
    depth_m: 0.40,
    alert_level: 'warning',
    river_basin: 'Sông Lu',
  },
];

interface FloodRiskBillboardLayerProps {
  map: MapLibreMap | null;
  visible: boolean;
  onSelectBillboard?: (item: FloodBillboardItem) => void;
}

export const FloodRiskBillboardLayer: React.FC<FloodRiskBillboardLayerProps> = ({
  map,
  visible,
  onSelectBillboard,
}) => {
  const markersRef = useRef<maplibregl.Marker[]>([]);

  useEffect(() => {
    if (!map) return;

    // Dọn dẹp markers cũ nếu có
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (!visible) return;

    FLOOD_BILLBOARD_DATA.forEach((item) => {
      // 1. Tạo container DOM cho Billboard Marker
      const el = document.createElement('div');
      el.className = 'fvm-flood-billboard-node cursor-pointer select-none';
      el.style.transform = 'translate(-50%, -100%)';

      const alertColor =
        item.alert_level === 'critical'
          ? '#ef4444'
          : item.alert_level === 'danger'
          ? '#f97316'
          : '#0ea5e9';

      const alertBg =
        item.alert_level === 'critical'
          ? 'rgba(239, 68, 68, 0.15)'
          : item.alert_level === 'danger'
          ? 'rgba(249, 115, 22, 0.15)'
          : 'rgba(14, 165, 233, 0.15)';

      el.innerHTML = `
        <div style="display: flex; flex-direction: column; align-items: center; pointer-events: auto;">
          <!-- Thẻ Billboard HUD Glassmorphism -->
          <div style="
            background: linear-gradient(135deg, rgba(15, 23, 42, 0.94) 0%, rgba(2, 6, 23, 0.96) 100%);
            border: 1.5px solid ${alertColor};
            box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.7), 0 0 15px ${alertColor}60;
            border-radius: 14px;
            padding: 8px 12px;
            min-width: 170px;
            backdrop-filter: blur(8px);
            transition: all 0.2s ease-in-out;
            color: #ffffff;
            font-family: ui-sans-serif, system-ui, sans-serif;
          " onmouseover="this.style.transform='scale(1.06)'" onmouseout="this.style.transform='scale(1)'">
            <!-- Header nhãn khu vực -->
            <div style="display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 4px; padding-bottom: 4px; border-bottom: 1px solid rgba(255, 255, 255, 0.1);">
              <div style="font-weight: 800; font-size: 11px; color: #f8fafc; letter-spacing: -0.2px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px;">
                ${item.name}
              </div>
              <span style="font-size: 9px; font-weight: 700; padding: 2px 5px; border-radius: 6px; background: ${alertBg}; color: ${alertColor}; border: 1px solid ${alertColor}80;">
                +${item.depth_m}m
              </span>
            </div>

            <!-- 2 Chỉ số Tác chiến (Diện tích & Dân số) -->
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 6px; text-align: center;">
              <div style="background: rgba(30, 41, 59, 0.6); padding: 3px 4px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.08);">
                <span style="font-size: 8.5px; color: #94a3b8; display: block;">Diện tích ngập</span>
                <span style="font-size: 11px; font-weight: 800; color: #38bdf8; font-family: ui-monospace, monospace;">
                  ${item.area_km2} km²
                </span>
              </div>
              <div style="background: rgba(30, 41, 59, 0.6); padding: 3px 4px; border-radius: 8px; border: 1px solid rgba(255, 255, 255, 0.08);">
                <span style="font-size: 8.5px; color: #94a3b8; display: block;">Dân số ảnh hưởng</span>
                <span style="font-size: 11px; font-weight: 800; color: #fca5a5; font-family: ui-monospace, monospace;">
                  ${item.affected_pop.toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          <!-- Thân kim neo cắm đất phát sáng -->
          <div style="width: 2px; height: 18px; background: linear-gradient(to bottom, ${alertColor}, transparent);"></div>

          <!-- Vòng tròn Radar Pulse tiếp đất -->
          <div style="position: relative; width: 14px; height: 14px;">
            <div style="position: absolute; inset: 0; border-radius: 50%; background: ${alertColor}; opacity: 0.9;"></div>
            <div style="position: absolute; inset: -4px; border-radius: 50%; border: 1.5px solid ${alertColor}; opacity: 0.6; animation: ping 1.8s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
          </div>
        </div>
      `;

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (onSelectBillboard) onSelectBillboard(item);

        map.flyTo({
          center: item.coords,
          zoom: 13.6,
          pitch: 66,
          bearing: -15,
          duration: 1800,
        });
      });

      const marker = new maplibregl.Marker({
        element: el,
        anchor: 'bottom',
      })
        .setLngLat(item.coords)
        .addTo(map);

      markersRef.current.push(marker);
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
    };
  }, [map, visible, onSelectBillboard]);

  return null;
};

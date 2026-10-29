import React, { useEffect, useState, useRef, memo } from 'react';
import { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import { Activity } from 'lucide-react';
import { ElevationService, ElevationLookupResult } from '../../services/elevationService';

export interface RealtimeElevationHUDProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
}

/**
 * RealtimeElevationHUD.tsx
 * Tối ưu hóa Giai đoạn 1: HUD Cao Độ & Tọa Độ Con Trỏ Thời Gian Thực
 * Tự lắng nghe sự kiện chuột và camera MapLibre với cơ chế Throttling RAF (30-60Hz),
 * hoàn toàn cách ly khỏi vòng đời React của TerrainMapEngine cha.
 */
export const RealtimeElevationHUD: React.FC<RealtimeElevationHUDProps> = memo(({
  map,
  isMapLoaded,
}) => {
  const [cursorElevation, setCursorElevation] = useState<ElevationLookupResult | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lon: number; lat: number } | null>(null);
  const [cameraStats, setCameraStats] = useState({
    zoom: 8.6,
    pitch: 62,
    bearing: -15,
  });

  const rafMouseMoveRef = useRef<number | null>(null);
  const lastMousePosRef = useRef<{ lng: number; lat: number } | null>(null);
  const rafCameraRef = useRef<number | null>(null);

  useEffect(() => {
    if (!map || !isMapLoaded) return;

    // 1. Cập nhật camera stats ban đầu
    setCameraStats({
      zoom: parseFloat(map.getZoom().toFixed(1)),
      pitch: Math.round(map.getPitch()),
      bearing: Math.round(map.getBearing()),
    });

    // 2. Throttled Mousemove Handler (Đồng bộ theo nhịp màn hình)
    const handleMouseMove = (e: MapMouseEvent) => {
      lastMousePosRef.current = { lng: e.lngLat.lng, lat: e.lngLat.lat };

      if (rafMouseMoveRef.current !== null) return;

      rafMouseMoveRef.current = requestAnimationFrame(() => {
        if (lastMousePosRef.current) {
          const { lng, lat } = lastMousePosRef.current;
          setCursorCoords({ lon: lng, lat });

          const elevationService = ElevationService.getInstance();
          if (elevationService.getIsLoaded()) {
            const res = elevationService.getElevationAt(lng, lat);
            setCursorElevation(res);
          }
        }
        rafMouseMoveRef.current = null;
      });
    };

    const handleMouseOut = () => {
      if (rafMouseMoveRef.current !== null) {
        cancelAnimationFrame(rafMouseMoveRef.current);
        rafMouseMoveRef.current = null;
      }
      lastMousePosRef.current = null;
      setCursorCoords(null);
      setCursorElevation(null);
    };

    // 3. Throttled Camera Handler (Xoay/Nghiêng mượt mà)
    const handleCameraChange = () => {
      if (rafCameraRef.current !== null) return;

      rafCameraRef.current = requestAnimationFrame(() => {
        if (map) {
          setCameraStats({
            zoom: parseFloat(map.getZoom().toFixed(1)),
            pitch: Math.round(map.getPitch()),
            bearing: Math.round(map.getBearing()),
          });
        }
        rafCameraRef.current = null;
      });
    };

    map.on('mousemove', handleMouseMove);
    map.on('mouseout', handleMouseOut);
    map.on('rotate', handleCameraChange);
    map.on('pitch', handleCameraChange);
    map.on('zoom', handleCameraChange);

    return () => {
      if (rafMouseMoveRef.current !== null) {
        cancelAnimationFrame(rafMouseMoveRef.current);
      }
      if (rafCameraRef.current !== null) {
        cancelAnimationFrame(rafCameraRef.current);
      }
      map.off('mousemove', handleMouseMove);
      map.off('mouseout', handleMouseOut);
      map.off('rotate', handleCameraChange);
      map.off('pitch', handleCameraChange);
      map.off('zoom', handleCameraChange);
    };
  }, [map, isMapLoaded]);

  return (
    <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none select-none">
      <div className="glass-panel-glow px-5 py-3 rounded-2xl border-cyan-500/30 flex items-center gap-6 pointer-events-auto shadow-2xl">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-cyan-950 border border-cyan-800">
            <Activity className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
              Cao Độ Con Trỏ Thực Tế (AMSL)
            </span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-white font-mono">
                {cursorElevation
                  ? (cursorElevation.elevation > 0
                      ? `+${cursorElevation.elevation.toFixed(1)}`
                      : cursorElevation.elevation.toFixed(1))
                  : '---'}
              </span>
              <span className="text-xs font-semibold text-cyan-400">m</span>
            </div>
          </div>
        </div>

        <div className="h-8 w-px bg-slate-800" />

        {/* Đọc Tọa độ */}
        <div className="text-xs font-mono space-y-0.5">
          <div className="text-slate-400">
            Kinh độ: <span className="text-slate-200 font-semibold">{cursorCoords ? `${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
          </div>
          <div className="text-slate-400">
            Vĩ độ: <span className="text-slate-200 font-semibold">{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N` : '---'}</span>
          </div>
        </div>

        <div className="h-8 w-px bg-slate-800" />

        {/* Trạng thái Camera */}
        <div className="text-xs font-mono space-y-0.5">
          <div className="text-slate-400">
            Thu phóng: <span className="text-cyan-300 font-semibold">z{cameraStats.zoom}</span>
          </div>
          <div className="text-slate-400">
            Góc nghiêng: <span className="text-cyan-300 font-semibold">{cameraStats.pitch}°</span> (Xoay: {cameraStats.bearing}°)
          </div>
        </div>
      </div>

      {/* Gợi ý tương tác */}
      <div className="glass-panel px-4 py-2.5 rounded-2xl border-white/10 text-xs text-slate-400 pointer-events-auto flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
        <span>Giữ chuột phải để xoay 3D • Nhấp nút Vệ Tinh để xem ảnh địa hình thực tế</span>
      </div>
    </div>
  );
});

RealtimeElevationHUD.displayName = 'RealtimeElevationHUD';


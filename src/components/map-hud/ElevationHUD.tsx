/**
 * src/components/map-hud/ElevationHUD.tsx
 * Thanh HUD Hiển Thị Cao Độ DEM, Tọa Độ Chuột, Độ Dốc & Hiệu Năng FPS FVM 3D
 * Tầng Giao Diện Người Dùng (UI Presentation Layer) - Glassmorphism Design
 */

import React from 'react';
import { EyeOff, Activity } from 'lucide-react';
import type { ElevationLookupResult } from '../../data/repositories/DemRepository';

export interface ElevationHUDProps {
  cursorCoords: { lon: number; lat: number } | null;
  cursorElevation: ElevationLookupResult | null;
  fps?: number;
  currentZoom: number;
  currentPitch: number;
  showHUD: boolean;
  onToggleHUD: (show: boolean) => void;
}

export const ElevationHUD: React.FC<ElevationHUDProps> = React.memo(({
  cursorCoords,
  cursorElevation,
  fps: _fps,
  currentZoom,
  currentPitch,
  showHUD,
  onToggleHUD,
}) => {
  if (!showHUD) {
    return (
      <div className="absolute bottom-3 right-4 z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
        <button
          onClick={() => onToggleHUD(true)}
          className="glass-panel px-3 py-1.5 rounded-lg border border-slate-700/70 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 flex items-center gap-2 shadow-2xl backdrop-blur-md bg-slate-950/90 transition group"
          title="Hiện thanh HUD cao độ & tọa độ"
        >
          <Activity className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition" />
          <span>Hiện HUD Cao Độ</span>
        </button>
      </div>
    );
  }

  // Phân loại địa hình theo cao trình tuyệt đối Z
  const getElevationBadge = (ele: number) => {
    if (ele < 20) return { label: 'Vùng Trũng / Hạ Lưu', color: 'text-cyan-300 bg-cyan-950/60 border-cyan-700/50' };
    if (ele < 100) return { label: 'Đồng Bằng Ven Sông', color: 'text-emerald-300 bg-emerald-950/60 border-emerald-700/50' };
    if (ele < 500) return { label: 'Gò Đồi Thấp', color: 'text-amber-300 bg-amber-950/60 border-amber-700/50' };
    return { label: 'Vùng Núi Thượng Nguồn', color: 'text-purple-300 bg-purple-950/60 border-purple-700/50' };
  };

  const badge = cursorElevation ? getElevationBadge(cursorElevation.elevation) : null;

  return (
    <div className="absolute bottom-3 right-4 z-20 pointer-events-auto">
      <div className="glass-panel w-[760px] max-w-[calc(100vw-2rem)] h-9 px-3.5 rounded-lg border border-slate-700/80 shadow-2xl flex items-center justify-between gap-3 backdrop-blur-md bg-slate-950/90 select-none">
        {/* Cao độ DEM Kép tức thời (FABDEM DTM & NASADEM DSM) */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] text-slate-400 font-medium shrink-0">Cao độ:</span>
          
          <div className="flex items-center gap-2 shrink-0">
            {/* FABDEM Bare-Earth DTM */}
            <div className="flex items-center gap-1 shrink-0" title="FABDEM Bare-Earth DTM (Độ cao mặt đất trần tự nhiên)">
              <span className="text-[10px] text-cyan-400 font-bold uppercase shrink-0">DTM</span>
              <span className="font-mono tabular-nums font-extrabold text-sm text-cyan-300">
                {cursorElevation
                  ? (cursorElevation.dtmElevation !== undefined
                      ? (cursorElevation.dtmElevation >= 0 ? `+${cursorElevation.dtmElevation.toFixed(1)}` : cursorElevation.dtmElevation.toFixed(1))
                      : (cursorElevation.elevation >= 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))) + 'm'
                  : '--.-m'}
              </span>
            </div>

            <span className="text-slate-600 shrink-0">/</span>

            {/* NASADEM Surface DSM */}
            <div
              className="flex items-center gap-1 shrink-0"
              title={
                cursorElevation?.canopyHeight && cursorElevation.canopyHeight > 0.5
                  ? `NASADEM Surface DSM: ${cursorElevation.dsmElevation !== undefined ? cursorElevation.dsmElevation.toFixed(1) : cursorElevation.elevation.toFixed(1)}m (Tán rừng/vật cản ΔZ: +${cursorElevation.canopyHeight.toFixed(1)}m, n=${cursorElevation.roughnessManningN ?? 0.035})`
                  : 'NASADEM Surface DSM (Độ cao bề mặt gồm tán cây và công trình)'
              }
            >
              <span className="text-[10px] text-emerald-400 font-bold uppercase shrink-0">DSM</span>
              <span className="font-mono tabular-nums font-bold text-xs text-emerald-300">
                {cursorElevation
                  ? (cursorElevation.dsmElevation !== undefined
                      ? (cursorElevation.dsmElevation >= 0 ? `+${cursorElevation.dsmElevation.toFixed(1)}` : cursorElevation.dsmElevation.toFixed(1))
                      : (cursorElevation.elevation >= 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))) + 'm'
                  : '--.-m'}
              </span>
            </div>

            {/* Phân loại địa hình */}
            <div className="w-[126px] shrink-0 flex items-center justify-center">
              {badge ? (
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium border text-center w-full truncate ${badge.color}`}>
                  {badge.label}
                </span>
              ) : (
                <span className="text-[9px] px-1.5 py-0.5 rounded font-medium border text-center w-full truncate text-slate-500 bg-slate-900/40 border-slate-800/60">
                  Chờ Vị Trí
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Tọa độ Lon/Lat */}
        <div className="h-4 w-px bg-slate-800 shrink-0" />
        <div className="w-[170px] shrink-0 text-xs font-mono tabular-nums text-slate-400 flex items-center justify-center">
          <span>{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N, ${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
        </div>

        {/* Camera Info */}
        <div className="h-4 w-px bg-slate-800 shrink-0" />
        <div className="w-[120px] shrink-0 text-xs font-mono text-slate-400 flex items-center justify-center gap-1.5">
          <span>z<span className="text-cyan-300 font-bold tabular-nums">{currentZoom.toFixed(1)}</span></span>
          <span>•</span>
          <span><span className="text-cyan-300 font-bold tabular-nums">{Math.round(currentPitch)}°</span> nghiêng</span>
        </div>

        <div className="h-4 w-px bg-slate-800 shrink-0" />

        {/* Nút Thu gọn HUD */}
        <button
          onClick={() => onToggleHUD(false)}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition shrink-0"
          title="Ẩn thanh HUD cao độ"
        >
          <EyeOff className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-300" />
        </button>
      </div>
    </div>
  );
});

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
  compact?: boolean;
}

export const ElevationHUD: React.FC<ElevationHUDProps> = React.memo(({
  cursorCoords,
  cursorElevation,
  fps: _fps,
  currentZoom,
  currentPitch,
  showHUD,
  onToggleHUD,
  compact = false,
}) => {
  if (!showHUD) {
    return (
      <div className="absolute bottom-3 right-4 z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
        <button
          onClick={() => onToggleHUD(true)}
          className="glass-panel h-9 px-3 rounded-lg border border-white/12 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 flex items-center gap-2 shadow-lg bg-slate-950/88 transition group"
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
      <div className={`glass-panel w-fit max-w-[calc(100vw-2rem)] h-9 px-3 rounded-lg border border-white/12 shadow-lg flex items-center bg-slate-950/88 select-none ${compact ? 'gap-2' : 'gap-2.5'}`}>
        {/* Cao độ DEM Kép tức thời (FABDEM DTM & NASADEM DSM) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!compact && (
            <span className="text-[11px] text-slate-400 font-medium shrink-0 hidden xl:inline">Cao độ:</span>
          )}
          
          <div className="flex items-center gap-1.5 shrink-0">
            {/* FABDEM Bare-Earth DTM */}
            <div className="flex items-center gap-1 shrink-0" title={badge ? `${badge.label} — FABDEM Bare-Earth DTM` : 'FABDEM Bare-Earth DTM (Độ cao mặt đất trần tự nhiên)'}>
              <span className="text-[10px] text-cyan-400 font-bold uppercase shrink-0">DTM</span>
              <span className="font-mono tabular-nums font-bold text-xs text-cyan-300">
                {cursorElevation
                  ? (cursorElevation.dtmElevation !== undefined
                      ? (cursorElevation.dtmElevation >= 0 ? `+${cursorElevation.dtmElevation.toFixed(1)}` : cursorElevation.dtmElevation.toFixed(1))
                      : (cursorElevation.elevation >= 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))) + 'm'
                  : '--.-m'}
              </span>
            </div>

            <span className="text-slate-600 shrink-0 text-xs">/</span>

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
              <span className="font-mono tabular-nums font-semibold text-xs text-emerald-300">
                {cursorElevation
                  ? (cursorElevation.dsmElevation !== undefined
                      ? (cursorElevation.dsmElevation >= 0 ? `+${cursorElevation.dsmElevation.toFixed(1)}` : cursorElevation.dsmElevation.toFixed(1))
                      : (cursorElevation.elevation >= 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))) + 'm'
                  : '--.-m'}
              </span>
            </div>

            {/* Phân loại địa hình (tự động ẩn khi compact hoặc màn nhỏ để nhường chỗ) */}
            {!compact && (
              <div className="hidden xl:flex items-center justify-center ml-0.5">
                {badge ? (
                  <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium border whitespace-nowrap ${badge.color}`}>
                    {badge.label}
                  </span>
                ) : (
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-medium border whitespace-nowrap text-slate-500 bg-slate-900/40 border-slate-800/60">
                    Chờ Vị Trí
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Tọa độ Lon/Lat */}
        <div className="h-4 w-px bg-white/10 shrink-0 hidden sm:block" />
        <div className="shrink-0 text-[11px] font-mono tabular-nums text-slate-300 hidden sm:flex items-center whitespace-nowrap">
          <span>{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N, ${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
        </div>

        {/* Camera Info */}
        <div className="h-4 w-px bg-white/10 shrink-0 hidden md:block" />
        <div className="shrink-0 text-[11px] font-mono text-slate-400 hidden md:flex items-center gap-1 whitespace-nowrap">
          <span>z<span className="text-cyan-300 font-bold tabular-nums">{currentZoom.toFixed(1)}</span></span>
          <span>·</span>
          <span><span className="text-cyan-300 font-bold tabular-nums">{Math.round(currentPitch)}°</span>{!compact && <span className="hidden xl:inline"> nghiêng</span>}</span>
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0" />

        {/* Nút Thu gọn HUD */}
        <button
          onClick={() => onToggleHUD(false)}
          className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition shrink-0"
          title="Ẩn thanh HUD cao độ"
        >
          <EyeOff className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-300" />
        </button>
      </div>
    </div>
  );
});

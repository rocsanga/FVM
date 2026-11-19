/**
 * src/components/map-hud/ElevationHUD.tsx
 * Thanh HUD Hiển Thị Cao Độ DEM, Tọa Độ Chuột, Độ Dốc & Hiệu Năng FPS FVM 3D
 * Tầng Giao Diện Người Dùng (UI Presentation Layer) - Glassmorphism Design
 */

import React from 'react';
import { EyeOff, Activity, Gauge } from 'lucide-react';
import type { ElevationLookupResult } from '../../data/repositories/DemRepository';

export interface ElevationHUDProps {
  cursorCoords: { lon: number; lat: number } | null;
  cursorElevation: ElevationLookupResult | null;
  fps: number;
  currentZoom: number;
  currentPitch: number;
  showHUD: boolean;
  onToggleHUD: (show: boolean) => void;
}

export const ElevationHUD: React.FC<ElevationHUDProps> = ({
  cursorCoords,
  cursorElevation,
  fps,
  currentZoom,
  currentPitch,
  showHUD,
  onToggleHUD,
}) => {
  if (!showHUD) {
    return (
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
        <button
          onClick={() => onToggleHUD(true)}
          className="glass-panel px-3.5 py-1.5 rounded-full border-white/10 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 flex items-center gap-2 shadow-2xl backdrop-blur-md transition group"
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
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto transition-all duration-200">
      <div className="glass-panel px-4 py-2 rounded-2xl border-white/10 shadow-2xl flex items-center gap-3 backdrop-blur-md bg-slate-950/85">
        {/* FPS Counter */}
        <div className="flex items-center gap-1.5 text-xs font-mono">
          <Gauge className="w-3.5 h-3.5 text-emerald-400" />
          <span className={fps >= 55 ? 'text-emerald-400 font-bold' : fps >= 30 ? 'text-amber-400 font-bold' : 'text-rose-400 font-bold'}>
            {fps}
          </span>
          <span className="text-[10px] text-slate-400">FPS</span>
        </div>

        <div className="h-4 w-px bg-slate-800" />

        {/* Cao độ DEM Kép tức thời (FABDEM DTM & NASADEM DSM) */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400">Cao độ:</span>
          {cursorElevation ? (
            <div className="flex items-center gap-2">
              {/* FABDEM Bare-Earth DTM */}
              <div className="flex items-center gap-1" title="FABDEM Bare-Earth DTM (Độ cao mặt đất trần tự nhiên)">
                <span className="text-[10px] text-cyan-400 font-bold uppercase">DTM</span>
                <span className="font-mono font-extrabold text-sm text-cyan-300">
                  {cursorElevation.dtmElevation !== undefined
                    ? (cursorElevation.dtmElevation >= 0 ? `+${cursorElevation.dtmElevation.toFixed(1)}` : cursorElevation.dtmElevation.toFixed(1))
                    : (cursorElevation.elevation >= 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))}m
                </span>
              </div>

              {/* NASADEM Surface DSM (Nếu có) */}
              {cursorElevation.dsmElevation !== undefined && (
                <>
                  <span className="text-slate-600">/</span>
                  <div className="flex items-center gap-1" title="NASADEM Surface DSM (Độ cao bề mặt gồm tán cây và công trình)">
                    <span className="text-[10px] text-emerald-400 font-bold uppercase">DSM</span>
                    <span className="font-mono font-bold text-xs text-emerald-300">
                      {cursorElevation.dsmElevation >= 0 ? `+${cursorElevation.dsmElevation.toFixed(1)}` : cursorElevation.dsmElevation.toFixed(1)}m
                    </span>
                  </div>
                </>
              )}

              {/* Chiều cao tán rừng / vật cản ΔZ */}
              {cursorElevation.canopyHeight !== undefined && cursorElevation.canopyHeight > 0.5 && (
                <div
                  className="hidden lg:flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-700/40 text-[10px] text-emerald-300 font-mono"
                  title="Chiều cao thảm phủ tán rừng / công trình (ΔZ = DSM - DTM)"
                >
                  <span>🌲 +{cursorElevation.canopyHeight.toFixed(1)}m</span>
                  {cursorElevation.roughnessManningN !== undefined && (
                    <span className="text-slate-400 text-[9px]">(n={cursorElevation.roughnessManningN})</span>
                  )}
                </div>
              )}

              {badge && (
                <span className={`text-[9px] px-1.5 py-0.5 rounded font-medium border ${badge.color} hidden sm:inline`}>
                  {badge.label}
                </span>
              )}
            </div>
          ) : (
            <span className="text-xs text-slate-400 italic">Rê chuột trên bản đồ</span>
          )}
        </div>

        {/* Tọa độ Lon/Lat */}
        <div className="h-4 w-px bg-slate-800 hidden md:block" />
        <div className="text-xs font-mono text-slate-400 hidden md:flex items-center gap-1">
          <span>{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N, ${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
        </div>

        {/* Camera Info */}
        <div className="h-4 w-px bg-slate-800 hidden md:block" />
        <div className="text-xs font-mono hidden md:flex items-center gap-2 text-slate-400">
          <span>z<span className="text-cyan-300 font-bold">{currentZoom}</span></span>
          <span>•</span>
          <span><span className="text-cyan-300 font-bold">{currentPitch}°</span> nghiêng</span>
        </div>

        <div className="h-4 w-px bg-slate-800" />

        {/* Nút Thu gọn HUD */}
        <button
          onClick={() => onToggleHUD(false)}
          className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
          title="Ẩn thanh HUD cao độ"
        >
          <EyeOff className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-300" />
        </button>
      </div>
    </div>
  );
};

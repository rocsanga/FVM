/**
 * src/components/map-hud/CameraCluster.tsx
 * Cụm Điều Khiển Tác Chiến Bản Đồ 3D (La Bàn, Zoom, 2D/3D & Góc Nghiêng) FVM 3D
 * Tầng Giao Diện Người Dùng (UI Presentation Layer) - Glassmorphism Design
 */

import React from 'react';
import {
  Compass,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  LocateFixed,
} from 'lucide-react';
import type { UserLocationSource } from '../../types/location.types';

export interface CameraClusterProps {
  currentBearing: number;
  currentPitch: number;
  is3DMode: boolean;
  onResetNorth: () => void;
  onToggle2D3D: () => void;
  onPitchChange?: (pitch: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  hasUserLocation?: boolean;
  isLocatingUser?: boolean;
  userLocationSource?: UserLocationSource;
  onLocateAndFlyToUser?: () => void;
}

export const CameraCluster: React.FC<CameraClusterProps> = React.memo(({
  currentBearing,
  currentPitch,
  is3DMode,
  onResetNorth,
  onToggle2D3D,
  onPitchChange,
  onZoomIn,
  onZoomOut,
  isFullscreen,
  onToggleFullscreen,
  hasUserLocation,
  isLocatingUser,
  userLocationSource,
  onLocateAndFlyToUser,
}) => {
  return (
    <div className="absolute bottom-14 right-4 z-20 flex flex-col items-center gap-1 glass-panel p-1 rounded-xl border border-white/12 shadow-xl bg-slate-950/88">
      {onLocateAndFlyToUser && (
        <>
          <button
            onClick={onLocateAndFlyToUser}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition relative group ${
              userLocationSource === 'gps'
                ? 'bg-emerald-950/90 text-emerald-300 border border-emerald-600/60'
                : hasUserLocation
                  ? 'bg-sky-950/90 text-sky-300 border border-sky-700/60'
                  : 'text-slate-300 hover:text-cyan-300 hover:bg-slate-800/80'
            }`}
            title="Vị trí của tôi & Bay tới gần"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${isLocatingUser ? 'animate-spin text-cyan-400' : ''}`} />
            <div className="absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
              {hasUserLocation ? 'Bay tới vị trí của bạn' : 'Định vị vị trí của bạn'}
            </div>
          </button>
          <div className="w-5 h-px bg-slate-800/80" />
        </>
      )}

      {/* Reset North Compass Button */}
      <button
        onClick={onResetNorth}
        className="w-8 h-8 rounded-lg flex flex-col items-center justify-center text-slate-300 hover:text-cyan-300 hover:bg-slate-800/80 transition relative group"
        title="Đặt lại hướng Bắc (Phím tắt: N)"
      >
        <Compass
          className="w-3.5 h-3.5 text-cyan-400 transition-transform duration-300"
          style={{ transform: `rotate(${-currentBearing}deg)` }}
        />
        <span className="text-[7px] font-mono font-bold text-slate-400 leading-none">{currentBearing}°</span>
        <div className="absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
          Hướng Bắc (N)
        </div>
      </button>

      <div className="w-5 h-px bg-slate-800/80" />

      {/* 2D / 3D Switcher Button */}
      <button
        onClick={onToggle2D3D}
        className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all relative group ${
          is3DMode
            ? 'bg-cyan-950/90 text-cyan-300 border border-cyan-700/60 font-bold shadow-sm'
            : 'text-slate-400 hover:text-white hover:bg-slate-800/80 font-medium'
        }`}
        title="Chuyển đổi góc nhìn 2D / 3D (Phím tắt: 3)"
      >
        <span className="text-[10px] font-extrabold font-mono">{is3DMode ? '3D' : '2D'}</span>
        <div className="absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
          Góc nhìn: <span className="text-cyan-300 font-bold">{is3DMode ? '3D Sa Bàn' : '2D Mặt Phẳng'}</span>
        </div>
      </button>

      {onPitchChange && (
        <>
          <div className="w-5 h-px bg-slate-800/80" />
          <div className="flex flex-col items-center gap-0.5">
            <button
              onClick={() => onPitchChange(Math.min(85, currentPitch + 15))}
              className="w-8 h-6 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition text-[9px] font-bold flex items-center justify-center"
              title="Tăng góc nghiêng nhìn ngang"
            >
              +Tilt
            </button>
            <span className="text-[8px] font-mono text-cyan-300 font-bold leading-none">{currentPitch}°</span>
            <button
              onClick={() => onPitchChange(Math.max(0, currentPitch - 15))}
              className="w-8 h-6 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition text-[9px] font-bold flex items-center justify-center"
              title="Giảm góc nghiêng nhìn từ trên cao"
            >
              -Tilt
            </button>
          </div>
        </>
      )}

      <div className="w-5 h-px bg-slate-800/80" />

      {/* Zoom Controls */}
      <div className="flex flex-col items-center gap-0.5">
        <button
          onClick={onZoomIn}
          className="w-8 h-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center"
          title="Phóng to (+)"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={onZoomOut}
          className="w-8 h-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center"
          title="Thu nhỏ (-)"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>

      {onToggleFullscreen && (
        <>
          <div className="w-5 h-px bg-slate-800/80" />
          <button
            onClick={onToggleFullscreen}
            className="w-8 h-7 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center relative group"
            title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-cyan-400" /> : <Maximize2 className="w-3.5 h-3.5 text-slate-400" />}
            <div className="absolute right-11 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
              Toàn màn hình (F)
            </div>
          </button>
        </>
      )}
    </div>
  );
});

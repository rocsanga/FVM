/**
 * src/components/map-hud/MapLiveTelemetryHUD.tsx
 * Cụm HUD Tần Số Cao Cô Lập (FPS, CameraCluster, ElevationHUD & Phím tắt điều hướng)
 *
 * Cô lập toàn bộ state thay đổi ở 60 FPS (di chuyển chuột, kéo/zoom camera, đếm FPS)
 * ra khỏi TerrainMapEngine để tránh re-render toàn bộ cây UI & 20 lớp bản đồ.
 */

import React, { useEffect, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { Gauge } from 'lucide-react';
import { ElevationHUD } from './ElevationHUD';
import { CameraCluster } from './CameraCluster';
import { useMapElevationHUD } from '../../map/hooks/useMapElevationHUD';
import { useMapNavigation } from '../../map/hooks/useMapNavigation';
import {
  GRAPHICS_QUALITY_PRESETS,
  type GraphicsQualityTier,
} from '../../config/graphicsQuality';

export interface MapLiveTelemetryHUDProps {
  map: MapLibreMap | null;
  isLoaded: boolean;
  showElevationHUD: boolean;
  onToggleElevationHUD: (show: boolean) => void;
  compactTimeline: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  exaggeration: number;
  onSyncExaggeration?: (val: number) => void;
  hideOnMobile?: boolean;
  graphicsQuality?: GraphicsQualityTier;
  onChangeGraphicsQuality?: (tier: GraphicsQualityTier) => void;
}

export const MapLiveTelemetryHUD: React.FC<MapLiveTelemetryHUDProps> = React.memo(({
  map,
  isLoaded,
  showElevationHUD,
  onToggleElevationHUD,
  compactTimeline,
  isFullscreen,
  onToggleFullscreen,
  exaggeration,
  hideOnMobile = false,
  graphicsQuality = 'high',
  onChangeGraphicsQuality,
}) => {
  const {
    is3DMode,
    currentPitch,
    currentBearing,
    currentZoom,
    resetNorth,
    toggle2D3D,
    zoomIn,
    zoomOut,
    setExaggeration,
  } = useMapNavigation(map, isLoaded);

  const {
    cursorCoords,
    cursorElevation,
    fps,
  } = useMapElevationHUD(map, isLoaded, showElevationHUD);

  // Đồng bộ mức phóng đại địa hình từ thanh trượt bên ngoài
  useEffect(() => {
    if (isLoaded && map) {
      setExaggeration(exaggeration);
    }
  }, [exaggeration, isLoaded, map, setExaggeration]);

  // Phím tắt bàn phím điều hướng nhanh
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA'].includes(tag)) return;
      if (e.key === 'n' || e.key === 'N') resetNorth();
      else if (e.key === '3') toggle2D3D();
      else if (e.key === '+' || e.key === '=') zoomIn();
      else if (e.key === '-' || e.key === '_') zoomOut();
      else if (e.key === 'f' || e.key === 'F') onToggleFullscreen();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [resetNorth, toggle2D3D, zoomIn, zoomOut, onToggleFullscreen]);

  const handlePitchChange = useCallback(
    (p: number) => map?.easeTo({ pitch: p, duration: 400 }),
    [map]
  );

  return (
    <>
      {/* Badge FPS & Bộ chọn chất lượng đồ họa (Cao / Vừa / Thấp) */}
      <div className="absolute top-4 right-4 z-20 hidden sm:flex items-center gap-2 glass-panel px-2.5 py-1.5 rounded-xl border-white/10 text-xs font-mono text-slate-300 shadow-md select-none pointer-events-auto">
        <div className="flex items-center gap-1.5">
          <Gauge className="w-3.5 h-3.5 text-emerald-400" />
          <span className="text-[11px] font-bold text-emerald-400 tabular-nums">{fps} FPS</span>
        </div>
        {onChangeGraphicsQuality && (
          <div className="flex items-center gap-0.5 pl-2 border-l border-white/15 font-sans">
            {(['high', 'medium', 'low'] as const).map((tier) => (
              <button
                key={tier}
                onClick={() => onChangeGraphicsQuality(tier)}
                title={GRAPHICS_QUALITY_PRESETS[tier].description}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                  graphicsQuality === tier
                    ? 'bg-cyan-600 text-white shadow'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/70'
                }`}
              >
                {GRAPHICS_QUALITY_PRESETS[tier].label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cụm Điều Khiển Camera Tác Chiến (La Bàn, Zoom, 2D/3D) & Thanh HUD Cao Độ */}
      <div className={hideOnMobile ? 'hidden sm:block' : undefined}>
        <CameraCluster
          currentBearing={currentBearing}
          currentPitch={currentPitch}
          currentZoom={currentZoom}
          is3DMode={is3DMode}
          onResetNorth={resetNorth}
          onToggle2D3D={toggle2D3D}
          onPitchChange={handlePitchChange}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          isFullscreen={isFullscreen}
          onToggleFullscreen={onToggleFullscreen}
        />

        {/* Thanh HUD Cao Độ DEM & Tọa Độ */}
        <ElevationHUD
          cursorCoords={cursorCoords}
          cursorElevation={cursorElevation}
          fps={fps}
          currentZoom={currentZoom}
          currentPitch={currentPitch}
          showHUD={showElevationHUD}
          onToggleHUD={onToggleElevationHUD}
          compact={compactTimeline}
        />
      </div>
    </>
  );
});

export default MapLiveTelemetryHUD;

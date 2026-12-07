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
      {/* Badge FPS góc trên phải */}
      <div className="absolute top-4 right-4 z-20 hidden sm:flex items-center gap-1.5 glass-panel px-3 py-1.5 rounded-xl border-white/10 text-xs font-mono text-slate-300 shadow-md select-none pointer-events-auto">
        <Gauge className="w-3.5 h-3.5 text-emerald-400" />
        <span className="text-[11px] font-bold text-emerald-400 tabular-nums">{fps} FPS</span>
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

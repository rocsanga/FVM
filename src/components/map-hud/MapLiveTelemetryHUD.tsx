/**
 * src/components/map-hud/MapLiveTelemetryHUD.tsx
 * Cụm HUD Tần Số Cao Cô Lập (FPS, CameraCluster, ElevationHUD & Phím tắt điều hướng)
 *
 * Tối ưu 0 React Re-render khi di chuột:
 * - Tọa độ con trỏ, cao độ DTM/DSM và số liệu FPS cập nhật trực tiếp qua DOM Ref.
 * - MapLiveTelemetryHUD & CameraCluster chỉ re-render khi camera (zoom/pitch/bearing) đổi.
 * - Tích hợp Rolling FPS Telemetry để điều phối Adaptive B-Spline & giữ vững 40–60 FPS.
 */

import React, { useEffect, useCallback, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { Gauge, EyeOff, Activity } from 'lucide-react';
import { CameraCluster } from './CameraCluster';
import { useMapNavigation } from '../../map/hooks/useMapNavigation';
import { ElevationService } from '../../data/repositories/DemRepository';
import { isPointInKhanhHoaNinhThuanRegion } from '../../map/controllers/khanhHoaBoundaryController';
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
  onRollingFpsSample?: (fps: number) => void;
}

const ELEVATION_BADGES = [
  { max: 20, label: 'Vùng Trũng / Hạ Lưu', cls: 'text-cyan-300 bg-cyan-950/60 border-cyan-700/50' },
  { max: 100, label: 'Đồng Bằng Ven Sông', cls: 'text-emerald-300 bg-emerald-950/60 border-emerald-700/50' },
  { max: 500, label: 'Gò Đồi Thấp', cls: 'text-amber-300 bg-amber-950/60 border-amber-700/50' },
  { max: Infinity, label: 'Vùng Núi Thượng Nguồn', cls: 'text-purple-300 bg-purple-950/60 border-purple-700/50' },
] as const;

function classifyElevationBadge(ele: number) {
  for (let i = 0; i < ELEVATION_BADGES.length; i++) {
    if (ele < ELEVATION_BADGES[i].max) return ELEVATION_BADGES[i];
  }
  return ELEVATION_BADGES[ELEVATION_BADGES.length - 1];
}

/**
 * Badge đo FPS dùng DOM Ref thuần (0 React re-render) + xuất metric kiểm chuẩn qua window.__FVM_PERF__
 */
const LiveFpsBadgeReadout: React.FC<{
  active: boolean;
  onRollingFpsSample?: (fps: number) => void;
}> = React.memo(({ active, onRollingFpsSample }) => {
  const fpsTextRef = useRef<HTMLSpanElement | null>(null);
  const onSampleRef = useRef(onRollingFpsSample);
  onSampleRef.current = onRollingFpsSample;

  useEffect(() => {
    if (!active || typeof window === 'undefined') return;

    let animId = 0;
    let frames = 0;
    let lastWindowStart = performance.now();
    let lastFrameTime = lastWindowStart;
    let isWarmup = true;
    const frameTimes: number[] = [];

    const perfStore = {
      currentFps: 60,
      minFps: 60,
      avgFps: 60,
      samples: [] as number[],
      maxFrameMs: 0,
      droppedFramesUnder30: 0,
      reset() {
        this.minFps = 60;
        this.avgFps = 60;
        this.samples = [];
        this.maxFrameMs = 0;
        this.droppedFramesUnder30 = 0;
        frameTimes.length = 0;
      },
    };
    (window as any).__FVM_PERF__ = perfStore;

    const tick = (now: number) => {
      if (document.hidden) {
        lastWindowStart = now;
        lastFrameTime = now;
        frames = 0;
        animId = requestAnimationFrame(tick);
        return;
      }

      const dt = now - lastFrameTime;
      lastFrameTime = now;
      if (!isWarmup && dt > 0 && dt < 2000) {
        if (dt > perfStore.maxFrameMs) perfStore.maxFrameMs = Math.round(dt * 10) / 10;
        frameTimes.push(dt);
        if (frameTimes.length > 300) frameTimes.shift();
      }

      frames++;
      const elapsed = now - lastWindowStart;
      if (elapsed >= 1000) {
        const calcFps = Math.min(60, Math.max(1, Math.round((frames * 1000) / elapsed)));
        if (isWarmup) {
          isWarmup = false;
        } else {
          perfStore.currentFps = calcFps;
          perfStore.samples.push(calcFps);
          if (perfStore.samples.length > 120) perfStore.samples.shift();
          if (calcFps < perfStore.minFps) perfStore.minFps = calcFps;
          if (calcFps < 30) perfStore.droppedFramesUnder30++;
          const sum = perfStore.samples.reduce((a, b) => a + b, 0);
          perfStore.avgFps = Math.round((sum / perfStore.samples.length) * 10) / 10;

          if (fpsTextRef.current) {
            fpsTextRef.current.textContent = `${calcFps} FPS`;
            fpsTextRef.current.style.color =
              calcFps >= 45 ? '#34d399' : calcFps >= 30 ? '#fbbf24' : '#f87171';
          }
          onSampleRef.current?.(calcFps);
        }
        frames = 0;
        lastWindowStart = now;
      }
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(animId);
    };
  }, [active]);

  return (
    <div className="flex items-center gap-1.5">
      <Gauge className="w-3.5 h-3.5 text-emerald-400" />
      <span
        ref={fpsTextRef}
        className="text-[11px] font-bold text-emerald-400 tabular-nums"
      >
        60 FPS
      </span>
    </div>
  );
});

/**
 * Thanh HUD Cao độ DEM & Tọa độ cập nhật trực tiếp qua DOM Ref (0 React re-render khi di chuột)
 */
const DirectElevationHUD: React.FC<{
  map: MapLibreMap | null;
  isLoaded: boolean;
  showHUD: boolean;
  onToggleHUD: (show: boolean) => void;
  compact: boolean;
  currentZoom: number;
  currentPitch: number;
}> = React.memo(({
  map,
  isLoaded,
  showHUD,
  onToggleHUD,
  compact,
  currentZoom,
  currentPitch,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const dtmRef = useRef<HTMLSpanElement | null>(null);
  const dsmRef = useRef<HTMLSpanElement | null>(null);
  const dtmWrapRef = useRef<HTMLDivElement | null>(null);
  const dsmWrapRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const coordsRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    if (!map || !isLoaded || !showHUD) return;

    let rafId: number | null = null;
    let pending: { lon: number; lat: number } | null = null;
    let lastUpdateMs = 0;
    let lastLon = -999;
    let lastLat = -999;
    let visibleInside = false;

    const hidePanel = () => {
      if (visibleInside && wrapperRef.current) {
        wrapperRef.current.style.display = 'none';
      }
      visibleInside = false;
      lastLon = -999;
      lastLat = -999;
    };

    const flushCursor = () => {
      rafId = null;
      if (map.isMoving() || map.isZooming()) return;
      const coords = pending;
      if (!coords) return;

      if (!isPointInKhanhHoaNinhThuanRegion(coords.lon, coords.lat)) {
        hidePanel();
        return;
      }

      const now = performance.now();
      if (now - lastUpdateMs < 95) return;
      if (
        visibleInside &&
        Math.abs(lastLon - coords.lon) < 0.00045 &&
        Math.abs(lastLat - coords.lat) < 0.00045
      ) {
        return;
      }
      lastUpdateMs = now;
      lastLon = coords.lon;
      lastLat = coords.lat;

      const elevService = ElevationService.getInstance();
      const result = elevService.lookup(coords.lon, coords.lat);

      if (!visibleInside && wrapperRef.current) {
        wrapperRef.current.style.display = '';
        visibleInside = true;
      }

      if (coordsRef.current) {
        coordsRef.current.textContent = `${coords.lat.toFixed(4)}°N, ${coords.lon.toFixed(4)}°E`;
      }

      if (result.isInside) {
        const dtmVal = Math.round(result.dtmElevation ?? result.elevation);
        const dsmVal = Math.round(result.dsmElevation ?? result.elevation);
        if (dtmRef.current) dtmRef.current.textContent = `~${dtmVal}m (±)`;
        if (dsmRef.current) dsmRef.current.textContent = `~${dsmVal}m`;

        const badge = classifyElevationBadge(result.elevation);
        if (badgeRef.current) {
          badgeRef.current.textContent = badge.label;
          badgeRef.current.className = `text-[9px] px-1.5 py-0.5 rounded font-medium border whitespace-nowrap ${badge.cls}`;
        }
        if (dtmWrapRef.current) {
          dtmWrapRef.current.title = `${badge.label} — FABDEM Bare-Earth DTM (CC BY-NC-SA 4.0, lưới ~247 m, độ bất định hạ mẫu ±1–9 m)`;
        }
        if (dsmWrapRef.current) {
          dsmWrapRef.current.title =
            result.canopyHeight && result.canopyHeight > 0.5
              ? `NASADEM Surface DSM: ~${dsmVal}m (Tán rừng/vật cản ΔZ: ~+${Math.round(result.canopyHeight)}m, n=${result.roughnessManningN ?? 0.035})`
              : 'NASADEM Surface DSM (Độ cao bề mặt gồm tán cây và công trình, lưới ~247 m)';
        }
      } else {
        if (dtmRef.current) dtmRef.current.textContent = '--m';
        if (dsmRef.current) dsmRef.current.textContent = '--m';
      }
    };

    const onMouseMove = (e: any) => {
      if (!e?.lngLat || map.isMoving() || map.isZooming()) return;
      pending = { lon: e.lngLat.lng, lat: e.lngLat.lat };
      if (rafId === null) {
        rafId = requestAnimationFrame(flushCursor);
      }
    };

    const onLeave = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      pending = null;
      hidePanel();
    };

    map.on('mousemove', onMouseMove);
    map.on('mouseleave', onLeave);
    map.on('mouseout', onLeave);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      map.off('mousemove', onMouseMove);
      map.off('mouseleave', onLeave);
      map.off('mouseout', onLeave);
    };
  }, [map, isLoaded, showHUD]);

  if (!showHUD) {
    return (
      <div className="absolute bottom-3 right-2.5 sm:right-4 z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
        <button
          onClick={() => onToggleHUD(true)}
          className="glass-hud-fast h-9 px-2.5 sm:px-3 rounded-lg border border-white/12 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 flex items-center gap-1.5 sm:gap-2 shadow-lg transition group"
          title="Hiện thanh HUD cao độ & tọa độ"
        >
          <Activity className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition" />
          <span className="sm:hidden">HUD</span>
          <span className="hidden sm:inline">Hiện HUD Cao Độ</span>
        </button>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      style={{ display: 'none' }}
      className="absolute bottom-3 right-2.5 sm:right-4 z-20 pointer-events-auto"
    >
      <div
        className={`glass-hud-fast w-fit max-w-[calc(100vw-9.5rem)] sm:max-w-[calc(100vw-2rem)] h-9 px-2 sm:px-3 rounded-lg border border-white/12 shadow-lg flex items-center select-none ${
          compact ? 'gap-1.5 sm:gap-2' : 'gap-1.5 sm:gap-2.5'
        }`}
      >
        <div className="flex items-center gap-1.5 shrink-0">
          {!compact && (
            <span className="text-[11px] text-slate-400 font-medium shrink-0 hidden xl:inline">
              Cao độ:
            </span>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            <div ref={dtmWrapRef} className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] text-cyan-400 font-bold uppercase shrink-0">DTM</span>
              <span ref={dtmRef} className="font-mono tabular-nums font-bold text-xs text-cyan-300">
                --m
              </span>
            </div>

            <span className="text-slate-600 shrink-0 text-xs">/</span>

            <div ref={dsmWrapRef} className="flex items-center gap-1 shrink-0">
              <span className="text-[10px] text-emerald-400 font-bold uppercase shrink-0">DSM</span>
              <span ref={dsmRef} className="font-mono tabular-nums font-semibold text-xs text-emerald-300">
                --m
              </span>
            </div>

            {!compact && (
              <div className="hidden xl:flex items-center justify-center ml-0.5">
                <span
                  ref={badgeRef}
                  className="text-[9px] px-1.5 py-0.5 rounded font-medium border whitespace-nowrap text-slate-500 bg-slate-900/40 border-slate-800/60"
                >
                  Chờ Vị Trí
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0 hidden sm:block" />
        <div className="shrink-0 text-[11px] font-mono tabular-nums text-slate-300 hidden sm:flex items-center whitespace-nowrap">
          <span ref={coordsRef}>---</span>
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0 hidden md:block" />
        <div className="shrink-0 text-[11px] font-mono text-slate-400 hidden md:flex items-center gap-1 whitespace-nowrap">
          <span>
            z<span className="text-cyan-300 font-bold tabular-nums">{currentZoom.toFixed(1)}</span>
          </span>
          <span>·</span>
          <span>
            <span className="text-cyan-300 font-bold tabular-nums">{Math.round(currentPitch)}°</span>
            {!compact && <span className="hidden xl:inline"> nghiêng</span>}
          </span>
        </div>

        <div className="h-4 w-px bg-white/10 shrink-0" />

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
  onRollingFpsSample,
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
      <div className="absolute top-4 right-4 z-20 hidden sm:flex items-center gap-2 glass-hud-fast px-2.5 py-1.5 rounded-xl border-white/10 text-xs font-mono text-slate-300 shadow-md select-none pointer-events-auto">
        <LiveFpsBadgeReadout active={isLoaded} onRollingFpsSample={onRollingFpsSample} />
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

        {/* Thanh HUD Cao Độ DEM & Tọa Độ (DOM Ref trực tiếp, 0 re-render) */}
        <DirectElevationHUD
          map={map}
          isLoaded={isLoaded}
          showHUD={showElevationHUD}
          onToggleHUD={onToggleElevationHUD}
          compact={compactTimeline}
          currentZoom={currentZoom}
          currentPitch={currentPitch}
        />
      </div>
    </>
  );
});

export default MapLiveTelemetryHUD;

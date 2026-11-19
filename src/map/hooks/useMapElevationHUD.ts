/**
 * src/map/hooks/useMapElevationHUD.ts
 * Hook Tương Tác Chuột & Tra Cứu Cao Độ / Độ Dốc Tức Thời DEM FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine) - Throttled RAF < 0.01ms query time
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { ElevationService, type ElevationLookupResult } from '../../data/repositories/DemRepository';

export interface UseMapElevationHUDResult {
  cursorCoords: { lon: number; lat: number } | null;
  cursorElevation: ElevationLookupResult | null;
  fps: number;
  showElevationHUD: boolean;
  setShowElevationHUD: (show: boolean) => void;
}

export function useMapElevationHUD(
  map: MapLibreMap | null,
  isMapLoaded: boolean
): UseMapElevationHUDResult {
  const [cursorCoords, setCursorCoords] = useState<{ lon: number; lat: number } | null>(null);
  const [cursorElevation, setCursorElevation] = useState<ElevationLookupResult | null>(null);
  const [showElevationHUD, setShowElevationHUD] = useState<boolean>(true);
  const [fps, setFps] = useState<number>(60);

  const rafCursorRef = useRef<number | null>(null);
  const fpsFrameCount = useRef<number>(0);
  const fpsLastTime = useRef<number>(performance.now());
  const pendingCoordsRef = useRef<{ lon: number; lat: number } | null>(null);

  // Vòng lặp đo FPS thời gian thực (cập nhật 1 giây/lần để tránh re-render thừa)
  useEffect(() => {
    let animId: number;
    const updateFps = () => {
      fpsFrameCount.current++;
      const now = performance.now();
      if (now - fpsLastTime.current >= 1000) {
        const calculatedFps = Math.round((fpsFrameCount.current * 1000) / (now - fpsLastTime.current));
        setFps(Math.min(60, Math.max(1, calculatedFps)));
        fpsFrameCount.current = 0;
        fpsLastTime.current = now;
      }
      animId = requestAnimationFrame(updateFps);
    };
    animId = requestAnimationFrame(updateFps);

    return () => {
      cancelAnimationFrame(animId);
      if (rafCursorRef.current !== null) {
        cancelAnimationFrame(rafCursorRef.current);
      }
    };
  }, []);

  // Xử lý sự kiện chuột với RAF throttle
  const handleMouseMove = useCallback((e: any) => {
    if (!e.lngLat) return;
    pendingCoordsRef.current = { lon: e.lngLat.lng, lat: e.lngLat.lat };

    if (rafCursorRef.current === null) {
      rafCursorRef.current = requestAnimationFrame(() => {
        rafCursorRef.current = null;
        const coords = pendingCoordsRef.current;
        if (!coords) return;

        setCursorCoords(coords);
        const elevService = ElevationService.getInstance();
        const result = elevService.lookup(coords.lon, coords.lat);
        setCursorElevation(result);
      });
    }
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (rafCursorRef.current !== null) {
      cancelAnimationFrame(rafCursorRef.current);
      rafCursorRef.current = null;
    }
    setCursorCoords(null);
    setCursorElevation(null);
  }, []);

  useEffect(() => {
    if (!map || !isMapLoaded) return;

    map.on('mousemove', handleMouseMove);
    map.on('mouseleave', handleMouseLeave);

    return () => {
      map.off('mousemove', handleMouseMove);
      map.off('mouseleave', handleMouseLeave);
    };
  }, [map, isMapLoaded, handleMouseMove, handleMouseLeave]);

  return {
    cursorCoords,
    cursorElevation,
    fps,
    showElevationHUD,
    setShowElevationHUD,
  };
}

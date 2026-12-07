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
  isMapLoaded: boolean,
  externalShowHUD?: boolean
): UseMapElevationHUDResult {
  const [cursorCoords, setCursorCoords] = useState<{ lon: number; lat: number } | null>(null);
  const [cursorElevation, setCursorElevation] = useState<ElevationLookupResult | null>(null);
  const [internalShowHUD, setInternalShowHUD] = useState<boolean>(true);
  const showElevationHUD = externalShowHUD !== undefined ? externalShowHUD : internalShowHUD;
  const setShowElevationHUD = setInternalShowHUD;
  const [fps, setFps] = useState<number>(60);

  const rafCursorRef = useRef<number | null>(null);
  const fpsFrameCount = useRef<number>(0);
  const fpsLastTime = useRef<number>(performance.now());
  const pendingCoordsRef = useRef<{ lon: number; lat: number } | null>(null);

  const lastCoordsRef = useRef<{ lon: number; lat: number } | null>(null);

  // Vòng lặp đo FPS thời gian thực (chỉ chạy khi HUD đang hiển thị, tránh tiêu hao CPU nền)
  useEffect(() => {
    if (!showElevationHUD) return;

    let animId: number;
    let isWarmup = true;
    const updateFps = () => {
      fpsFrameCount.current++;
      const now = performance.now();
      if (now - fpsLastTime.current >= 1000) {
        const calculatedFps = Math.min(60, Math.max(1, Math.round((fpsFrameCount.current * 1000) / (now - fpsLastTime.current))));
        if (isWarmup) {
          isWarmup = false;
        } else {
          setFps((prev) => (Math.abs(prev - calculatedFps) >= 2 ? calculatedFps : prev));
        }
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
        rafCursorRef.current = null;
      }
    };
  }, [showElevationHUD]);

  // Xử lý sự kiện chuột với RAF throttle, lọc vi sai tọa độ & tạm dừng khi đang zoom/kéo bản đồ
  const handleMouseMove = useCallback((e: any) => {
    if (!e.lngLat || !showElevationHUD) return;
    if (map && (map.isMoving() || map.isZooming())) return;
    pendingCoordsRef.current = { lon: e.lngLat.lng, lat: e.lngLat.lat };

    if (rafCursorRef.current === null) {
      rafCursorRef.current = requestAnimationFrame(() => {
        rafCursorRef.current = null;
        if (map && (map.isMoving() || map.isZooming())) return;
        const coords = pendingCoordsRef.current;
        if (!coords) return;

        // Chỉ cập nhật khi khoảng cách dịch chuyển đủ ý nghĩa (~30m) để giảm thiểu re-render
        if (
          lastCoordsRef.current &&
          Math.abs(lastCoordsRef.current.lon - coords.lon) < 0.0003 &&
          Math.abs(lastCoordsRef.current.lat - coords.lat) < 0.0003
        ) {
          return;
        }
        lastCoordsRef.current = coords;

        setCursorCoords(coords);
        const elevService = ElevationService.getInstance();
        const result = elevService.lookup(coords.lon, coords.lat);
        setCursorElevation(result);
      });
    }
  }, [map, showElevationHUD]);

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

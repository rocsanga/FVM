/**
 * src/map/hooks/useMapElevationHUD.ts
 * Hook Tương Tác Chuột & Tra Cứu Cao Độ / Độ Dốc Tức Thời DEM FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine) - Throttled RAF < 0.01ms query time
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { ElevationService, type ElevationLookupResult } from '../../data/repositories/DemRepository';
import { isPointInKhanhHoaNinhThuanRegion } from '../controllers/khanhHoaBoundaryController';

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
  const wasInsideRegionRef = useRef<boolean>(false);
  const lastHudUpdateMsRef = useRef<number>(0);

  const clearCursorTelemetry = useCallback(() => {
    if (rafCursorRef.current !== null) {
      cancelAnimationFrame(rafCursorRef.current);
      rafCursorRef.current = null;
    }
    pendingCoordsRef.current = null;
    lastCoordsRef.current = null;
    wasInsideRegionRef.current = false;
    setCursorCoords((prev) => (prev !== null ? null : prev));
    setCursorElevation((prev) => (prev !== null ? null : prev));
  }, []);

  // Vòng lặp đo FPS thời gian thực (chỉ chạy khi HUD đang hiển thị, tránh tiêu hao CPU nền)
  useEffect(() => {
    if (!showElevationHUD) {
      clearCursorTelemetry();
      return;
    }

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
  }, [showElevationHUD, clearCursorTelemetry]);

  // Xử lý sự kiện chuột với RAF throttle, rào cản ranh giới Khánh Hòa - Ninh Thuận & lọc vi sai tọa độ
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

        // Rào cản vùng biển & ngoài khu vực Khánh Hòa - Ninh Thuận: không tra cứu DEM, ẩn hiển thị
        if (!isPointInKhanhHoaNinhThuanRegion(coords.lon, coords.lat)) {
          if (wasInsideRegionRef.current) {
            wasInsideRegionRef.current = false;
            lastCoordsRef.current = null;
            setCursorCoords(null);
            setCursorElevation(null);
          }
          return;
        }

        // Chỉ cập nhật tối đa ~20Hz (50ms) và khi dịch chuyển >= ~30m để di chuột mượt 60 FPS
        const now = performance.now();
        if (now - lastHudUpdateMsRef.current < 48) {
          return;
        }
        if (
          wasInsideRegionRef.current &&
          lastCoordsRef.current &&
          Math.abs(lastCoordsRef.current.lon - coords.lon) < 0.0003 &&
          Math.abs(lastCoordsRef.current.lat - coords.lat) < 0.0003
        ) {
          return;
        }
        lastHudUpdateMsRef.current = now;
        wasInsideRegionRef.current = true;
        lastCoordsRef.current = coords;

        setCursorCoords(coords);
        const elevService = ElevationService.getInstance();
        const result = elevService.lookup(coords.lon, coords.lat);
        setCursorElevation(result.isInside ? result : null);
      });
    }
  }, [map, showElevationHUD]);

  useEffect(() => {
    if (!map || !isMapLoaded) return;

    map.on('mousemove', handleMouseMove);
    map.on('mouseleave', clearCursorTelemetry);
    map.on('mouseout', clearCursorTelemetry);

    return () => {
      map.off('mousemove', handleMouseMove);
      map.off('mouseleave', clearCursorTelemetry);
      map.off('mouseout', clearCursorTelemetry);
    };
  }, [map, isMapLoaded, handleMouseMove, clearCursorTelemetry]);

  return {
    cursorCoords,
    cursorElevation,
    fps,
    showElevationHUD,
    setShowElevationHUD,
  };
}

/**
 * src/map/hooks/useMapNavigation.ts
 * Hook Điều Hướng Camera 3D, Chuyển Đổi 2D/3D & Phóng Đại Địa Hình DEM FVM 3D
 * Tầng Hiển Thị 3D (3D Map Engine)
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { clampMapZoom } from '../controllers/basemapController';

export interface UseMapNavigationResult {
  is3DMode: boolean;
  currentPitch: number;
  currentBearing: number;
  currentZoom: number;
  exaggeration: number;
  flyTo: (coords: [number, number], zoom?: number, pitch?: number, bearing?: number) => void;
  resetNorth: () => void;
  toggle2D3D: () => void;
  zoomIn: () => void;
  zoomOut: () => void;
  setExaggeration: (exaggeration: number) => void;
}

export const DEFAULT_CAMERA = {
  CENTER: [108.99, 12.00] as [number, number],
  ZOOM: 8.6,
  PITCH: 62,
  BEARING: -15,
};

// Tính khoảng cách Haversine giữa 2 tọa độ [lon, lat] (đơn vị: km)
function haversineKm(a: [number, number], b: [number, number]): number {
  const R = 6371;
  const dLat = ((b[1] - a[1]) * Math.PI) / 180;
  const dLon = ((b[0] - a[0]) * Math.PI) / 180;
  const lat1 = (a[1] * Math.PI) / 180;
  const lat2 = (b[1] * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export function useMapNavigation(
  map: MapLibreMap | null,
  isMapLoaded: boolean
): UseMapNavigationResult {
  const [is3DMode, setIs3DMode] = useState<boolean>(true);
  const [currentPitch, setCurrentPitch] = useState<number>(DEFAULT_CAMERA.PITCH);
  const [currentBearing, setCurrentBearing] = useState<number>(DEFAULT_CAMERA.BEARING);
  const [currentZoom, setCurrentZoom] = useState<number>(DEFAULT_CAMERA.ZOOM);
  const [exaggeration, setExaggerationState] = useState<number>(1.5);

  const cameraRafRef = useRef<number | null>(null);
  const lastCameraSyncMsRef = useRef<number>(0);

  // Lắng nghe cập nhật camera với RAF + 120ms throttle (flush ngay khi moveend)
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const flushCameraState = () => {
      const newPitch = Math.round(map.getPitch());
      const newBearing = Math.round(map.getBearing());
      const newZoom = parseFloat(map.getZoom().toFixed(1));
      setCurrentPitch((prev) => (prev !== newPitch ? newPitch : prev));
      setCurrentBearing((prev) => (prev !== newBearing ? newBearing : prev));
      setCurrentZoom((prev) => (prev !== newZoom ? newZoom : prev));
    };

    const syncCamera = () => {
      if (cameraRafRef.current !== null) return;
      cameraRafRef.current = requestAnimationFrame(() => {
        cameraRafRef.current = null;
        if (!map) return;
        const now = performance.now();
        if (now - lastCameraSyncMsRef.current < 120) return;
        lastCameraSyncMsRef.current = now;
        flushCameraState();
      });
    };

    const onMoveEnd = () => {
      lastCameraSyncMsRef.current = performance.now();
      flushCameraState();
    };

    map.on('move', syncCamera);
    map.on('pitch', syncCamera);
    map.on('rotate', syncCamera);
    map.on('zoom', syncCamera);
    map.on('moveend', onMoveEnd);

    return () => {
      if (cameraRafRef.current !== null) {
        cancelAnimationFrame(cameraRafRef.current);
        cameraRafRef.current = null;
      }
      map.off('move', syncCamera);
      map.off('pitch', syncCamera);
      map.off('rotate', syncCamera);
      map.off('zoom', syncCamera);
      map.off('moveend', onMoveEnd);
    };
  }, [map, isMapLoaded]);

  // Bay tới vị trí tọa độ (kẹp zoom trong ngưỡng [MIN, MAX])
  const flyTo = useCallback(
    (coords: [number, number], zoom = 12.8, pitch = 68, bearing = -15) => {
      if (!map) return;
      const current = map.getCenter();
      const dist = haversineKm([current.lng, current.lat], coords);
      // ~100ms/km → 100km ≈ 10s | tối thiểu 2000ms, tối đa 10000ms
      const duration = Math.min(10000, Math.max(2000, Math.round(dist * 100)));
      map.flyTo({
        center: coords,
        zoom: clampMapZoom(zoom),
        pitch,
        bearing,
        duration,
        curve: 1.3,    // Zoom-out vừa phải khi bay xa, giảm lag render tile
        essential: true,
      });
    },
    [map]
  );

  // Xoay về hướng Bắc
  const resetNorth = useCallback(() => {
    if (!map) return;
    map.easeTo({
      bearing: 0,
      pitch: is3DMode ? 55 : 0,
      duration: 1000,
    });
  }, [map, is3DMode]);

  // Chuyển đổi qua lại giữa 2D (Nhìn thẳng xuống 0°) và 3D (Nghiêng 62°)
  const toggle2D3D = useCallback(() => {
    if (!map) return;
    const next3D = !is3DMode;
    setIs3DMode(next3D);

    if (next3D) {
      map.easeTo({
        pitch: 62,
        bearing: -15,
        duration: 1200,
      });
      try {
        map.setTerrain({ source: 'terrain-source', exaggeration });
      } catch (err) {
        console.warn('Lỗi bật Terrain 3D:', err);
      }
    } else {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 1200,
      });
      try {
        map.setTerrain(null as any);
      } catch (err) {
        console.warn('Lỗi tắt Terrain 2D:', err);
      }
    }
  }, [map, is3DMode, exaggeration]);

  // Phóng to (dừng tại MAX)
  const zoomIn = useCallback(() => {
    if (!map) return;
    const nextZoom = clampMapZoom(map.getZoom() + 0.8);
    if (nextZoom <= map.getZoom() + 0.01) return;
    map.easeTo({ zoom: nextZoom, duration: 500 });
  }, [map]);

  // Thu nhỏ (dừng tại MIN)
  const zoomOut = useCallback(() => {
    if (!map) return;
    const nextZoom = clampMapZoom(map.getZoom() - 0.8);
    if (nextZoom >= map.getZoom() - 0.01) return;
    map.easeTo({ zoom: nextZoom, duration: 500 });
  }, [map]);

  // Điều chỉnh độ phóng đại địa hình
  const setExaggeration = useCallback(
    (val: number) => {
      setExaggerationState(val);
      if (!map) return;
      try {
        if (is3DMode) {
          map.setTerrain({ source: 'terrain-source', exaggeration: val });
        }
      } catch (err) {
        console.warn('Lỗi cập nhật Exaggeration:', err);
      }
    },
    [map, is3DMode]
  );

  return {
    is3DMode,
    currentPitch,
    currentBearing,
    currentZoom,
    exaggeration,
    flyTo,
    resetNorth,
    toggle2D3D,
    zoomIn,
    zoomOut,
    setExaggeration,
  };
}

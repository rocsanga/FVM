/**
 * src/components/map-engine/useBasemapSchedule.ts
 * Custom Hook quản lý 3 chế độ bản đồ nền (Zero-Reload) & lịch xoay vòng 4 nguồn ảnh vệ tinh chuẩn TOS mỗi 5 giờ.
 */

import { useState, useRef, useCallback, useEffect, type MutableRefObject } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { HillshadeSettings } from '../HillshadeTerrainLayer';
import { appStore } from '../../store/useAppStore';
import {
  type BasemapMode,
  type SatelliteProviderId,
  applyBasemapModeToMap,
  applySatelliteProviderToMap,
  getNextSatelliteProvider,
  getMsUntilNextBasemapSwitch,
  resolveSatelliteScheduleState,
  saveSatelliteScheduleState,
} from '../../map/controllers/basemapController';

export function useBasemapSchedule(
  mapRef: MutableRefObject<MapLibreMap | null>,
  isLoaded: boolean,
  hillshadeSettingsRef: MutableRefObject<HillshadeSettings>
) {
  const initialScheduleRef = useRef(resolveSatelliteScheduleState());
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('satellite');
  const [satelliteProvider, setSatelliteProvider] = useState<SatelliteProviderId>(
    initialScheduleRef.current.providerId
  );
  const [autoRotateSatellite, setAutoRotateSatellite] = useState<boolean>(
    initialScheduleRef.current.autoRotate
  );
  const [lastSatelliteChangedAt, setLastSatelliteChangedAt] = useState<number>(
    initialScheduleRef.current.lastChangedAt
  );

  const basemapModeRef = useRef<BasemapMode>(basemapMode);
  basemapModeRef.current = basemapMode;
  const satelliteProviderRef = useRef<SatelliteProviderId>(satelliteProvider);
  satelliteProviderRef.current = satelliteProvider;

  const switchBasemap = useCallback(
    (newMode: BasemapMode) => {
      setBasemapMode(newMode);
      appStore.setBasemapMode(newMode);
      if (!mapRef.current || !isLoaded) return;
      applyBasemapModeToMap(mapRef.current, newMode, hillshadeSettingsRef.current);
    },
    [mapRef, isLoaded, hillshadeSettingsRef]
  );

  const switchSatelliteProvider = useCallback(
    (nextProvider: SatelliteProviderId) => {
      const now = Date.now();
      setSatelliteProvider(nextProvider);
      setLastSatelliteChangedAt(now);
      saveSatelliteScheduleState({
        providerId: nextProvider,
        lastChangedAt: now,
        autoRotate: autoRotateSatellite,
      });
      if (basemapModeRef.current !== 'satellite') {
        setBasemapMode('satellite');
        appStore.setBasemapMode('satellite');
        if (mapRef.current && isLoaded) {
          applyBasemapModeToMap(mapRef.current, 'satellite', hillshadeSettingsRef.current);
        }
      }
      if (mapRef.current && isLoaded) {
        applySatelliteProviderToMap(mapRef.current, nextProvider);
      }
    },
    [mapRef, isLoaded, autoRotateSatellite, hillshadeSettingsRef]
  );

  useEffect(() => {
    if (!autoRotateSatellite) return;

    const delayMs = getMsUntilNextBasemapSwitch(lastSatelliteChangedAt);
    const timer = window.setTimeout(() => {
      const now = Date.now();
      const nextProvider = getNextSatelliteProvider(satelliteProviderRef.current);
      setSatelliteProvider(nextProvider);
      setLastSatelliteChangedAt(now);
      saveSatelliteScheduleState({
        providerId: nextProvider,
        lastChangedAt: now,
        autoRotate: true,
      });
      if (mapRef.current && isLoaded) {
        applySatelliteProviderToMap(mapRef.current, nextProvider);
      }
    }, delayMs);

    return () => window.clearTimeout(timer);
  }, [autoRotateSatellite, lastSatelliteChangedAt, isLoaded, mapRef]);

  const toggleAutoRotateSatellite = useCallback(() => {
    setAutoRotateSatellite((prev) => {
      const next = !prev;
      const now = Date.now();
      setLastSatelliteChangedAt(now);
      saveSatelliteScheduleState({
        providerId: satelliteProviderRef.current,
        lastChangedAt: now,
        autoRotate: next,
      });
      return next;
    });
  }, []);

  return {
    basemapMode,
    basemapModeRef,
    satelliteProvider,
    satelliteProviderRef,
    autoRotateSatellite,
    lastSatelliteChangedAt,
    switchBasemap,
    switchSatelliteProvider,
    toggleAutoRotateSatellite,
  };
}

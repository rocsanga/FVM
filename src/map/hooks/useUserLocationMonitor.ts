/**
 * src/map/hooks/useUserLocationMonitor.ts
 * Custom Hook quản lý lựa chọn định vị của người dùng (Có/Không khi mở web),
 * định vị GPS chính xác cao / Ghim thủ công, quét ngập 8 hướng & Mưa - Gió tại điểm.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  createUserLocationPoint,
  getFlyZoomForUserLocation,
  requestBrowserGeolocation,
} from '../../data/loaders/userLocationLoader';
import { WeatherApiLoader } from '../../data/loaders/weatherApiLoader';
import {
  hydroFloodSpreadEngine,
  type FloodScenarioParams,
} from '../../services/hydroFloodSpreadEngine';
import { UserLocationController } from '../controllers/userLocationController';
import { appStore } from '../../store/useAppStore';
import {
  ENABLE_USER_LOCATION_FEATURE,
  type InspectionRadiusMeters,
  type NearbyFloodSummary,
  type PointWeatherWindSummary,
  type UserLocationConsent,
  type UserLocationPoint,
  type UserLocationStatus,
} from '../../types/location.types';

export interface UseUserLocationMonitorOptions {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  timelineHour: number;
  whatIfScenario: FloodScenarioParams;
  flyTo: (coords: [number, number], zoom?: number, pitch?: number, bearing?: number) => void;
}

export function useUserLocationMonitor({
  map,
  isMapLoaded,
  timelineHour,
  whatIfScenario,
  flyTo,
}: UseUserLocationMonitorOptions) {
  const [consent, setConsent] = useState<UserLocationConsent>('pending');
  const [userLocation, setUserLocation] = useState<UserLocationPoint | null>(null);
  const [status, setStatus] = useState<UserLocationStatus>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [radiusMeters, setRadiusMeters] = useState<InspectionRadiusMeters>(1000);
  const [floodSummary, setFloodSummary] = useState<NearbyFloodSummary | null>(null);
  const [weather, setWeather] = useState<PointWeatherWindSummary | null>(null);
  const [weatherLoading, setWeatherLoading] = useState<boolean>(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState<boolean>(false);
  const [isPinningMode, setIsPinningMode] = useState<boolean>(false);
  const [hydroReadyToken, setHydroReadyToken] = useState<number>(0);

  const weatherReqSeqRef = useRef<number>(0);
  const flyToUserRef = useRef<() => void>(() => {});
  const gpsReqSeqRef = useRef<number>(0);

  // 1. Bảo đảm đánh dấu khi HydroFloodSpreadEngine hoàn tất nạp raster để quét ngập quanh điểm đứng
  useEffect(() => {
    if (hydroFloodSpreadEngine.isLoaded()) {
      setHydroReadyToken((t) => t + 1);
      return;
    }
    let cancelled = false;
    hydroFloodSpreadEngine
      .ensureLoaded()
      .then(() => {
        if (!cancelled) setHydroReadyToken((t) => t + 1);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Quét lượng nước ngập lụt xung quanh mỗi khi vị trí / bán kính / Timeline / kịch bản thay đổi
  useEffect(() => {
    if (consent !== 'accepted' || !userLocation) {
      setFloodSummary(null);
      appStore.setUserFloodSummary(null);
      return;
    }

    const summary = hydroFloodSpreadEngine.scanFloodAroundPoint(
      userLocation.lon,
      userLocation.lat,
      radiusMeters,
      timelineHour,
      whatIfScenario
    );
    setFloodSummary(summary);
    appStore.setUserFloodSummary(summary);
  }, [consent, userLocation, radiusMeters, timelineHour, whatIfScenario, hydroReadyToken]);

  // 3. Nạp Mưa & Gió trực tiếp tại điểm đứng qua Open-Meteo
  const refreshPointWeather = useCallback(async (loc: UserLocationPoint | null) => {
    if (!loc) return;
    const reqId = ++weatherReqSeqRef.current;
    setWeatherLoading(true);
    try {
      const data = await WeatherApiLoader.fetchPointRainWind(loc.lat, loc.lon);
      if (reqId !== weatherReqSeqRef.current) return;
      setWeather(data);
      appStore.setUserPointWeather(data);
    } finally {
      if (reqId === weatherReqSeqRef.current) {
        setWeatherLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (consent !== 'accepted' || !userLocation) {
      setWeather(null);
      appStore.setUserPointWeather(null);
      return;
    }
    refreshPointWeather(userLocation);
  }, [consent, userLocation, refreshPointWeather]);

  const flyToLocation = useCallback(
    (loc: UserLocationPoint | null) => {
      if (!loc) return;
      const targetZoom = getFlyZoomForUserLocation(loc);
      const bearing =
        floodSummary?.around.nearestFloodBearingDeg !== null &&
        floodSummary?.around.nearestFloodBearingDeg !== undefined
          ? floodSummary.around.nearestFloodBearingDeg
          : -15;
      flyTo([loc.lon, loc.lat], targetZoom, 65, bearing);
      setIsInspectorOpen(true);
    },
    [flyTo, floodSummary]
  );
  flyToUserRef.current = () => flyToLocation(userLocation);

  // 4. Người dùng chọn "Có" (Bật vị trí): lấy GPS chính xác và CHỈ gắn chấm + hiện HUD để người dùng tự chọn xem (không tự bung bảng chi tiết)
  const acceptLocationConsent = useCallback(async () => {
    if (!ENABLE_USER_LOCATION_FEATURE) return;
    const reqId = ++gpsReqSeqRef.current;
    setConsent('accepted');
    setStatus('locating');
    setErrorMessage(null);
    appStore.setUserLocationConsent('accepted');
    appStore.setUserLocationStatus('locating', null);

    try {
      const gpsLoc = await requestBrowserGeolocation();
      if (reqId !== gpsReqSeqRef.current) return;
      setUserLocation(gpsLoc);
      setStatus('ready');
      setIsPinningMode(false);
      // Không tự động setIsInspectorOpen(true) hay flyTo ở đây -> để người dùng chủ động bấm xem
      appStore.setUserLocation(gpsLoc, 'ready', null);
      appStore.setPinningUserLocation(false);
    } catch (err: any) {
      if (reqId !== gpsReqSeqRef.current) return;
      const msg = err?.message || 'Không thể lấy vị trí GPS từ trình duyệt.';
      const nextStatus: UserLocationStatus = err?.code === 'permission_denied' ? 'denied' : 'unavailable';
      setStatus(nextStatus);
      setErrorMessage(msg);
      appStore.setUserLocationStatus(nextStatus, msg);
    }
  }, []);

  // 5. Người dùng chọn "Không": ẩn toàn bộ HUD vị trí & xóa dấu chấm
  const declineLocationConsent = useCallback(() => {
    gpsReqSeqRef.current++;
    setConsent('declined');
    setUserLocation(null);
    setFloodSummary(null);
    setWeather(null);
    setStatus('idle');
    setErrorMessage(null);
    setIsInspectorOpen(false);
    setIsPinningMode(false);
    appStore.setUserLocationConsent('declined');
    appStore.setUserLocation(null, 'idle', null);
    appStore.setUserFloodSummary(null);
    appStore.setUserPointWeather(null);
    appStore.setPinningUserLocation(false);
  }, []);

  // 6. Chủ động làm mới GPS và bay tới sát vị trí (khi người dùng bấm nút trong thẻ chi tiết)
  const requestGpsAndFly = useCallback(async () => {
    if (!ENABLE_USER_LOCATION_FEATURE) return;
    const reqId = ++gpsReqSeqRef.current;
    setConsent('accepted');
    setStatus('locating');
    setErrorMessage(null);
    appStore.setUserLocationConsent('accepted');
    appStore.setUserLocationStatus('locating', null);

    try {
      const gpsLoc = await requestBrowserGeolocation();
      if (reqId !== gpsReqSeqRef.current) return;
      setUserLocation(gpsLoc);
      setStatus('ready');
      setIsPinningMode(false);
      appStore.setUserLocation(gpsLoc, 'ready', null);
      appStore.setPinningUserLocation(false);
      flyToLocation(gpsLoc);
    } catch (err: any) {
      if (reqId !== gpsReqSeqRef.current) return;
      const msg = err?.message || 'Không thể cập nhật vị trí GPS từ trình duyệt.';
      const nextStatus: UserLocationStatus = err?.code === 'permission_denied' ? 'denied' : 'unavailable';
      setStatus(userLocation ? 'ready' : nextStatus);
      setErrorMessage(msg);
      appStore.setUserLocationStatus(userLocation ? 'ready' : nextStatus, msg);
    }
  }, [flyToLocation, userLocation]);

  // Bấm nút định vị trên CameraCluster / chip thanh công cụ -> bay tới gần & mở thẻ xem
  const locateAndFlyToUser = useCallback(async () => {
    if (!ENABLE_USER_LOCATION_FEATURE || consent !== 'accepted') return;
    if (userLocation) {
      flyToLocation(userLocation);
      return;
    }
    await requestGpsAndFly();
  }, [consent, userLocation, flyToLocation, requestGpsAndFly]);

  // 7. Đăng ký MapLibre layers cho dấu chấm 3D & bắt sự kiện click dấu chấm (khi tính năng định vị được bật)
  useEffect(() => {
    if (!map || !isMapLoaded || !ENABLE_USER_LOCATION_FEATURE) return;

    const handleDotClick = () => {
      setIsInspectorOpen(true);
      flyToUserRef.current();
    };

    const setup = () => {
      UserLocationController.setupLayers(map, { onDotClick: handleDotClick });
      UserLocationController.updateData(map, {
        location: userLocation,
        visible: consent === 'accepted' && userLocation !== null,
        radiusMeters,
        floodSummary,
        weather,
      });
    };

    setup();
    map.on('style.load', setup);
    const onIdle = () => UserLocationController.ensureLayerOrdering(map);
    map.once('idle', onIdle);

    return () => {
      map.off('style.load', setup);
      map.off('idle', onIdle);
      UserLocationController.cleanup(map);
    };
  }, [map, isMapLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // 8. Đồng bộ dữ liệu mới lên bản đồ 3D mà không dựng lại layer hay re-bind event
  useEffect(() => {
    if (!map || !isMapLoaded || !ENABLE_USER_LOCATION_FEATURE) return;
    UserLocationController.updateData(map, {
      location: userLocation,
      visible: consent === 'accepted' && userLocation !== null,
      radiusMeters,
      floodSummary,
      weather,
    });
  }, [map, isMapLoaded, consent, userLocation, radiusMeters, floodSummary, weather]);

  // 9. Chế độ ghim thủ công trực tiếp trên bản đồ 3D
  useEffect(() => {
    if (!map || !isMapLoaded || !isPinningMode || consent !== 'accepted' || !ENABLE_USER_LOCATION_FEATURE) return;

    const canvas = map.getCanvas();
    const prevCursor = canvas.style.cursor;
    canvas.style.cursor = 'crosshair';

    const handleMapClick = (e: maplibregl.MapMouseEvent) => {
      const manualLoc = createUserLocationPoint({
        lon: e.lngLat.lng,
        lat: e.lngLat.lat,
        source: 'manual',
        accuracyMeters: 5,
        label: 'Vị trí đã ghim trên bản đồ 3D',
      });
      setUserLocation(manualLoc);
      setStatus('ready');
      setErrorMessage(null);
      setIsPinningMode(false);
      setIsInspectorOpen(true);
      appStore.setUserLocation(manualLoc, 'ready', null);
      appStore.setPinningUserLocation(false);
    };

    map.once('click', handleMapClick);

    return () => {
      canvas.style.cursor = prevCursor;
      map.off('click', handleMapClick);
    };
  }, [map, isMapLoaded, isPinningMode, consent]);

  const handleChangeRadius = useCallback((r: InspectionRadiusMeters) => {
    setRadiusMeters(r);
    appStore.setUserInspectionRadiusM(r);
  }, []);

  const handleTogglePinMode = useCallback(() => {
    setConsent('accepted');
    appStore.setUserLocationConsent('accepted');
    setIsPinningMode((prev) => {
      const next = !prev;
      appStore.setPinningUserLocation(next);
      return next;
    });
  }, []);

  return {
    consent,
    userLocation,
    status,
    errorMessage,
    radiusMeters,
    floodSummary,
    weather,
    weatherLoading,
    isInspectorOpen,
    setIsInspectorOpen,
    isPinningMode,
    acceptLocationConsent,
    declineLocationConsent,
    handleTogglePinMode,
    handleChangeRadius,
    flyToUser: () => flyToLocation(userLocation),
    requestGpsAndFly,
    locateAndFlyToUser,
    refreshWeather: () => refreshPointWeather(userLocation),
  };
}

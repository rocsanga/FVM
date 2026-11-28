/**
 * src/map/hooks/useUserLocationMonitor.ts
 * Custom Hook quản lý định vị người dùng (IP -> GPS -> Ghim tay),
 * quét ngập lụt xung quanh theo Timeline, nạp Mưa - Gió tại chỗ & điều phối UserLocationController.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  createUserLocationPoint,
  getFlyZoomForUserLocation,
  requestBrowserGeolocation,
  resolveIpLocation,
} from '../../data/loaders/userLocationLoader';
import { WeatherApiLoader } from '../../data/loaders/weatherApiLoader';
import {
  hydroFloodSpreadEngine,
  type FloodScenarioParams,
} from '../../services/hydroFloodSpreadEngine';
import { UserLocationController } from '../controllers/userLocationController';
import { appStore } from '../../store/useAppStore';
import type {
  InspectionRadiusMeters,
  NearbyFloodSummary,
  PointWeatherWindSummary,
  UserLocationPoint,
  UserLocationStatus,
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

  // 1. Khởi tạo vị trí ước lượng ban đầu từ địa chỉ truy cập (IP Geolocation thụ động, không cướp camera)
  useEffect(() => {
    let cancelled = false;
    setStatus('locating');
    appStore.setUserLocationStatus('locating');

    resolveIpLocation()
      .then((ipLoc) => {
        if (cancelled) return;
        if (ipLoc) {
          setUserLocation((prev) => prev ?? ipLoc);
          setStatus('ready');
          appStore.setUserLocation(ipLoc, 'ready', null);
        } else {
          setStatus('unavailable');
          appStore.setUserLocationStatus('unavailable', null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('unavailable');
        appStore.setUserLocationStatus('unavailable', null);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Bảo đảm đánh dấu khi HydroFloodSpreadEngine hoàn tất nạp raster để quét lại ngập quanh điểm đứng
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

  // 3. Quét lượng nước ngập lụt xung quanh mỗi khi vị trí / bán kính / Timeline / kịch bản thay đổi
  useEffect(() => {
    if (!userLocation) {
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
  }, [userLocation, radiusMeters, timelineHour, whatIfScenario, hydroReadyToken]);

  // 4. Nạp Mưa & Gió trực tiếp tại điểm đứng qua Open-Meteo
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
    if (!userLocation) {
      setWeather(null);
      appStore.setUserPointWeather(null);
      return;
    }
    refreshPointWeather(userLocation);
  }, [userLocation, refreshPointWeather]);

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

  // 5. Kích hoạt GPS chính xác và bay tới vị trí người dùng
  const requestGpsAndFly = useCallback(async () => {
    setStatus('locating');
    setErrorMessage(null);
    appStore.setUserLocationStatus('locating', null);
    try {
      const gpsLoc = await requestBrowserGeolocation();
      setUserLocation(gpsLoc);
      setStatus('ready');
      setIsPinningMode(false);
      appStore.setUserLocation(gpsLoc, 'ready', null);
      appStore.setPinningUserLocation(false);
      flyToLocation(gpsLoc);
    } catch (err: any) {
      const msg = err?.message || 'Không thể lấy vị trí GPS từ trình duyệt.';
      const nextStatus: UserLocationStatus = err?.code === 'permission_denied' ? 'denied' : 'unavailable';
      setStatus(userLocation ? 'ready' : nextStatus);
      setErrorMessage(msg);
      appStore.setUserLocationStatus(userLocation ? 'ready' : nextStatus, msg);
      setIsInspectorOpen(true);
      if (userLocation) {
        flyToLocation(userLocation);
      }
    }
  }, [flyToLocation, userLocation]);

  // Bấm nút định vị trên cụm điều khiển hoặc chip nhanh
  const locateAndFlyToUser = useCallback(async () => {
    setIsInspectorOpen(true);
    if (!userLocation || userLocation.source === 'ip') {
      await requestGpsAndFly();
      return;
    }
    flyToLocation(userLocation);
  }, [userLocation, requestGpsAndFly, flyToLocation]);

  // 6. Đăng ký MapLibre layers cho dấu chấm 3D & bắt sự kiện click dấu chấm
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const handleDotClick = () => {
      setIsInspectorOpen(true);
      flyToUserRef.current();
    };

    const setup = () => {
      UserLocationController.setupLayers(map, { onDotClick: handleDotClick });
      UserLocationController.updateData(map, {
        location: userLocation,
        visible: true,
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

  // 7. Đồng bộ dữ liệu mới lên bản đồ 3D mà không dựng lại layer hay re-bind event
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    UserLocationController.updateData(map, {
      location: userLocation,
      visible: true,
      radiusMeters,
      floodSummary,
      weather,
    });
  }, [map, isMapLoaded, userLocation, radiusMeters, floodSummary, weather]);

  // 8. Chế độ ghim thủ công trực tiếp trên bản đồ 3D
  useEffect(() => {
    if (!map || !isMapLoaded || !isPinningMode) return;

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
  }, [map, isMapLoaded, isPinningMode]);

  const handleChangeRadius = useCallback((r: InspectionRadiusMeters) => {
    setRadiusMeters(r);
    appStore.setUserInspectionRadiusM(r);
  }, []);

  const handleTogglePinMode = useCallback(() => {
    setIsPinningMode((prev) => {
      const next = !prev;
      appStore.setPinningUserLocation(next);
      return next;
    });
  }, []);

  return {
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
    handleTogglePinMode,
    handleChangeRadius,
    flyToUser: () => flyToLocation(userLocation),
    requestGpsAndFly,
    locateAndFlyToUser,
    refreshWeather: () => refreshPointWeather(userLocation),
  };
}

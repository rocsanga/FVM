/**
 * src/components/UrbanBuildingFloodPage.tsx
 * Trang Phân Hệ Độc Lập: Bản Đồ 3D Mô Hình Nhà Cửa & Mực Nước Ngập Dân Sinh
 *
 * Kiến trúc cách ly hoàn toàn (giống RiverEditorStudioPage.tsx):
 * - Khởi tạo MapLibre GL instance riêng, unmount sạch sẽ khi nhấn "Trở Về Bản Đồ 3D Chính".
 * - Giai đoạn 1–5 hoàn chỉnh: Chọn khu vực -> Dựng nhà 3D + nước dâng GPU 60 FPS -> Play/Pause dâng nước ->
 *   Thẻ mặt cắt tầng nhà SVG + hiệu chỉnh nền nhà thực tế -> Tìm đường/công trình -> Định vị nhà tôi GPS ->
 *   Điểm sơ tán gần nhất -> Responsive Mobile + Khôi phục WebGL context.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Compass,
  Eye,
  Grid2x2,
  Layers,
  Loader2,
  LocateFixed,
  MapPin,
  RotateCw,
  Search,
  X,
} from 'lucide-react';
import { MAPLIBRE_SMOOTH_PERF_OPTIONS } from '../map/controllers/basemapController';
import { UrbanBuildingsLoader } from '../data/loaders/urbanBuildingsLoader';
import { requestBrowserGeolocation } from '../data/loaders/userLocationLoader';
import {
  createUrbanBaseMapStyle,
  URBAN_LAYERS,
  UrbanBuilding3DController,
  type UrbanBasemapTheme,
  type UrbanCameraPreset,
} from '../map/controllers/urbanBuilding3DController';
import {
  evaluateBuildingFlood,
  findNearestBuildingToPoint,
  findNearestEvacuationShelters,
  loadEvacuationShelters,
  sampleHydroEngineWaterElevation,
  searchBuildingsInZone,
  summarizeZoneFloodImpact,
} from '../services/urbanBuildingFloodService';
import {
  BUILDING_CATEGORY_LABELS_VI,
  type EvacuationShelterOption,
  type HouseUserAdjustment,
  type UrbanBuildingProperties,
  type UrbanBuildingSearchHit,
  type UrbanBuildingsFeatureCollection,
  type UrbanZoneMetadata,
} from '../types/urbanFlood.types';
import { UrbanZoneSelectorHub } from './urban-flood/UrbanZoneSelectorHub';
import { UrbanWaterLevelPanel } from './urban-flood/UrbanWaterLevelPanel';
import { HouseFloodInspectorCard } from './urban-flood/HouseFloodInspectorCard';

interface UrbanBuildingFloodPageProps {
  onBack: () => void;
}

const DEFAULT_ADJUSTMENT: HouseUserAdjustment = {
  floorRaiseCm: 0,
  customLevels: undefined,
};

export const UrbanBuildingFloodPage: React.FC<UrbanBuildingFloodPageProps> = ({ onBack }) => {
  const [zones, setZones] = useState<UrbanZoneMetadata[]>([]);
  const [loadingManifest, setLoadingManifest] = useState(true);
  const [manifestError, setManifestError] = useState<string | null>(null);

  const [activeZone, setActiveZone] = useState<UrbanZoneMetadata | null>(null);
  const [zoneBuildings, setZoneBuildings] = useState<UrbanBuildingsFeatureCollection | null>(null);
  const [loadingZone, setLoadingZone] = useState(false);
  const [zoneError, setZoneError] = useState<string | null>(null);

  const [waterElevationM, setWaterElevationM] = useState<number>(0);
  const [isPlayingRise, setIsPlayingRise] = useState(false);
  const [basemapTheme, setBasemapTheme] = useState<UrbanBasemapTheme>('satellite');
  const [cameraPreset, setCameraPreset] = useState<UrbanCameraPreset>('overview');

  const [selectedBuilding, setSelectedBuilding] = useState<UrbanBuildingProperties | null>(null);
  const [selectedBuildingCoords, setSelectedBuildingCoords] = useState<[number, number] | null>(
    null
  );
  const [houseAdjustment, setHouseAdjustment] = useState<HouseUserAdjustment>(DEFAULT_ADJUSTMENT);

  const [shelters, setShelters] = useState<EvacuationShelterOption[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);

  const [locatingHome, setLocatingHome] = useState(false);
  const [gpsStatusBanner, setGpsStatusBanner] = useState<{
    text: string;
    suggestedZone?: UrbanZoneMetadata;
  } | null>(null);

  const [mobilePanelCollapsed, setMobilePanelCollapsed] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [mapReady, setMapReady] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  const readyZones = useMemo(() => zones.filter((z) => z.status === 'ready'), [zones]);

  const fetchManifest = useCallback(async () => {
    setLoadingManifest(true);
    setManifestError(null);
    try {
      const manifest = await UrbanBuildingsLoader.loadManifest();
      setZones(manifest.zones);
    } catch (err: unknown) {
      setManifestError(
        err instanceof Error ? err.message : 'Không thể nạp danh mục khu vực mô hình nhà 3D.'
      );
    } finally {
      setLoadingManifest(false);
    }
  }, []);

  useEffect(() => {
    fetchManifest();
    loadEvacuationShelters()
      .then((list) => setShelters(list))
      .catch(() => {});
  }, [fetchManifest]);

  // Nạp dữ liệu tòa nhà on-demand khi người dùng chọn 1 khu vực
  const handleSelectZone = useCallback(async (zone: UrbanZoneMetadata) => {
    if (zone.status !== 'ready') return;
    setActiveZone(zone);
    setIsPlayingRise(false);
    setSelectedBuilding(null);
    setSelectedBuildingCoords(null);
    setHouseAdjustment(DEFAULT_ADJUSTMENT);
    setSearchQuery('');
    setSearchOpen(false);
    setGpsStatusBanner(null);
    setCameraPreset('overview');
    setZoneError(null);
    setLoadingZone(true);

    const defaultScenario =
      zone.scenarios.find((s) => s.id === 'bd2') ||
      zone.scenarios[1] ||
      zone.scenarios[0];
    setWaterElevationM(defaultScenario ? defaultScenario.waterElevationM : zone.baseElevationM + 1.5);

    try {
      const data = await UrbanBuildingsLoader.loadZoneBuildings(zone);
      setZoneBuildings(data);
    } catch (err: unknown) {
      setZoneBuildings(null);
      setZoneError(
        err instanceof Error ? err.message : `Lỗi tải dữ liệu mô hình nhà 3D cho ${zone.name}.`
      );
    } finally {
      setLoadingZone(false);
    }
  }, []);

  // Hoạt ảnh nước dâng dần khi người dân nhấn nút Play
  useEffect(() => {
    if (!isPlayingRise || !activeZone) return;
    const maxWse = activeZone.maxSliderWaterElevM;
    const minWse = Math.max(0, Number((activeZone.baseElevationM - 0.5).toFixed(1)));

    const timer = window.setInterval(() => {
      setWaterElevationM((prev) => {
        const next = Number((prev + 0.1).toFixed(1));
        if (next >= maxWse) {
          setIsPlayingRise(false);
          return maxWse;
        }
        return next < minWse ? minWse : next;
      });
    }, 180);

    return () => window.clearInterval(timer);
  }, [isPlayingRise, activeZone]);

  // Khởi tạo MapLibre riêng biệt chỉ khi đã chọn khu vực; giải phóng hoàn toàn khi quay lại Hub hoặc đóng trang
  useEffect(() => {
    if (!activeZone || !mapContainerRef.current) return;
    if (mapRef.current) return;

    const map = new maplibregl.Map({
      ...MAPLIBRE_SMOOTH_PERF_OPTIONS,
      container: mapContainerRef.current,
      style: createUrbanBaseMapStyle(basemapTheme),
      center: activeZone.center,
      zoom: activeZone.defaultZoom,
      pitch: activeZone.defaultPitch,
      bearing: activeZone.defaultBearing,
      maxPitch: 78,
      minZoom: 12.0,
      maxZoom: 19.2,
      pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.5) : 1,
      canvasContextAttributes: {
        antialias: true,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      },
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    const canvas = map.getCanvas();
    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    map.on('load', () => {
      mapRef.current = map;
      setMapReady(true);
    });

    const onBuildingClick = (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat?.properties) return;
      const p = feat.properties as Record<string, unknown>;
      const parsed: UrbanBuildingProperties = {
        id: String(p.id ?? ''),
        name: typeof p.name === 'string' && p.name.length > 0 ? p.name : undefined,
        category: (p.category as UrbanBuildingProperties['category']) || 'house',
        levels: Number(p.levels ?? 1),
        height_m: Number(p.height_m ?? 4.5),
        ground_elev_m: Number(p.ground_elev_m ?? 2),
        hand_m: Number(p.hand_m ?? 1),
        area_m2: Number(p.area_m2 ?? 80),
        base_rel_m: Number(p.base_rel_m ?? 0),
        top_rel_m: Number(p.top_rel_m ?? 4.5),
      };
      setSelectedBuilding(parsed);
      setSelectedBuildingCoords([e.lngLat.lng, e.lngLat.lat]);
      setHouseAdjustment(DEFAULT_ADJUSTMENT);
      setMobilePanelCollapsed(true);
      UrbanBuilding3DController.setSelectedBuilding(map, parsed.id);
    };

    const onMouseEnter = () => {
      map.getCanvas().style.cursor = 'pointer';
    };
    const onMouseLeave = () => {
      map.getCanvas().style.cursor = '';
    };

    map.on('click', URBAN_LAYERS.BUILDINGS_3D, onBuildingClick);
    map.on('mouseenter', URBAN_LAYERS.BUILDINGS_3D, onMouseEnter);
    map.on('mouseleave', URBAN_LAYERS.BUILDINGS_3D, onMouseLeave);

    return () => {
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      map.off('click', URBAN_LAYERS.BUILDINGS_3D, onBuildingClick);
      map.off('mouseenter', URBAN_LAYERS.BUILDINGS_3D, onMouseEnter);
      map.off('mouseleave', URBAN_LAYERS.BUILDINGS_3D, onMouseLeave);
      map.remove();
      mapRef.current = null;
      setMapReady(false);
      setWebglLost(false);
    };
    // Chỉ khởi tạo/hủy bản đồ khi chuyển đổi giữa chế độ Hub <-> Map
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(activeZone)]);

  // Khi chuyển khu vực hoặc dữ liệu tòa nhà đã nạp xong, gắn nguồn dữ liệu & bay camera tới khu vực mới
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeZone || !zoneBuildings) return;

    UrbanBuilding3DController.mountZoneData(
      map,
      activeZone,
      zoneBuildings,
      waterElevationM,
      selectedBuilding?.id ?? null
    );
    UrbanBuilding3DController.setEvacuationShelters(map, shelters);
    UrbanBuilding3DController.applyCameraPreset(map, activeZone, 'overview');
    // Chỉ chạy lại khi đổi zone hoặc hoàn tất tải dữ liệu zone
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapReady, activeZone, zoneBuildings]);

  // Đồng bộ lớp điểm sơ tán khi tải xong
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || shelters.length === 0) return;
    UrbanBuilding3DController.setEvacuationShelters(map, shelters);
  }, [mapReady, shelters]);

  // Cập nhật màu sắc tòa nhà & cao độ mặt nước 3D tức thì trên GPU (60 FPS)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !activeZone) return;
    UrbanBuilding3DController.updateWaterLevel(map, activeZone.baseElevationM, waterElevationM);
  }, [mapReady, activeZone, waterElevationM]);

  // Đồng bộ nền vệ tinh / nền tối đô thị không cần tải lại style
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    UrbanBuilding3DController.setBasemapTheme(map, basemapTheme);
  }, [mapReady, basemapTheme]);

  // Đồng bộ highlight ngôi nhà đang chọn
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    UrbanBuilding3DController.setSelectedBuilding(map, selectedBuilding?.id ?? null);
  }, [mapReady, selectedBuilding]);

  const zoneSummary = useMemo(
    () => summarizeZoneFloodImpact(zoneBuildings, waterElevationM),
    [zoneBuildings, waterElevationM]
  );

  const selectedEvaluation = useMemo(
    () =>
      selectedBuilding
        ? evaluateBuildingFlood(selectedBuilding, waterElevationM, houseAdjustment)
        : null,
    [selectedBuilding, waterElevationM, houseAdjustment]
  );

  const nearestShelters = useMemo(() => {
    if (!selectedBuildingCoords || shelters.length === 0) return [];
    return findNearestEvacuationShelters(
      selectedBuildingCoords[0],
      selectedBuildingCoords[1],
      shelters,
      3
    );
  }, [selectedBuildingCoords, shelters]);

  const searchHits = useMemo(
    () => searchBuildingsInZone(zoneBuildings, searchQuery, 8),
    [zoneBuildings, searchQuery]
  );

  const hydroSyncSample = useMemo(() => {
    if (!activeZone) return { available: false, wseM: null as number | null };
    return sampleHydroEngineWaterElevation(activeZone.center[0], activeZone.center[1]);
  }, [activeZone]);

  const handleSelectSearchHit = useCallback((hit: UrbanBuildingSearchHit) => {
    setSelectedBuilding(hit.feature.properties);
    setSelectedBuildingCoords(hit.centroid);
    setHouseAdjustment(DEFAULT_ADJUSTMENT);
    setSearchOpen(false);
    setSearchQuery(hit.displayName);
    setMobilePanelCollapsed(true);
    const map = mapRef.current;
    if (map) {
      UrbanBuilding3DController.setSelectedBuilding(map, hit.feature.properties.id);
      map.flyTo({
        center: hit.centroid,
        zoom: 17.8,
        pitch: 68,
        duration: 900,
      });
    }
  }, []);

  const handleLocateMyHome = useCallback(async () => {
    if (locatingHome || !activeZone) return;
    setLocatingHome(true);
    setGpsStatusBanner(null);
    try {
      const pos = await requestBrowserGeolocation(12000);
      const map = mapRef.current;
      if (map) {
        UrbanBuilding3DController.setUserGpsPoint(map, [pos.lon, pos.lat]);
      }

      const [w, s, e, n] = activeZone.bounds;
      const inCurrentZone = pos.lon >= w && pos.lon <= e && pos.lat >= s && pos.lat <= n;

      if (inCurrentZone && zoneBuildings) {
        const nearestBld = findNearestBuildingToPoint(zoneBuildings, pos.lon, pos.lat, 500);
        if (nearestBld) {
          handleSelectSearchHit(nearestBld);
          setGpsStatusBanner({
            text: `Đã định vị công trình gần vị trí của bạn nhất (~${nearestBld.distanceMeters ?? 0} m).`,
          });
        } else if (map) {
          map.flyTo({ center: [pos.lon, pos.lat], zoom: 17.2, pitch: 65, duration: 900 });
          setGpsStatusBanner({
            text: 'Đã định vị GPS của bạn trong khu vực. Hãy nhấp vào khối nhà gần dấu chấm xanh để kiểm tra.',
          });
        }
      } else {
        const nearestZone = UrbanBuildingsLoader.findNearestReadyZone(pos.lon, pos.lat, readyZones);
        if (nearestZone && nearestZone.id !== activeZone.id) {
          setGpsStatusBanner({
            text: `Vị trí GPS của bạn nằm ngoài ${activeZone.name}. Khu vực gần bạn nhất là ${nearestZone.name}.`,
            suggestedZone: nearestZone,
          });
        } else {
          setGpsStatusBanner({
            text: `Vị trí GPS hiện tại nằm ngoài phạm vi mô hình nhà 3D của ${activeZone.name}. Bạn vẫn có thể chọn nhà bất kỳ trên bản đồ.`,
          });
        }
      }
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
          ? (err as { message: string }).message
          : 'Không lấy được tọa độ GPS. Hãy thử tìm tên đường hoặc nhấp trực tiếp vào ngôi nhà của bạn.';
      setGpsStatusBanner({ text: msg });
    } finally {
      setLocatingHome(false);
    }
  }, [locatingHome, activeZone, zoneBuildings, readyZones, handleSelectSearchHit]);

  const handleFlyToShelter = useCallback((shelter: EvacuationShelterOption) => {
    const map = mapRef.current;
    if (!map) return;
    map.flyTo({
      center: shelter.coords,
      zoom: 15.8,
      pitch: 56,
      duration: 1000,
    });
  }, []);

  const handleCameraPreset = (preset: UrbanCameraPreset) => {
    if (!mapRef.current || !activeZone) return;
    setCameraPreset(preset);
    const focus = selectedBuildingCoords ?? activeZone.center;
    UrbanBuilding3DController.applyCameraPreset(mapRef.current, activeZone, preset, focus);
  };

  const handleRotateBearing = () => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ bearing: map.getBearing() + 90, duration: 500 });
  };

  const handleResetDry = useCallback(() => {
    if (!activeZone) return;
    setIsPlayingRise(false);
    const dryScenario = activeZone.scenarios.find((s) => s.id === 'normal');
    setWaterElevationM(
      dryScenario ? dryScenario.waterElevationM : Math.max(0, Number((activeZone.baseElevationM - 0.2).toFixed(1)))
    );
  }, [activeZone]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-slate-100">
      {/* Studio Header — Cấu trúc giống RiverEditorStudioPage */}
      <header className="min-h-11 py-1.5 sm:py-0 sm:h-11 flex-shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 bg-slate-950/95 border-b border-amber-500/25 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">Bản Đồ Chính</span>
            <span className="hidden sm:inline">Trở Về Bản Đồ 3D Chính</span>
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Building2 className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
            <span className="text-xs sm:text-sm font-bold text-white truncate">
              <span className="sm:hidden">Nhà 3D Ngập Lụt</span>
              <span className="hidden sm:inline">FVM Mô Hình Nhà 3D Ngập Lụt</span>
            </span>
            <span className="hidden md:inline-flex px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-950/90 text-amber-300 border border-amber-600/50 whitespace-nowrap shrink-0">
              Phân Hệ Độc Lập • Trực Quan Dân Sinh
            </span>
          </div>
        </div>

        {/* Right: Quick Zone Switcher & Basemap toggle when viewing a zone */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {activeZone && (
            <>
              <div className="flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-amber-400 hidden sm:block" aria-hidden="true" />
                <select
                  aria-label="Chọn nhanh khu vực mô hình nhà 3D"
                  value={activeZone.id}
                  onChange={(e) => {
                    const next = readyZones.find((z) => z.id === e.target.value);
                    if (next) handleSelectZone(next);
                  }}
                  className="bg-slate-900 border border-amber-500/40 text-amber-200 text-xs font-bold rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-amber-500 max-w-[130px] sm:max-w-none"
                >
                  {readyZones.map((z) => (
                    <option key={z.id} value={z.id} className="bg-slate-900 text-white">
                      {z.name} ({z.buildingCount.toLocaleString('vi-VN')} nhà)
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  setIsPlayingRise(false);
                  setActiveZone(null);
                  setZoneBuildings(null);
                  setSelectedBuilding(null);
                  setSelectedBuildingCoords(null);
                }}
                className="px-2 sm:px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                title="Quay lại màn hình lưới chọn khu vực"
              >
                <Grid2x2 className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                <span className="hidden sm:inline">Đổi Khu Vực</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setBasemapTheme((prev) => (prev === 'satellite' ? 'dark_urban' : 'satellite'))
                }
                className="px-2 sm:px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-200 flex items-center gap-1 transition cursor-pointer whitespace-nowrap"
                title="Chuyển nền Vệ tinh / Nền Đô thị tối nổi bật khối nhà 3D"
              >
                <Layers className="w-3.5 h-3.5 text-cyan-400" aria-hidden="true" />
                <span className="hidden md:inline">
                  {basemapTheme === 'satellite' ? 'Nền Vệ Tinh' : 'Nền Tối 3D'}
                </span>
              </button>
            </>
          )}
        </div>
      </header>

      {/* Main Content: Either Zone Selector Hub OR Standalone 3D Buildings Map */}
      {!activeZone ? (
        <UrbanZoneSelectorHub
          zones={zones}
          loadingManifest={loadingManifest}
          manifestError={manifestError}
          onSelectZone={handleSelectZone}
          onRetryLoadManifest={fetchManifest}
        />
      ) : (
        <div className="flex-1 relative overflow-hidden">
          <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

          {/* WebGL Context Lost Recovery Overlay */}
          {webglLost && (
            <div
              role="alert"
              className="absolute inset-0 z-40 flex items-center justify-center bg-slate-950/90 p-4"
            >
              <div className="max-w-sm rounded-2xl bg-slate-900 border border-amber-500/50 p-5 text-center space-y-3 shadow-2xl">
                <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" aria-hidden="true" />
                <h3 className="text-sm font-bold text-white">Ngữ cảnh đồ họa 3D (WebGL) tạm ngắt</h3>
                <p className="text-xs text-slate-300">
                  Trình duyệt vừa giải phóng bộ nhớ GPU. Bạn có thể tải lại khung nhìn khu vực{' '}
                  {activeZone.name} để tiếp tục xem mô hình nhà 3D.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const current = activeZone;
                    setActiveZone(null);
                    window.setTimeout(() => handleSelectZone(current), 120);
                  }}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer"
                >
                  Khôi Phục Khung Nhìn 3D
                </button>
              </div>
            </div>
          )}

          {/* Loading overlay when fetching a zone */}
          {(loadingZone || !mapReady) && !webglLost && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/80"
              role="status"
            >
              <div className="flex flex-col items-center gap-3 px-6 py-5 rounded-2xl bg-slate-900/95 border border-amber-500/30 shadow-2xl">
                <div className="w-9 h-9 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
                <p className="text-sm font-semibold text-amber-200">
                  Đang dựng mô hình nhà 3D khu vực {activeZone.name}...
                </p>
                <span className="text-[11px] text-slate-400">
                  {activeZone.buildingCount.toLocaleString('vi-VN')} công trình • {activeZone.riverSystem}
                </span>
              </div>
            </div>
          )}

          {/* Top Bar inside Map: Search Building/Street + Locate My Home GPS + Camera Presets */}
          <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex flex-wrap items-start justify-between gap-2 pointer-events-none">
            {/* Search & GPS Group */}
            <div className="pointer-events-auto flex items-center gap-1.5 w-full sm:w-auto sm:ml-[21rem]">
              <div className="relative flex-1 sm:w-72">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onFocus={() => setSearchOpen(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setSearchOpen(true);
                  }}
                  placeholder={`Tìm trường học, bệnh viện, địa danh ở ${activeZone.name}...`}
                  aria-label={`Tìm công trình hoặc đường phố trong khu vực ${activeZone.name}`}
                  className="w-full pl-8 pr-7 py-1.5 rounded-xl bg-slate-950/92 border border-white/15 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500 shadow-lg"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }}
                    aria-label="Xóa từ khóa tìm kiếm"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}

                {/* Search dropdown results */}
                {searchOpen && searchQuery.trim().length >= 2 && (
                  <div className="absolute left-0 right-0 top-full mt-1 rounded-xl bg-slate-950/98 border border-slate-700 shadow-2xl overflow-hidden z-40 max-h-60 overflow-y-auto">
                    {searchHits.length === 0 ? (
                      <div className="px-3 py-2.5 text-[11px] text-slate-400">
                        Không tìm thấy công trình khớp "{searchQuery}" trong {activeZone.name}. Bạn
                        có thể nhấp trực tiếp lên khối nhà trên bản đồ.
                      </div>
                    ) : (
                      searchHits.map((hit) => (
                        <button
                          key={hit.feature.properties.id}
                          type="button"
                          onClick={() => handleSelectSearchHit(hit)}
                          className="w-full text-left px-3 py-2 hover:bg-slate-800/90 border-b border-slate-800/80 last:border-none flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {hit.displayName}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {BUILDING_CATEGORY_LABELS_VI[hit.feature.properties.category]} •{' '}
                              {hit.feature.properties.levels} tầng • Nền{' '}
                              {hit.feature.properties.ground_elev_m.toFixed(1)}m
                            </div>
                          </div>
                          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleLocateMyHome}
                disabled={locatingHome}
                title="Dùng GPS tìm ngôi nhà gần bạn nhất để xem mực nước ngập"
                className="px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg shadow-sky-600/30 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                {locatingHome ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span className="hidden md:inline">Định vị nhà tôi</span>
                <span className="md:hidden">Nhà tôi</span>
              </button>
            </div>

            {/* Top-Right Camera Presets */}
            <div className="pointer-events-auto hidden lg:flex items-center gap-1 bg-slate-950/92 border border-white/15 p-1 rounded-xl shadow-xl">
              <button
                type="button"
                onClick={() => handleCameraPreset('overview')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                  cameraPreset === 'overview'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Compass className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Toàn khu</span>
              </button>
              <button
                type="button"
                onClick={() => handleCameraPreset('street')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                  cameraPreset === 'street'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ngang tầm phố</span>
              </button>
              <button
                type="button"
                onClick={() => handleCameraPreset('topdown')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  cameraPreset === 'topdown'
                    ? 'bg-amber-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Từ trên xuống
              </button>
              <button
                type="button"
                onClick={handleRotateBearing}
                title="Xoay góc nhìn 90 độ"
                aria-label="Xoay góc nhìn 3D thêm 90 độ"
                className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* GPS Status / Suggested Zone Toast */}
          {gpsStatusBanner && (
            <div className="absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-md w-[calc(100vw-2rem)] px-3.5 py-2.5 rounded-xl bg-slate-950/95 border border-sky-500/50 text-xs text-sky-100 flex items-center justify-between gap-3 shadow-2xl">
              <span>{gpsStatusBanner.text}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                {gpsStatusBanner.suggestedZone && (
                  <button
                    type="button"
                    onClick={() => handleSelectZone(gpsStatusBanner.suggestedZone!)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-bold text-[11px] cursor-pointer"
                  >
                    Mở {gpsStatusBanner.suggestedZone.name}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setGpsStatusBanner(null)}
                  aria-label="Đóng thông báo định vị"
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}

          {/* Zone Load Error Overlay */}
          {zoneError && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-30 max-w-md px-4 py-3 rounded-xl bg-rose-950/95 border border-rose-500/50 text-rose-200 text-xs flex items-center gap-3 shadow-2xl">
              <span>{zoneError}</span>
              <button
                type="button"
                onClick={() => handleSelectZone(activeZone)}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold shrink-0 cursor-pointer"
              >
                Thử lại
              </button>
            </div>
          )}

          {/* Left Water Level Control Panel (Bottom-sheet on mobile, Left Dock on desktop) */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:top-2.5 sm:bottom-auto sm:right-auto z-20 pointer-events-none">
            <UrbanWaterLevelPanel
              zone={activeZone}
              waterElevationM={waterElevationM}
              onChangeWaterElevation={(next) => {
                setIsPlayingRise(false);
                setWaterElevationM(next);
              }}
              isPlaying={isPlayingRise}
              onTogglePlay={() => {
                if (!isPlayingRise && waterElevationM >= activeZone.maxSliderWaterElevM - 0.05) {
                  setWaterElevationM(
                    Math.max(0, Number((activeZone.baseElevationM - 0.3).toFixed(1)))
                  );
                }
                setIsPlayingRise((prev) => !prev);
              }}
              onResetDry={handleResetDry}
              summary={zoneSummary}
              hydroSyncWseM={hydroSyncSample.available ? hydroSyncSample.wseM : null}
              onApplyHydroSync={
                hydroSyncSample.available && hydroSyncSample.wseM !== null
                  ? () => {
                      setIsPlayingRise(false);
                      setWaterElevationM(hydroSyncSample.wseM!);
                    }
                  : undefined
              }
              collapsedOnMobile={mobilePanelCollapsed}
              onToggleCollapsedOnMobile={() => setMobilePanelCollapsed((prev) => !prev)}
            />
          </div>

          {/* Right House Flood Inspector Card with SVG Cross-Section & Calibration */}
          {selectedEvaluation && selectedBuilding && (
            <div className="absolute bottom-2.5 left-2.5 right-2.5 sm:top-14 sm:left-auto sm:right-3 sm:bottom-auto z-30 sm:z-20 pointer-events-none flex justify-end">
              <HouseFloodInspectorCard
                building={selectedBuilding}
                evaluation={selectedEvaluation}
                adjustment={houseAdjustment}
                onChangeAdjustment={setHouseAdjustment}
                onResetAdjustment={() => setHouseAdjustment(DEFAULT_ADJUSTMENT)}
                nearestShelters={nearestShelters}
                onFlyToShelter={handleFlyToShelter}
                onClose={() => {
                  setSelectedBuilding(null);
                  setSelectedBuildingCoords(null);
                  setHouseAdjustment(DEFAULT_ADJUSTMENT);
                }}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

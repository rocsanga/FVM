/**
 * src/components/TerrainMapEngine.tsx
 * Tầng Hiển Thị 3D - Sa Bàn Bản Đồ Số Địa Hình 3D & Thủy Văn Tác Chiến FVM 3D
 * Đã phân rã theo Kiến Trúc 3 Tầng Sạch (Clean 3-Tier Architecture)
 * Sử dụng Map Controllers, Custom Hooks & HUD Components chuyên biệt
 */

import React, { useEffect, useRef, useState, useCallback, lazy, Suspense } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import {
  Filter,
  Radio,
  X,
  Clock,
} from 'lucide-react';
import { TerrainExaggerationControls } from './TerrainExaggerationControls';
import { HillshadeTerrainLayer, HillshadeSettings } from './HillshadeTerrainLayer';
import { ElevatedSymbolsLayer, HydrologyFeature, HydrologyFeatureCollection } from './ElevatedSymbolsLayer';
import { DynamicAnchorStemsLayer } from './DynamicAnchorStemsLayer';
import { MajorLandmarksLayer } from './MajorLandmarksLayer';
import { SmartBadge3D } from './SmartBadge3D';
import { TelemetryStreamService, ReservoirTelemetry } from '../data/repositories/HydrologyRepository';
import { Hydro3DEngineLayers, StrahlerFilterType, StrahlerRiverProperties } from './Hydro3DEngineLayers';
import { FloodHazardLayer, FloodScenario, FloodDepthClass, FloodZoneProperties } from './FloodHazardLayer';
import { EvacuationNetworkLayer, EmergencyShelter, EvacuationRoute } from './EvacuationNetworkLayer';
import { FloodRiskBillboardLayer } from './FloodRiskBillboardLayer';
import { RightToolstripDock, ActiveToolType } from './RightToolstripDock';
import type { HistoricalReplaySpeed } from './HistoricalFloodReplayPanel';
import type {
  HistoricalFloodArea,
  HistoricalFloodEvent,
} from '../models/simulation/historicalReplayEngine';
import { ContextualHoverAlertCard, HoverAlertData } from './ContextualHoverAlertCard';
import { SmartSearchBar } from './SmartSearchBar';
import { StreamflowVectorLayer } from './StreamflowVectorLayer';
import { RainfallGridLayer } from './RainfallGridLayer';
import { CriticalInfrastructureLayer } from './CriticalInfrastructureLayer';
import { HazardHotspotBeaconLayer } from './HazardHotspotBeaconLayer';
import { OpenMeteoLiveHUD } from './map-hud/OpenMeteoLiveHUD';
import { MapLiveTelemetryHUD } from './map-hud/MapLiveTelemetryHUD';
import { UserLocationInspectorCard } from './UserLocationInspectorCard';
import { UserLocationConsentPrompt } from './UserLocationConsentPrompt';
import { PointLocationInfoCard } from './PointLocationInfoCard';
import { RiverExportManager } from '../models/riverEditor/riverExportManager';
import {
  GRAPHICS_QUALITY_PRESETS,
  detectInitialGraphicsQuality,
  saveGraphicsQualityPreference,
  stepDownGraphicsQuality,
  type GraphicsQualityTier,
} from '../config/graphicsQuality';

// Lazy-load các bảng điều khiển & modal nặng để giảm kích thước bundle ban đầu
const StrahlerRiverControls = lazy(() =>
  import('./StrahlerRiverControls').then((m) => ({ default: m.StrahlerRiverControls }))
);
const FloodRiskControls = lazy(() =>
  import('./FloodRiskControls').then((m) => ({ default: m.FloodRiskControls }))
);
const HistoricalFloodReplayPanel = lazy(() =>
  import('./HistoricalFloodReplayPanel').then((m) => ({ default: m.HistoricalFloodReplayPanel }))
);
const FutureTimelineBar = lazy(() =>
  import('./FutureTimelineBar').then((m) => ({ default: m.FutureTimelineBar }))
);

// Lazy-load các modal nặng (bao gồm trọng số GeoAI 440 KB & River Editor Studio) để tối ưu tải trang ban đầu
const RiverCrossSectionModal = lazy(() =>
  import('./RiverCrossSectionModal').then((m) => ({ default: m.RiverCrossSectionModal }))
);
const GeoAIWorkbenchModal = lazy(() =>
  import('./GeoAIWorkbenchModal').then((m) => ({ default: m.GeoAIWorkbenchModal }))
);
const PhysicalScenarioModal = lazy(() =>
  import('./PhysicalScenarioModal').then((m) => ({ default: m.PhysicalScenarioModal }))
);
const InteractiveCrossSectionModal = lazy(() =>
  import('./InteractiveCrossSectionModal').then((m) => ({ default: m.InteractiveCrossSectionModal }))
);
const EmergencySitRepModal = lazy(() =>
  import('./EmergencySitRepModal').then((m) => ({ default: m.EmergencySitRepModal }))
);
const EducationSafetyHubModal = lazy(() =>
  import('./EducationSafetyHubModal').then((m) => ({ default: m.EducationSafetyHubModal }))
);
const DynamicFloodForecastModal = lazy(() =>
  import('./DynamicFloodForecastModal').then((m) => ({ default: m.DynamicFloodForecastModal }))
);
const AIWhatIfSimulatorModal = lazy(() =>
  import('./AIWhatIfSimulatorModal').then((m) => ({ default: m.AIWhatIfSimulatorModal }))
);
const RiverEditorStudioModal = lazy(() =>
  import('./RiverEditorStudioModal').then((m) => ({ default: m.RiverEditorStudioModal }))
);
import { DEFAULT_CAMERA } from '../map/hooks/useMapNavigation';
import { useUserLocationMonitor } from '../map/hooks/useUserLocationMonitor';
import { ENABLE_USER_LOCATION_FEATURE } from '../types/location.types';
import { ENABLE_FLOOD_SIMULATION_FEATURE, ENABLE_EVACUATION_ROUTE_FEATURE, ENABLE_HYDRO_6_LAYERS_FEATURE } from '../types/flood.types';
import { appStore } from '../store/useAppStore';
import {
  hydroFloodSpreadEngine,
  type FloodScenarioParams,
} from '../services/hydroFloodSpreadEngine';
import {
  pointLocationInspectorService,
  type PointInspectionData,
  type PointInspectionHints,
} from '../services/pointLocationInspectorService';
import { RiverLayersController, RIVER_LAYERS } from '../map/controllers/riverLayersController';
import { InspectedPointController } from '../map/controllers/inspectedPointController';
import {
  type BasemapMode,
  type SatelliteProviderId,
  BASEMAP_ROTATION_INTERVAL_MS,
  MAPLIBRE_SMOOTH_PERF_OPTIONS,
  clampMapZoom,
  createUnifiedMapStyle,
  applyBasemapModeToMap,
  applySatelliteProviderToMap,
  applyHillshadeSettingsToMap,
  getNextSatelliteProvider,
  getMsUntilNextBasemapSwitch,
  resolveSatelliteScheduleState,
  saveSatelliteScheduleState,
} from '../map/controllers/basemapController';
import {
  registerKhanhHoaDemProtocol,
  setupKhanhHoaBoundaryLayers,
} from '../map/controllers/khanhHoaBoundaryController';

const ReservoirDetailModal = React.lazy(() =>
  import('./ReservoirDetailModal').then((m) => ({ default: m.ReservoirDetailModal }))
);

export interface TerrainMapEngineProps {
  targetCoordinates?: { coords: [number, number]; name?: string } | null;
  onOpenReservoirDetail?: (reservoir: ReservoirTelemetry) => void;
}

const DEFAULT_STEM_CONFIG = { enablePulse: false };

export const TerrainMapEngine: React.FC<TerrainMapEngineProps> = ({
  targetCoordinates,
  onOpenReservoirDetail,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  // Trạng thái nạp bản đồ & nguồn ảnh vệ tinh (luôn dùng nền vệ tinh, tự động đổi nguồn ảnh vệ tinh mỗi 5 giờ)
  const initialSatelliteScheduleRef = useRef(resolveSatelliteScheduleState());
  const [isLoaded, setIsLoaded] = useState(false);
  const [basemapMode, setBasemapMode] = useState<BasemapMode>('satellite');
  const [satelliteProvider, setSatelliteProvider] = useState<SatelliteProviderId>(
    initialSatelliteScheduleRef.current.providerId
  );
  const [autoRotateSatellite, setAutoRotateSatellite] = useState<boolean>(
    initialSatelliteScheduleRef.current.autoRotate
  );
  const [lastSatelliteChangedAt, setLastSatelliteChangedAt] = useState<number>(
    initialSatelliteScheduleRef.current.lastChangedAt
  );
  const basemapModeRef = useRef<BasemapMode>(basemapMode);
  basemapModeRef.current = basemapMode;
  const satelliteProviderRef = useRef<SatelliteProviderId>(satelliteProvider);
  satelliteProviderRef.current = satelliteProvider;
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Trạng thái chất lượng đồ họa 3 mức (Cao / Vừa / Thấp) & HUD phóng đại địa hình
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQualityTier>(() =>
    detectInitialGraphicsQuality()
  );
  const graphicsQualityRef = useRef<GraphicsQualityTier>(graphicsQuality);
  graphicsQualityRef.current = graphicsQuality;
  const [qualityNotice, setQualityNotice] = useState<string | null>(null);
  const initialQualityPreset = GRAPHICS_QUALITY_PRESETS[graphicsQuality];

  const [showElevationHUD, setShowElevationHUD] = useState<boolean>(true);
  const [exaggeration, setExaggeration] = useState<number>(initialQualityPreset.defaultExaggeration);

  const flyTo = useCallback(
    (coords: [number, number], zoom = 12.8, pitch = 68, bearing = -15) => {
      const clampedPitch = Math.min(pitch, GRAPHICS_QUALITY_PRESETS[graphicsQualityRef.current].maxPitch);
      mapRef.current?.flyTo({
        center: coords,
        zoom: clampMapZoom(zoom),
        pitch: clampedPitch,
        bearing,
        duration: 2000,
        essential: true,
      });
    },
    []
  );

  // Trạng thái Hillshade (dùng ref cho createMapStyle để chỉnh ánh sáng không tạo lại WebGL context)
  const [hillshadeSettings, setHillshadeSettings] = useState<HillshadeSettings>({
    enabled: initialQualityPreset.hillshadeEnabled,
    exaggeration: 0.55,
    illuminationDirection: 315,
    shadowColor: '#475569',
    highlightColor: '#ffffff',
  });
  const hillshadeSettingsRef = useRef(hillshadeSettings);
  hillshadeSettingsRef.current = hillshadeSettings;

  // Trạng thái nhận diện điện thoại & cơ chế ẩn toàn bộ tính năng khác khi chọn 1 tính năng trên điện thoại
  const [isMobile, setIsMobile] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );
  const isMobileRef = useRef<boolean>(isMobile);
  isMobileRef.current = isMobile;
  const [isOpenMeteoHidden, setIsOpenMeteoHidden] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 639px)').matches
      : false
  );
  const [showBasemapSubmenu, setShowBasemapSubmenu] = useState<boolean>(false);
  const [isSearchOpenMobile, setIsSearchOpenMobile] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(max-width: 639px)');
    const handleChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (!e.matches) {
        setIsSearchOpenMobile(false);
      }
    };
    setIsMobile(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => mql.removeEventListener('change', handleChange);
  }, []);

  // Trạng thái Right Toolstrip Dock & Hover Card
  const [activeTool, setActiveTool] = useState<ActiveToolType>(null);
  const [hoverAlertData, setHoverAlertData] = useState<HoverAlertData | null>(null);
  const [mapSnapshotUri, setMapSnapshotUri] = useState<string | null>(null);
  const containerSizeRef = useRef<{ width: number; height: number }>({ width: 1200, height: 840 });

  // Trạng thái phân hệ Biểu Tượng Nổi 3D & Thân Neo
  const [hydroGeojson, setHydroGeojson] = useState<HydrologyFeatureCollection | null>(null);
  const [showSymbolsLayer, setShowSymbolsLayer] = useState(true);
  const [showAnchorStems, setShowAnchorStems] = useState(true);
  const [selectedFeature, setSelectedFeature] = useState<HydrologyFeature | null>(null);
  const [symbolRegionFilter, setSymbolRegionFilter] = useState<'all' | 'Khanh Hoa' | 'Ninh Thuan'>('all');
  const [internalReservoirModal, setInternalReservoirModal] = useState<ReservoirTelemetry | null>(null);

  // Trạng thái Mạng Sông 6 Lớp Đa Tầng
  const [showStrahlerRivers, setShowStrahlerRivers] = useState<boolean>(true);
  const [strahlerFilterMode, setStrahlerFilterMode] = useState<StrahlerFilterType>('all');
  const [selectedStrahlerRiver, setSelectedStrahlerRiver] = useState<StrahlerRiverProperties | null>(null);
  const [showHydroBanks, setShowHydroBanks] = useState<boolean>(true);
  const [showHydroWaterSurface, setShowHydroWaterSurface] = useState<boolean>(true);
  const [showHydroBathymetry, setShowHydroBathymetry] = useState<boolean>(false);
  const [showHydroCoastalBathymetry, setShowHydroCoastalBathymetry] = useState<boolean>(false);
  const [showHydroFloodDepth, setShowHydroFloodDepth] = useState<boolean>(false);
  const [naturalWaterMode, setNaturalWaterMode] = useState<boolean>(true);
  const [hydroFloodScenario, setHydroFloodScenario] = useState<'all' | 'RP10' | 'RP50' | 'RP100'>('all');
  const [selectedBathymetryStationId, setSelectedBathymetryStationId] = useState<string | null>(null);
  const [showCrossSectionModal, setShowCrossSectionModal] = useState<boolean>(false);
  const [showGeoAIModal, setShowGeoAIModal] = useState<boolean>(false);
  const [showPhysicalScenarioModal, setShowPhysicalScenarioModal] = useState<boolean>(false);

  // Dòng Thời Gian Lũ Tương Lai & Đối Chiếu Sentinel-1 SAR
  const [timelineHour, setTimelineHour] = useState<number>(0);
  const [timelinePlaying, setTimelinePlaying] = useState<boolean>(false);
  const [timelineSpeed, setTimelineSpeed] = useState<1 | 2 | 5>(1);
  const [showSatelliteCompare, setShowSatelliteCompare] = useState<boolean>(false);
  const [showStreamflowVectors, setShowStreamflowVectors] = useState<boolean>(true);
  const [showCriticalInfra, setShowCriticalInfra] = useState<boolean>(true);
  const [showFloodForecastModal, setShowFloodForecastModal] = useState<boolean>(false);
  const [forecastInitialTab, setForecastInitialTab] = useState<'timeline' | 'auto_history'>('timeline');
  const [forecastRefreshNonce, setForecastRefreshNonce] = useState<number>(0);
  const [webglContextLost, setWebglContextLost] = useState<boolean>(false);
  const [showWhatIfModal, setShowWhatIfModal] = useState<boolean>(false);
  const [whatIfScenario, setWhatIfScenario] = useState<FloodScenarioParams>({
    rainfallMultiplier: 1.0,
    reservoirAdjustments: {},
    externalBias_m: 0.0,
    hasFlood: false, // Thực tế hôm nay 30/11: Không có lũ -> Hiển thị mực nước ban đầu
  });
  const [historicalEventId, setHistoricalEventId] = useState<string | null>(null);
  const [historicalSpeed, setHistoricalSpeed] = useState<HistoricalReplaySpeed>(0.5);
  const [distinguishPluvialColor, setDistinguishPluvialColor] = useState<boolean>(false);
  const [isTimelineMinimized, setIsTimelineMinimized] = useState<boolean>(false);
  const isTimelineExpanded = activeTool === 'timeline' && !isTimelineMinimized;

  // Vòng lặp playback tập trung cho cả Tái Hiện Lũ Lịch Sử (HUD phải) và Timeline (dưới đáy)
  useEffect(() => {
    if (!timelinePlaying) return;

    const qPreset = GRAPHICS_QUALITY_PRESETS[graphicsQuality];
    const isHistorical = Boolean(historicalEventId);
    const stepHours = isHistorical
      ? historicalSpeed === 2
        ? Math.max(0.5, qPreset.replayStepHours * 2)
        : historicalSpeed === 1
          ? Math.max(0.25, qPreset.replayStepHours)
          : qPreset.replayStepHours
      : timelineSpeed === 5
        ? 1.0
        : timelineSpeed === 2
          ? 0.5
          : Math.max(0.25, qPreset.replayStepHours);
    const intervalMs = graphicsQuality === 'low' ? 200 : graphicsQuality === 'medium' ? 160 : isHistorical ? 130 : 120;

    const timer = window.setInterval(() => {
      setTimelineHour((cur) => {
        if (isHistorical) {
          if (cur >= 72) {
            setTimelinePlaying(false);
            return 72;
          }
          const next = Math.min(72, Math.round((cur + stepHours) * 100) / 100);
          if (next >= 72) {
            setTimelinePlaying(false);
          }
          return next;
        }
        return cur >= 72 ? -24 : Math.min(72, Math.round((cur + stepHours) * 100) / 100);
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [timelinePlaying, historicalEventId, historicalSpeed, timelineSpeed, graphicsQuality]);

  const handleSelectHistoricalEvent = useCallback(
    (event: HistoricalFloodEvent) => {
      setHistoricalEventId(event.id);
      const nextScenario: FloodScenarioParams = {
        rainfallMultiplier: 1.0,
        reservoirAdjustments: {},
        externalBias_m: 0.0,
        hasFlood: true,
        pluvialPonding: true,
        historicalEventId: event.id,
        distinguishPluvialColor,
      };
      setWhatIfScenario(nextScenario);
      appStore.setWhatIfScenario({
        rainfallMultiplier: 1.0,
        reservoirAdjustments: {},
        externalBias_m: 0.0,
        hasFlood: true,
      });
      setTimelineHour(0.25);
      setTimelinePlaying(true);

      // Tính trước các khung giờ nguyên vào bộ đệm để tua/phát lại mượt mà
      if (hydroFloodSpreadEngine.isLoaded()) {
        hydroFloodSpreadEngine.precomputeHistoricalFrames(event.id, distinguishPluvialColor);
      }

      // Nếu đang nhìn toàn tỉnh ở xa, tự bay vào vùng Nha Trang ở độ cao bao quát
      const curZoom = mapRef.current?.getZoom() ?? 8.6;
      if (curZoom < 10.5) {
        flyTo([109.145, 12.245], 11.8, 52, -15);
      }
    },
    [distinguishPluvialColor, flyTo]
  );

  const handleToggleDistinguishPluvial = useCallback(() => {
    setDistinguishPluvialColor((prev) => {
      const next = !prev;
      setWhatIfScenario((sc) => ({
        ...sc,
        distinguishPluvialColor: next,
      }));
      return next;
    });
  }, []);

  const handleFlyToHistoricalArea = useCallback(
    (area: HistoricalFloodArea) => {
      flyTo(area.coordinates, area.cameraZoom, area.cameraPitch, area.cameraBearing);
    },
    [flyTo]
  );

  // Chuyển đổi giữa trạng thái Thực tế (Không có lũ / ban đầu) và Mô phỏng lũ AI
  const handleToggleFloodMode = useCallback(() => {
    setWhatIfScenario((prev) => {
      const currentHasFlood = prev.hasFlood ?? false;
      const nextHasFlood = !currentHasFlood;
      const mult = nextHasFlood ? ((prev.rainfallMultiplier ?? 1.0) > 1.0 ? prev.rainfallMultiplier! : 1.0) : 1.0;
      const next: FloodScenarioParams = {
        ...prev,
        hasFlood: nextHasFlood,
        pluvialPonding: nextHasFlood ? prev.pluvialPonding : false,
        historicalEventId: nextHasFlood ? prev.historicalEventId : undefined,
        rainfallMultiplier: mult,
        reservoirAdjustments: prev.reservoirAdjustments ?? {},
        externalBias_m: prev.externalBias_m ?? 0.0,
      };
      appStore.setWhatIfScenario({
        rainfallMultiplier: mult,
        reservoirAdjustments: next.reservoirAdjustments ?? {},
        externalBias_m: next.externalBias_m ?? 0.0,
        hasFlood: nextHasFlood,
      });
      if (nextHasFlood) {
        if (timelineHour <= 0 || timelineHour >= 72) {
          setTimelineHour(12);
        }
      } else {
        setHistoricalEventId(null);
        setTimelinePlaying(false);
        setTimelineHour(0);
      }
      return next;
    });
  }, [timelineHour]);

  const {
    consent: userLocationConsent,
    userLocation,
    status: userLocationStatus,
    errorMessage: userLocationError,
    radiusMeters: userInspectionRadiusM,
    floodSummary: userFloodSummary,
    weather: userPointWeather,
    weatherLoading: userWeatherLoading,
    isInspectorOpen: isUserInspectorOpen,
    setIsInspectorOpen: setIsUserInspectorOpen,
    isPinningMode: isPinningUserLocation,
    acceptLocationConsent,
    declineLocationConsent,
    handleTogglePinMode: handleToggleUserPinMode,
    handleChangeRadius: handleChangeUserRadius,
    flyToUser,
    requestGpsAndFly,
    locateAndFlyToUser,
    refreshWeather: refreshUserWeather,
  } = useUserLocationMonitor({
    map: mapRef.current,
    isMapLoaded: isLoaded,
    timelineHour,
    whatIfScenario,
    flyTo,
  });

  // Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán
  const [showFloodHazardLayer, setShowFloodHazardLayer] = useState<boolean>(false);
  const [showEvacNetworkLayer, setShowEvacNetworkLayer] = useState<boolean>(false);
  const [showFloodBillboards, setShowFloodBillboards] = useState<boolean>(true);
  const isHoverLayerActiveRef = useRef<boolean>(false);
  isHoverLayerActiveRef.current = showFloodHazardLayer || showSatelliteCompare;
  const [floodScenario, setFloodScenario] = useState<FloodScenario>('all');
  const [floodDepthClass, setFloodDepthClass] = useState<FloodDepthClass>('all');
  const [selectedFloodZone, setSelectedFloodZone] = useState<FloodZoneProperties | null>(null);
  const [selectedEmergencyShelter, setSelectedEmergencyShelter] = useState<EmergencyShelter | null>(null);
  const [selectedShelterCoords, setSelectedShelterCoords] = useState<[number, number] | null>(null);
  const [selectedEvacRoute, setSelectedEvacRoute] = useState<EvacuationRoute | null>(null);

  // Kiểm tra thông tin vị trí khi người dùng nhấn đúp chuột 2 lần trên bản đồ 3D
  const [inspectedPointData, setInspectedPointData] = useState<PointInspectionData | null>(null);
  const inspectedPointDataRef = useRef<PointInspectionData | null>(null);
  inspectedPointDataRef.current = inspectedPointData;
  const inspectedPointHintsRef = useRef<PointInspectionHints | undefined>(undefined);
  const inspectReqSeqRef = useRef<number>(0);
  const inspectWeatherSeqRef = useRef<number>(0);
  const activeToolRef = useRef<ActiveToolType>(activeTool);
  activeToolRef.current = activeTool;
  const timelineHourRef = useRef<number>(timelineHour);
  timelineHourRef.current = timelineHour;
  const whatIfScenarioRef = useRef<FloodScenarioParams>(whatIfScenario);
  whatIfScenarioRef.current = whatIfScenario;

  const clearOtherMobileFeatures = useCallback(
    (
      keep:
        | 'openmeteo'
        | 'tool'
        | 'basemap'
        | 'search'
        | 'point_inspect'
        | 'user_location'
        | 'smart_badge'
        | 'modal',
      nextTool?: ActiveToolType
    ) => {
      if (!isMobileRef.current) return;
      if (keep !== 'openmeteo') setIsOpenMeteoHidden(true);
      if (keep !== 'tool') {
        setActiveTool(null);
        setTimelinePlaying(false);
        setIsTimelineMinimized(false);
      }
      if (keep !== 'basemap') setShowBasemapSubmenu(false);
      if (keep !== 'point_inspect') closeInspectedPointRef.current();
      if (keep !== 'user_location') setIsUserInspectorOpen(false);
      if (keep !== 'smart_badge') setSelectedFeature(null);
      if (!(keep === 'tool' && nextTool === 'strahler_rivers')) {
        setSelectedStrahlerRiver(null);
      }
      if (keep !== 'modal') {
        setShowFloodForecastModal(false);
        setShowGeoAIModal(false);
        setShowPhysicalScenarioModal(false);
        setShowWhatIfModal(false);
        setShowCrossSectionModal(false);
        setInternalReservoirModal(null);
      }
    },
    [setIsUserInspectorOpen]
  );

  const inspectMapPoint = useCallback(
    (lon: number, lat: number, hints?: PointInspectionHints) => {
      clearOtherMobileFeatures('point_inspect');
      const reqId = ++inspectReqSeqRef.current;
      const weatherReqId = ++inspectWeatherSeqRef.current;
      inspectedPointHintsRef.current = hints;
      setSelectedFeature(null);

      const initialSnapshot = pointLocationInspectorService.buildSynchronousSnapshot(
        lon,
        lat,
        timelineHourRef.current,
        whatIfScenarioRef.current,
        hints
      );

      // Cập nhật điểm ghim lên bản đồ WebGL ngay lập tức trước khi React render card
      if (mapRef.current) {
        InspectedPointController.updatePoint(
          mapRef.current,
          initialSnapshot.lon,
          initialSnapshot.lat,
          initialSnapshot.flood.status
        );
      }

      setInspectedPointData({
        ...initialSnapshot,
        weather: null,
        weatherLoading: true,
      });

      // Chỉ nạp thêm ĐVHC, vùng nguy cơ HEC-RAS, mặt nước hồ/vịnh hoặc raster thủy văn nếu còn thiếu
      if (!pointLocationInspectorService.isAllDataLoaded() || !hydroFloodSpreadEngine.isLoaded()) {
        Promise.all([
          pointLocationInspectorService.ensureAdminUnitsLoaded(),
          pointLocationInspectorService.ensureHazardZonesLoaded(),
          pointLocationInspectorService.ensureWaterBodiesLoaded(),
          hydroFloodSpreadEngine.ensureLoaded().catch(() => {}),
        ]).then(() => {
          if (reqId !== inspectReqSeqRef.current) return;
          const refreshed = pointLocationInspectorService.buildSynchronousSnapshot(
            lon,
            lat,
            timelineHourRef.current,
            whatIfScenarioRef.current,
            hints
          );
          if (mapRef.current) {
            InspectedPointController.updatePoint(
              mapRef.current,
              refreshed.lon,
              refreshed.lat,
              refreshed.flood.status
            );
          }
          setInspectedPointData((prev) =>
            prev
              ? {
                  ...refreshed,
                  weather: prev.weather,
                  weatherLoading: prev.weatherLoading,
                }
              : null
          );
        });
      }

    // Tải nhiệt độ & lượng mưa thời gian thực tại tọa độ vừa nhấn đúp
    pointLocationInspectorService
      .fetchPointWeather(lat, lon)
      .then((weatherData) => {
        if (weatherReqId !== inspectWeatherSeqRef.current) return;
        setInspectedPointData((prev) =>
          prev
            ? {
                ...prev,
                weather: weatherData,
                weatherLoading: false,
              }
            : null
        );
      })
      .catch(() => {
        if (weatherReqId !== inspectWeatherSeqRef.current) return;
        setInspectedPointData((prev) =>
          prev ? { ...prev, weatherLoading: false } : null
        );
      });
  }, []);

  const inspectMapPointRef = useRef(inspectMapPoint);
  inspectMapPointRef.current = inspectMapPoint;

  const refreshInspectedPointWeather = useCallback(() => {
    if (!inspectedPointData) return;
    const weatherReqId = ++inspectWeatherSeqRef.current;
    const { lat, lon } = inspectedPointData;
    setInspectedPointData((prev) => (prev ? { ...prev, weatherLoading: true } : null));
    pointLocationInspectorService
      .fetchPointWeather(lat, lon)
      .then((weatherData) => {
        if (weatherReqId !== inspectWeatherSeqRef.current) return;
        setInspectedPointData((prev) =>
          prev ? { ...prev, weather: weatherData, weatherLoading: false } : null
        );
      })
      .catch(() => {
        if (weatherReqId !== inspectWeatherSeqRef.current) return;
        setInspectedPointData((prev) => (prev ? { ...prev, weatherLoading: false } : null));
      });
  }, [inspectedPointData]);

  // Nạp lười ĐVHC, vùng ngập HEC-RAS & đa giác mặt nước: chỉ tải khi người dùng tra cứu điểm (inspectMapPoint)
  // thay vì tải dồn ngay khi mở trang.

  // Tự động cập nhật trạng thái ngập của vị trí đang mở khi thay đổi timeline / kịch bản lũ
  useEffect(() => {
    setInspectedPointData((prev) => {
      if (!prev) return null;
      const refreshed = pointLocationInspectorService.buildSynchronousSnapshot(
        prev.lon,
        prev.lat,
        timelineHour,
        whatIfScenario,
        inspectedPointHintsRef.current
      );
      return {
        ...refreshed,
        weather: prev.weather,
        weatherLoading: prev.weatherLoading,
      };
    });
  }, [timelineHour, whatIfScenario]);

  // Đồng bộ chấm ghim vị trí đang kiểm tra lên bản đồ 3D
  useEffect(() => {
    if (!mapRef.current || !isLoaded) return;
    InspectedPointController.updatePoint(
      mapRef.current,
      inspectedPointData?.lon ?? null,
      inspectedPointData?.lat ?? null,
      inspectedPointData?.flood.status ?? 'dry'
    );
  }, [isLoaded, inspectedPointData]);

  const closeInspectedPoint = useCallback(() => {
    inspectReqSeqRef.current++;
    inspectWeatherSeqRef.current++;
    inspectedPointHintsRef.current = undefined;
    if (mapRef.current) {
      InspectedPointController.updatePoint(mapRef.current, null, null, 'dry');
    }
    setInspectedPointData(null);
  }, []);

  const closeInspectedPointRef = useRef(closeInspectedPoint);
  closeInspectedPointRef.current = closeInspectedPoint;

  // Nhấn phím Escape để đóng khung thông tin vị trí
  useEffect(() => {
    if (!inspectedPointData) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeInspectedPoint();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [inspectedPointData, closeInspectedPoint]);

  // Phím tắt toàn cục Ctrl + Shift + ~ và sự kiện từ thanh Header để mở nhanh bảng Trạng thái Lũ 3h
  useEffect(() => {
    const openLiveWarnings = () => {
      setForecastInitialTab('auto_history');
      setForecastRefreshNonce((n) => n + 1);
      setShowFloodForecastModal(true);
    };
    const handleFloodRefreshHotkey = (e: KeyboardEvent) => {
      const isTildeKey = e.code === 'Backquote' || e.key === '~' || e.key === '`';
      if (e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey && isTildeKey) {
        e.preventDefault();
        openLiveWarnings();
      }
    };
    window.addEventListener('keydown', handleFloodRefreshHotkey);
    window.addEventListener('fvm:open-live-warnings', openLiveWarnings);
    return () => {
      window.removeEventListener('keydown', handleFloodRefreshHotkey);
      window.removeEventListener('fvm:open-live-warnings', openLiveWarnings);
    };
  }, []);

  // Nạp dữ liệu GeoJSON thủy văn & Đồng bộ Telemetry Stream thời gian thực
  useEffect(() => {
    const telemetryService = TelemetryStreamService.getInstance();
    const unsubscribe = telemetryService.subscribe(() => {
      setHydroGeojson(telemetryService.toGeoJson());
    });
    telemetryService.initialize().then(() => {
      setHydroGeojson(telemetryService.toGeoJson());
    });
    return () => unsubscribe();
  }, []);

  // Phản ứng khi targetCoordinates từ ngoài thay đổi
  useEffect(() => {
    if (targetCoordinates && mapRef.current) {
      flyTo(targetCoordinates.coords, 12.8, 70, -25);
    }
  }, [targetCoordinates, flyTo]);

  // Các callback xử lý tương tác được cố định tham chiếu (useCallback) để tránh re-render thừa
  const handleSelectFeature = useCallback((f: HydrologyFeature) => {
    clearOtherMobileFeatures('smart_badge');
    setInspectedPointData(null);
    setSelectedFeature(f);
  }, [clearOtherMobileFeatures]);

  const handleSelectLandmark = useCallback((coords: [number, number], zoom?: number, pitch?: number) => {
    flyTo(coords, zoom || 12.5, pitch || 58, 0);
  }, [flyTo]);

  const handleFlyToOpenMeteo = useCallback(
    (coords?: [number, number], zoom?: number, pitch?: number, bearing?: number) => {
      flyTo(coords || [109.19, 12.25], zoom ?? 12.0, pitch ?? 55, bearing ?? -10);
    },
    [flyTo]
  );

  const handleSelectRiver = useCallback((river: StrahlerRiverProperties) => {
    if (!ENABLE_HYDRO_6_LAYERS_FEATURE || activeTool === 'river_editor') return;
    clearOtherMobileFeatures('tool', 'strahler_rivers');
    setSelectedStrahlerRiver(river);
    setActiveTool('strahler_rivers');
  }, [activeTool, clearOtherMobileFeatures]);

  const handleSelectLake = useCallback((lake: any) => {
    if (activeTool === 'river_editor') return;
    const telemetryService = TelemetryStreamService.getInstance();
    const cleanName = (lake?.name || '').toLowerCase().replace('hồ', '').replace('đầm', '').trim();
    if (!cleanName) return;
    const found = telemetryService.getReservoirs().find(
      (r: any) => r.id === lake.id || r.name.toLowerCase().includes(cleanName)
    );
    if (found) {
      clearOtherMobileFeatures('modal');
      if (onOpenReservoirDetail) onOpenReservoirDetail(found);
      else setInternalReservoirModal(found);
    }
  }, [activeTool, clearOtherMobileFeatures, onOpenReservoirDetail]);

  const handleSelectStation = useCallback((stId: string) => {
    clearOtherMobileFeatures('modal');
    setSelectedBathymetryStationId(stId);
    setShowCrossSectionModal(true);
  }, [clearOtherMobileFeatures]);

  // Tạo Style hợp nhất cho MapLibre GL (tham chiếu bất biến để không hủy map khi đổi nền / kéo Hillshade)
  const createMapStyle = useCallback(
    () =>
      createUnifiedMapStyle(
        basemapModeRef.current,
        hillshadeSettingsRef.current,
        satelliteProviderRef.current
      ),
    []
  );

  // Khởi tạo MapLibre một lần duy nhất
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    // Đăng ký Protocol khanhhoa-dem:// để tắt độ cao 3D các vùng ngoài ranh giới Khánh Hòa
    registerKhanhHoaDemProtocol(maplibregl);

    const qPreset = GRAPHICS_QUALITY_PRESETS[graphicsQualityRef.current];
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: createMapStyle(),
      center: DEFAULT_CAMERA.CENTER,
      zoom: DEFAULT_CAMERA.ZOOM,
      pitch: Math.min(DEFAULT_CAMERA.PITCH, qPreset.maxPitch),
      bearing: DEFAULT_CAMERA.BEARING,
      ...MAPLIBRE_SMOOTH_PERF_OPTIONS,
      maxPitch: qPreset.maxPitch,
      pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, qPreset.maxPixelRatio) : 1,
      canvasContextAttributes: {
        antialias: qPreset.antialias,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      },
    });

    map.touchZoomRotate.enable();
    map.touchPitch.enable();
    mapRef.current = map;

    map.on('load', () => {
      try {
        const activePreset = GRAPHICS_QUALITY_PRESETS[graphicsQualityRef.current];
        map.setTerrain({ source: 'terrain-source', exaggeration: activePreset.defaultExaggeration });
        applyBasemapModeToMap(map, basemapModeRef.current, hillshadeSettingsRef.current);
        RiverLayersController.setWaterQualityLow(map, activePreset.tier === 'low');
        // Thiết lập các lớp ranh giới Tỉnh Khánh Hòa và Mặt nạ che vùng ngoài
        setupKhanhHoaBoundaryLayers(map);
        InspectedPointController.setupLayers(map);
      } catch (err) {
        console.warn('Lỗi bật 3D terrain:', err);
      }
      setIsLoaded(true);
    });

    const handleInspectedStyleLoad = () => {
      InspectedPointController.setupLayers(map);
    };
    map.on('style.load', handleInspectedStyleLoad);

    // Nhấn chuột 2 lần (dblclick) vào bản đồ:
    // - Nếu khung thông tin đang hiển thị -> tắt khung thông tin
    // - Nếu khung thông tin chưa mở -> xác định vùng (núi/sông/biển/hồ/đất) và mở khung thông tin
    const handleMapDblClick = (e: maplibregl.MapMouseEvent) => {
      if (activeToolRef.current === 'river_editor') return;
      e.preventDefault();

      if (inspectedPointDataRef.current) {
        closeInspectedPointRef.current();
        return;
      }

      const candidateWaterLayers = [
        RIVER_LAYERS.WATER_POLY_FILL,
        RIVER_LAYERS.RIVER_LINE,
        RIVER_LAYERS.RIVER_GLOW,
        RIVER_LAYERS.GEBCO_FILL,
      ].filter((id) => Boolean(map.getLayer(id)));

      let hints: PointInspectionHints | undefined;
      if (candidateWaterLayers.length > 0) {
        const hits = map.queryRenderedFeatures(e.point, {
          layers: candidateWaterLayers,
        });
        if (hits && hits.length > 0) {
          const hit = hits[0];
          const layerId = hit.layer?.id;
          const props = hit.properties || {};
          const rawName = (props.name || props.river_system || null) as string | null;
          if (layerId === RIVER_LAYERS.WATER_POLY_FILL) {
            const typeText = `${props.water_body_type || ''} ${rawName || ''}`.toLowerCase();
            hints = {
              mapHitZone:
                typeText.includes('vịnh') && !typeText.includes('đầm')
                  ? 'ocean'
                  : typeText.includes('sông') && !typeText.includes('hồ')
                    ? 'river'
                    : 'lake',
              waterBodyName: rawName,
            };
          } else if (
            layerId === RIVER_LAYERS.RIVER_LINE ||
            layerId === RIVER_LAYERS.RIVER_TRENCH ||
            layerId === RIVER_LAYERS.RIVER_GLOW
          ) {
            hints = { mapHitZone: 'river', waterBodyName: rawName };
          } else if (layerId === RIVER_LAYERS.GEBCO_FILL) {
            hints = { mapHitZone: 'ocean', waterBodyName: rawName || 'Biển Đông' };
          }
        }
      }

      inspectMapPointRef.current(e.lngLat.lng, e.lngLat.lat, hints);
    };
    map.on('dblclick', handleMapDblClick);

    let hoverRafId: number | null = null;
    let lastHoverEvent: any = null;
    let lastHoverCheckMs = 0;
    let lastHoverTitle = '';
    let lastHoverX = -999;
    let lastHoverY = -999;

    const processHoverCheck = () => {
      hoverRafId = null;
      if (!isHoverLayerActiveRef.current) {
        if (lastHoverTitle !== '') {
          lastHoverTitle = '';
          setHoverAlertData((prev) => (prev !== null ? null : prev));
        }
        return;
      }
      const now = performance.now();
      if (now - lastHoverCheckMs < 75) return;
      lastHoverCheckMs = now;

      const e = lastHoverEvent;
      if (!e || !mapRef.current) return;
      if (mapRef.current.isMoving() || mapRef.current.isZooming()) return;

      const candidateLayers = ['fvm-flood-hazard-fill', 'fvm-hydro-sar-fill'].filter((id) => {
        const layer = map.getLayer(id);
        if (!layer) return false;
        return map.getLayoutProperty(id, 'visibility') === 'visible';
      });
      if (candidateLayers.length === 0) {
        if (lastHoverTitle !== '') {
          lastHoverTitle = '';
          setHoverAlertData((prev) => (prev !== null ? null : prev));
        }
        return;
      }

      const hits = map.queryRenderedFeatures(e.point, { layers: candidateLayers });
      if (hits && hits.length > 0) {
        const p = hits[0].properties || {};
        const title = String(p.zone_name || p.name || 'Vùng Rủi Ro Ngập Lụt');
        const sx = Math.round(e.point.x);
        const sy = Math.round(e.point.y);
        if (
          title === lastHoverTitle &&
          Math.abs(sx - lastHoverX) < 12 &&
          Math.abs(sy - lastHoverY) < 12
        ) {
          return;
        }
        lastHoverTitle = title;
        lastHoverX = sx;
        lastHoverY = sy;
        setHoverAlertData({
          type: 'hazard',
          title,
          severity: 'high',
          metrics: [
            { label: 'Mức ngập', value: p.depth_range_m || p.depth_range || '---', highlight: true },
            { label: 'Chu kỳ lặp', value: p.return_period ? `${p.return_period} năm` : '---' },
          ],
          warningMessage: 'Khu vực có nguy cơ ngập sâu theo mô hình tính toán thủy lực.',
          screenPos: { x: sx, y: sy },
        });
        return;
      }
      if (lastHoverTitle !== '') {
        lastHoverTitle = '';
        setHoverAlertData((prev) => (prev !== null ? null : prev));
      }
    };

    const handleHoverMouseMove = (e: any) => {
      if (!isHoverLayerActiveRef.current) return;
      if (map.isMoving() || map.isZooming()) return;
      lastHoverEvent = e;
      if (hoverRafId === null) {
        hoverRafId = requestAnimationFrame(processHoverCheck);
      }
    };

    const handleHoverMouseOut = () => {
      if (hoverRafId !== null) {
        cancelAnimationFrame(hoverRafId);
        hoverRafId = null;
      }
      if (lastHoverTitle !== '') {
        lastHoverTitle = '';
        setHoverAlertData((prev) => (prev !== null ? null : prev));
      }
    };

    map.on('mousemove', handleHoverMouseMove);
    map.on('mouseout', handleHoverMouseOut);

    // Chống treo đen màn hình 3D khi trình duyệt/mobile thu hồi ngữ cảnh WebGL
    const canvasEl = map.getCanvas();
    const handleWebglContextLost = (ev: Event) => {
      ev.preventDefault();
      setWebglContextLost(true);
    };
    const handleWebglContextRestored = () => {
      setWebglContextLost(false);
      try {
        map.triggerRepaint();
      } catch {
        // bỏ qua nếu map đang hủy
      }
    };
    canvasEl.addEventListener('webglcontextlost', handleWebglContextLost, false);
    canvasEl.addEventListener('webglcontextrestored', handleWebglContextRestored, false);

    // Theo dõi kích thước container mà không gây forced layout reflow trong render()
    const containerEl = mapContainerRef.current;
    const syncContainerSize = () => {
      if (!containerEl) return;
      containerSizeRef.current = {
        width: containerEl.clientWidth || 1200,
        height: containerEl.clientHeight || 840,
      };
    };
    syncContainerSize();
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && containerEl
        ? new ResizeObserver(syncContainerSize)
        : null;
    if (resizeObserver && containerEl) {
      resizeObserver.observe(containerEl);
    }

    return () => {
      if (hoverRafId !== null) cancelAnimationFrame(hoverRafId);
      resizeObserver?.disconnect();
      canvasEl.removeEventListener('webglcontextlost', handleWebglContextLost);
      canvasEl.removeEventListener('webglcontextrestored', handleWebglContextRestored);
      map.off('mousemove', handleHoverMouseMove);
      map.off('mouseout', handleHoverMouseOut);
      map.off('dblclick', handleMapDblClick);
      map.off('style.load', handleInspectedStyleLoad);
      InspectedPointController.cleanup(map);
      map.remove();
      mapRef.current = null;
    };
  }, [createMapStyle]);

  const applyQualityTier = useCallback(
    (tier: GraphicsQualityTier, isAutoDowngrade = false) => {
      setGraphicsQuality(tier);
      saveGraphicsQualityPreference(tier);
      const preset = GRAPHICS_QUALITY_PRESETS[tier];

      setHillshadeSettings((prev) => {
        const next = { ...prev, enabled: preset.hillshadeEnabled };
        if (mapRef.current && isLoaded) {
          applyHillshadeSettingsToMap(mapRef.current, next, basemapModeRef.current);
        }
        return next;
      });
      setExaggeration(preset.defaultExaggeration);

      if (mapRef.current && isLoaded) {
        const map = mapRef.current as any;
        try {
          if (typeof map.setPixelRatio === 'function') {
            map.setPixelRatio(
              typeof window !== 'undefined'
                ? Math.min(window.devicePixelRatio || 1, preset.maxPixelRatio)
                : 1
            );
          }
          if (typeof map.setMaxPitch === 'function') {
            map.setMaxPitch(preset.maxPitch);
          }
          RiverLayersController.setWaterQualityLow(mapRef.current, tier === 'low');
        } catch {
          // ignore if mock map
        }
      }

      if (isAutoDowngrade) {
        setQualityNotice(`Đã giảm chất lượng đồ họa xuống mức ${preset.label} để mượt hơn`);
      }
    },
    [isLoaded]
  );

  // Đo FPS trung bình trong 3 giây đầu sau khi nạp bản đồ: nếu < 30 FPS thì tự động hạ một mức
  useEffect(() => {
    if (!isLoaded || typeof window === 'undefined') return;
    let rafId = 0;
    let frames = 0;
    const start = performance.now();

    const tick = (now: number) => {
      frames++;
      if (now - start >= 3000) {
        const avgFps = (frames * 1000) / Math.max(1, now - start);
        if (avgFps < 30) {
          const nextTier = stepDownGraphicsQuality(graphicsQualityRef.current);
          if (nextTier) {
            applyQualityTier(nextTier, true);
          }
        }
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isLoaded, applyQualityTier]);

  // Đổi chế độ bản đồ nền tức thời (Zero-Reload: không hủy layer hay WebGL context)
  const switchBasemap = useCallback((newMode: BasemapMode) => {
    setBasemapMode(newMode);
    appStore.setBasemapMode(newMode);
    if (!mapRef.current || !isLoaded) return;
    applyBasemapModeToMap(mapRef.current, newMode, hillshadeSettingsRef.current);
  }, [isLoaded]);

  // Đổi nguồn ảnh vệ tinh thủ công (giữ chế độ nền vệ tinh)
  const switchSatelliteProvider = useCallback((nextProvider: SatelliteProviderId) => {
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
  }, [isLoaded, autoRotateSatellite]);

  // Tự động xoay nguồn ảnh vệ tinh mỗi 5 tiếng (không đổi sang nền màu hay nền đen)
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
  }, [autoRotateSatellite, lastSatelliteChangedAt, isLoaded]);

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

  // Toàn màn hình (Fullscreen)
  const toggleFullscreen = useCallback(() => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => { });
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => { });
    }
  }, []);

  // Lắng nghe tín hiệu đồng bộ từ River Studio độc lập (luôn force áp dụng + làm mới WebGL 3D)
  useEffect(() => {
    const handleApplyFromStudio = async () => {
      if (!mapRef.current) return;
      const manager = RiverExportManager.getInstance();
      await manager.applyToRuntimeMap(mapRef.current, { force: true });
      RiverLayersController.refreshWaterSurfaceGeometry(mapRef.current);
      if (typeof mapRef.current.triggerRepaint === 'function') {
        mapRef.current.triggerRepaint();
      }
    };
    window.addEventListener('fvm:apply-river-to-main', handleApplyFromStudio);
    window.addEventListener('fvm:river-data-updated', handleApplyFromStudio);
    return () => {
      window.removeEventListener('fvm:apply-river-to-main', handleApplyFromStudio);
      window.removeEventListener('fvm:river-data-updated', handleApplyFromStudio);
    };
  }, []);

  const hasMobileAnyModal =
    showFloodForecastModal ||
    showGeoAIModal ||
    showPhysicalScenarioModal ||
    showWhatIfModal ||
    showCrossSectionModal ||
    Boolean(internalReservoirModal);

  const hasMobileNonOpenMeteoFeature =
    isMobile &&
    (activeTool !== null ||
      Boolean(selectedStrahlerRiver) ||
      showBasemapSubmenu ||
      Boolean(inspectedPointData) ||
      isUserInspectorOpen ||
      Boolean(selectedFeature) ||
      isSearchOpenMobile ||
      hasMobileAnyModal);

  const hasMobileFocusedFeature =
    hasMobileNonOpenMeteoFeature || (isMobile && !isOpenMeteoHidden);

  const handleSearchOpenChange = useCallback(
    (open: boolean) => {
      if (!isMobileRef.current) return;
      setIsSearchOpenMobile(open);
      if (open) {
        clearOtherMobileFeatures('search');
      }
    },
    [clearOtherMobileFeatures]
  );

  const handleToggleOpenMeteoHidden = useCallback(
    (hidden: boolean) => {
      if (!hidden) {
        clearOtherMobileFeatures('openmeteo');
      }
      setIsOpenMeteoHidden(hidden);
    },
    [clearOtherMobileFeatures]
  );

  const handleToggleBasemapSubmenu = useCallback(
    (show: boolean) => {
      if (show) {
        clearOtherMobileFeatures('basemap');
      }
      setShowBasemapSubmenu(show);
    },
    [clearOtherMobileFeatures]
  );

  const handleSelectSearchLocation = useCallback(
    (coords: [number, number], zoom?: number, pitch?: number) => {
      flyTo(coords, zoom || 13.5, pitch || 60, 0);
    },
    [flyTo]
  );

  const handleSelectEvacShelter = useCallback(
    (shelter: EmergencyShelter, coords: [number, number]) => {
      setSelectedEmergencyShelter(shelter);
      setSelectedShelterCoords(coords);
    },
    []
  );

  const handleSelectCriticalPOI = useCallback(
    (poi: any) => {
      if (poi && poi.coordinates) flyTo(poi.coordinates, 13.5, 60, 0);
    },
    [flyTo]
  );

  const handleSelectHotspot = useCallback((hotspot: any) => {
    console.log('[FVM 3D Hotspot]', hotspot.name, hotspot.alert_level);
  }, []);

  const handleFloodRiskDetected = useCallback((hasRisk: boolean) => {
    setWhatIfScenario((prev) => (prev.hasFlood === hasRisk ? prev : { ...prev, hasFlood: hasRisk }));
  }, []);

  const handleCloseSmartBadge = useCallback(() => setSelectedFeature(null), []);

  const handleOpenBadgeReservoirDetail = useCallback(
    (feature: HydrologyFeature) => {
      const service = TelemetryStreamService.getInstance();
      const found = service.getReservoirs().find((r) => r.id === feature.properties.id);
      if (found) {
        if (onOpenReservoirDetail) onOpenReservoirDetail(found);
        else setInternalReservoirModal(found);
      }
    },
    [onOpenReservoirDetail]
  );

  const handleToggleElevationHUDFromDock = useCallback(() => {
    if (isMobileRef.current) {
      clearOtherMobileFeatures('tool');
    }
    setShowElevationHUD((prev) => !prev);
  }, [clearOtherMobileFeatures]);

  const handleToggleToolFromDock = useCallback(
    (tool: ActiveToolType) => {
      setShowBasemapSubmenu(false);
      if (tool === 'forecast') {
        clearOtherMobileFeatures('modal');
        setForecastInitialTab('timeline');
        setShowFloodForecastModal(true);
        if (!isMobileRef.current) setActiveTool('timeline');
      } else if (tool === 'geoai') {
        clearOtherMobileFeatures('modal');
        setShowGeoAIModal(true);
        setActiveTool(null);
      } else if (tool === 'physics_scenario') {
        clearOtherMobileFeatures('modal');
        setShowPhysicalScenarioModal(true);
        setActiveTool(null);
      } else if (tool === 'sitrep') {
        clearOtherMobileFeatures('tool', 'sitrep');
        try {
          if (mapRef.current) {
            mapRef.current.once('render', () => {
              if (mapRef.current) {
                setMapSnapshotUri(mapRef.current.getCanvas().toDataURL('image/png'));
              }
            });
            mapRef.current.triggerRepaint();
          }
        } catch (err) {
          console.warn('Lỗi snapshot SitRep:', err);
        }
        setActiveTool('sitrep');
      } else if (tool === 'whatif') {
        if (ENABLE_FLOOD_SIMULATION_FEATURE) {
          clearOtherMobileFeatures('modal');
          setShowWhatIfModal(true);
        }
      } else if (tool === 'hazard') {
        setActiveTool((cur) => {
          const next = cur === 'hazard' ? null : 'hazard';
          if (next) clearOtherMobileFeatures('tool', 'hazard');
          if (next === 'hazard') setShowFloodHazardLayer(true);
          return next;
        });
      } else {
        setActiveTool((cur) => {
          const next = cur === tool ? null : tool;
          if (next) clearOtherMobileFeatures('tool', next);
          return next;
        });
      }
    },
    [clearOtherMobileFeatures]
  );

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-950">
      {/* Container WebGL Canvas */}
      <div ref={mapContainerRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Thanh Tìm Kiếm Thông Minh & Hotspot Chips */}
      <div
        className={`absolute top-3 sm:top-4 left-2.5 right-14 sm:left-4 sm:right-24 z-20 items-center gap-2 pointer-events-none ${
          hasMobileFocusedFeature && !isSearchOpenMobile ? 'hidden sm:flex' : 'flex'
        }`}
      >
        <div className="pointer-events-auto w-full sm:w-auto">
          <SmartSearchBar
            onSelectLocation={handleSelectSearchLocation}
            onOpenChange={handleSearchOpenChange}
          />
        </div>

        <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto py-0.5 pointer-events-auto">
          {ENABLE_USER_LOCATION_FEATURE && userLocationConsent === 'accepted' && (
            <button
              onClick={() => {
                clearOtherMobileFeatures('user_location');
                locateAndFlyToUser();
              }}
              className={`px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-semibold transition shadow-sm whitespace-nowrap border ${
                isUserInspectorOpen
                  ? 'bg-sky-600/80 text-white border-sky-400/60'
                  : 'text-sky-300 border-sky-500/30 hover:text-white hover:border-sky-400/60 hover:bg-sky-900/60'
              }`}
              title="Bay tới gần vị trí của bạn & xem ngập lụt - mưa - gió"
            >
              📍 Vị trí của tôi
            </button>
          )}
          {[
            { label: '🌐 Toàn cảnh', coords: DEFAULT_CAMERA.CENTER, zoom: DEFAULT_CAMERA.ZOOM, pitch: DEFAULT_CAMERA.PITCH },
            { label: 'Nha Trang', coords: [109.1967, 12.2388] as [number, number], zoom: 12.8, pitch: 58 },
            { label: 'Ninh Hòa', coords: [109.1306, 12.4961] as [number, number], zoom: 12.5, pitch: 55 },
            { label: 'Diên Khánh', coords: [109.0944, 12.2611] as [number, number], zoom: 12.5, pitch: 60 },
            { label: 'Cam Ranh', coords: [109.1417, 11.9167] as [number, number], zoom: 12.8, pitch: 55 },
            { label: 'Phan Rang', coords: [108.9950, 11.5650] as [number, number], zoom: 13.0, pitch: 56 },
          ].map((chip) => (
            <button
              key={chip.label}
              onClick={() => flyTo(chip.coords, chip.zoom, chip.pitch, 0)}
              className="px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-medium text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 hover:bg-slate-900/90 transition shadow-sm whitespace-nowrap"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lớp thông báo khôi phục nhanh khi trình duyệt tạm thu hồi WebGL Context */}
      {webglContextLost && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-4">
          <div className="glass-panel max-w-md w-full p-6 rounded-2xl border border-amber-500/40 text-center space-y-3 shadow-2xl">
            <div className="text-sm font-bold text-amber-300">
              Ngữ cảnh đồ họa 3D (WebGL) tạm bị trình duyệt thu hồi
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Thường xảy ra khi chuyển tab lâu trên điện thoại hoặc GPU thiết bị tự làm mới. Nhấn nút dưới để khôi phục sa bàn 3D ngay lập tức.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-lg"
            >
              Khôi phục Bản đồ 3D
            </button>
          </div>
        </div>
      )}

      {/* Right Toolstrip Dock */}
      <RightToolstripDock
        activeTool={activeTool}
        onToggleTool={handleToggleToolFromDock}
        showHUD={showElevationHUD}
        onToggleHUD={handleToggleElevationHUDFromDock}
        basemapType={basemapMode}
        onChangeBasemap={switchBasemap}
        satelliteProvider={satelliteProvider}
        onChangeSatelliteProvider={switchSatelliteProvider}
        autoRotateSatellite={autoRotateSatellite}
        onToggleAutoRotateSatellite={toggleAutoRotateSatellite}
        nextSatelliteSwitchAt={lastSatelliteChangedAt + BASEMAP_ROTATION_INTERVAL_MS}
        showBasemapSubmenu={showBasemapSubmenu}
        onToggleBasemapSubmenu={handleToggleBasemapSubmenu}
      />

      {/* Slide-in Panels cho Toolstrip */}
      {activeTool === 'terrain' && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
          <div className="pointer-events-auto w-full sm:w-auto flex justify-end">
            <TerrainExaggerationControls
              currentExaggeration={exaggeration}
              onExaggerationChange={setExaggeration}
              onClose={() => setActiveTool(null)}
            />
          </div>
        </div>
      )}

      {activeTool === 'hillshade' && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
          <div className="pointer-events-auto w-full sm:w-auto flex justify-end">
            <HillshadeTerrainLayer
              settings={hillshadeSettings}
              onSettingsChange={(newSettings) => {
                setHillshadeSettings(newSettings);
                if (mapRef.current && isLoaded) {
                  applyHillshadeSettingsToMap(mapRef.current, newSettings, basemapMode);
                }
              }}
              onClose={() => setActiveTool(null)}
            />
          </div>
        </div>
      )}

      {activeTool === 'symbols' && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
          <div
            className="pointer-events-auto glass-panel p-4 rounded-2xl border-emerald-500/30 space-y-3 w-full max-w-[18rem] sm:w-64 max-h-[calc(100dvh-10rem)] overflow-y-auto shadow-2xl shadow-emerald-900/30"
            style={{ background: 'rgba(2,15,10,0.92)', backdropFilter: 'blur(16px)' }}
          >
            <div className="flex items-center justify-between pb-1 border-b border-emerald-900/60">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-emerald-900/60 border border-emerald-700/60">
                  <Radio className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-300">Biểu Tượng Thủy Văn</div>
                  <div className="text-[10px] text-slate-400">Anchor Stems & Cảnh Báo</div>
                </div>
              </div>
              <button
                onClick={() => setActiveTool(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
                title="Đóng"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Biểu Tượng Nổi 3D</span>
              <button
                onClick={() => setShowSymbolsLayer(!showSymbolsLayer)}
                className={`relative w-10 h-5 rounded-full transition-colors ${showSymbolsLayer ? 'bg-emerald-600' : 'bg-slate-700'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${showSymbolsLayer ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Thân Neo Phát Sáng</span>
              <button
                onClick={() => setShowAnchorStems(!showAnchorStems)}
                className={`relative w-10 h-5 rounded-full transition-colors ${showAnchorStems ? 'bg-cyan-600' : 'bg-slate-700'}`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${showAnchorStems ? 'translate-x-5' : 'translate-x-0.5'}`} />
              </button>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Filter className="w-3 h-3" />
                <span>Lọc Theo Vùng</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {(['all', 'Khanh Hoa', 'Ninh Thuan'] as const).map((r) => (
                  <button
                    key={r}
                    onClick={() => setSymbolRegionFilter(r)}
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-medium transition ${symbolRegionFilter === r
                        ? 'bg-emerald-600/80 text-white border border-emerald-500'
                        : 'text-slate-400 border border-slate-700 hover:border-slate-500'
                      }`}
                  >
                    {r === 'all' ? 'Toàn Tỉnh' : r === 'Khanh Hoa' ? 'Phía Bắc' : 'Phía Nam'}
                  </button>
                ))}
              </div>
            </div>

            {hydroGeojson && (
              <div className="pt-1 border-t border-slate-800 space-y-1">
                {[{ key: 'alert3', label: 'Báo Động 3', color: 'text-red-400' }, { key: 'alert2', label: 'Báo Động 2', color: 'text-orange-400' }, { key: 'alert1', label: 'Báo Động 1', color: 'text-yellow-400' }, { key: 'normal', label: 'Dưới BĐ1 (Giả lập)', color: 'text-cyan-400' }].map(({ key, label, color }) => {
                  const count = hydroGeojson.features.filter((f) => f.properties.alert_status === key).length;
                  if (count === 0) return null;
                  return (
                    <div key={key} className="flex justify-between text-[10px]">
                      <span className={color}>{label}</span>
                      <span className="font-mono text-slate-300">{count} điểm</span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {activeTool === 'historical_flood' && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
          <Suspense fallback={null}>
            <HistoricalFloodReplayPanel
            selectedEventId={historicalEventId}
            timelineHour={timelineHour}
            isPlaying={timelinePlaying}
            playbackSpeed={historicalSpeed}
            distinguishPluvialColor={distinguishPluvialColor}
            onSelectEvent={handleSelectHistoricalEvent}
            onChangeHour={(h) => setTimelineHour(h)}
            onTogglePlay={() => {
              if (!timelinePlaying && timelineHour >= 72) {
                setTimelineHour(0.25);
              }
              setTimelinePlaying((p) => !p);
            }}
            onRestartEvent={() => {
              setTimelineHour(0.25);
              setTimelinePlaying(true);
            }}
            onChangeSpeed={(spd) => setHistoricalSpeed(spd)}
            onToggleDistinguishColor={handleToggleDistinguishPluvial}
            onFlyToArea={handleFlyToHistoricalArea}
            onFlyOverview={() =>
              flyTo(DEFAULT_CAMERA.CENTER, DEFAULT_CAMERA.ZOOM, DEFAULT_CAMERA.PITCH, DEFAULT_CAMERA.BEARING)
            }
            onResetBaseline={() => {
              setHistoricalEventId(null);
              setTimelinePlaying(false);
              setTimelineHour(0);
              setWhatIfScenario({
                rainfallMultiplier: 1.0,
                reservoirAdjustments: {},
                externalBias_m: 0.0,
                hasFlood: false,
                pluvialPonding: false,
              });
              appStore.setWhatIfScenario({
                rainfallMultiplier: 1.0,
                reservoirAdjustments: {},
                externalBias_m: 0.0,
                hasFlood: false,
              });
            }}
            onClose={() => setActiveTool(null)}
          />
          </Suspense>
        </div>
      )}

      {/* Bảng Điều Khiển Mạng Sông & Thủy Văn 6 Tầng hoặc khi click chọn */}
      {ENABLE_HYDRO_6_LAYERS_FEATURE && (activeTool === 'strahler_rivers' || selectedStrahlerRiver) && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end animate-in fade-in slide-in-from-right-3 duration-200 pointer-events-none">
          <div className="pointer-events-auto w-full sm:w-auto flex justify-end">
            <Suspense fallback={null}>
              <StrahlerRiverControls
            visible={showStrahlerRivers}
            onToggleVisible={() => setShowStrahlerRivers(!showStrahlerRivers)}
            filterMode={strahlerFilterMode}
            onFilterChange={(mode) => setStrahlerFilterMode(mode)}
            showBanks={showHydroBanks}
            onToggleBanks={() => setShowHydroBanks(!showHydroBanks)}
            showWaterSurface={showHydroWaterSurface}
            onToggleWaterSurface={() => setShowHydroWaterSurface(!showHydroWaterSurface)}
            naturalWaterMode={naturalWaterMode}
            onToggleNaturalWaterMode={() => {
              const next = !naturalWaterMode;
              setNaturalWaterMode(next);
              appStore.setNaturalWaterMode(next);
            }}
            showBathymetry={showHydroBathymetry}
            onToggleBathymetry={() => setShowHydroBathymetry(!showHydroBathymetry)}
            showCoastalBathymetry={showHydroCoastalBathymetry}
            onToggleCoastalBathymetry={() => setShowHydroCoastalBathymetry(!showHydroCoastalBathymetry)}
            onOpenCrossSectionModal={() => setShowCrossSectionModal(true)}
            showFloodDepth={showHydroFloodDepth}
            onToggleFloodDepth={() => setShowHydroFloodDepth(!showHydroFloodDepth)}
            floodScenario={hydroFloodScenario}
            onFloodScenarioChange={(sc) => setHydroFloodScenario(sc)}
            onOpenTimeline={() => setActiveTool('timeline')}
            selectedRiver={selectedStrahlerRiver}
            onCloseSelectedRiver={() => setSelectedStrahlerRiver(null)}
            onFlyToRiver={(river) => {
              let centerCoords = river.clickedCoords;
              if (!centerCoords) {
                const isKhanhHoa = river.province?.includes('Khánh Hòa');
                centerCoords = isKhanhHoa ? [109.12, 12.26] : [108.95, 11.58];
              }
              flyTo(centerCoords, 13.0, 66, -20);
            }}
            onClose={() => {
              setSelectedStrahlerRiver(null);
              if (activeTool === 'strahler_rivers') setActiveTool(null);
            }}
          />
            </Suspense>
          </div>
        </div>
      )}

      {/* Bảng Điều Khiển Rủi Ro Ngập Lụt */}
      {activeTool === 'hazard' && (
        <div className="absolute top-[56px] sm:top-16 left-2.5 right-12 sm:left-auto sm:right-16 z-30 flex justify-end pointer-events-none animate-in fade-in slide-in-from-right-3 duration-200">
          <div className="pointer-events-auto w-full sm:w-auto flex justify-end">
            <Suspense fallback={null}>
              <FloodRiskControls
            showFloodHazard={showFloodHazardLayer}
            onToggleFloodHazard={() => setShowFloodHazardLayer(!showFloodHazardLayer)}
            showEvacNetwork={showEvacNetworkLayer}
            onToggleEvacNetwork={() => setShowEvacNetworkLayer(!showEvacNetworkLayer)}
            scenario={floodScenario}
            onScenarioChange={setFloodScenario}
            depthClass={floodDepthClass}
            onDepthClassChange={setFloodDepthClass}
            selectedZone={selectedFloodZone}
            onCloseZone={() => setSelectedFloodZone(null)}
            selectedShelter={selectedEmergencyShelter}
            selectedShelterCoords={selectedShelterCoords}
            onCloseShelter={() => setSelectedEmergencyShelter(null)}
            selectedRoute={selectedEvacRoute}
            onCloseRoute={() => setSelectedEvacRoute(null)}
            onFlyToCoordinates={(coords, zoom) => flyTo(coords, zoom || 13.8, 65, 0)}
            showBillboards={showFloodBillboards}
            onToggleBillboards={() => setShowFloodBillboards(!showFloodBillboards)}
            onClose={() => setActiveTool(null)}
            timelineExpanded={isTimelineExpanded}
          />
            </Suspense>
          </div>
        </div>
      )}

      {/* Billboards Rủi Ro Ngập Lụt 3D */}
      <FloodRiskBillboardLayer
        map={mapRef.current}
        visible={activeTool === 'hazard' && showFloodBillboards}
      />

      {/* Cụm HUD Telemetry Tần Số Cao (FPS, CameraCluster, ElevationHUD - cô lập re-render) */}
      <MapLiveTelemetryHUD
        map={mapRef.current}
        isLoaded={isLoaded}
        showElevationHUD={showElevationHUD}
        onToggleElevationHUD={setShowElevationHUD}
        compactTimeline={isTimelineExpanded}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        exaggeration={exaggeration}
        hideOnMobile={hasMobileFocusedFeature}
        graphicsQuality={graphicsQuality}
        onChangeGraphicsQuality={(tier) => applyQualityTier(tier, false)}
      />

      {qualityNotice && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 border border-cyan-500/40 text-xs text-cyan-100 shadow-xl flex items-center gap-2.5 pointer-events-auto">
          <span>{qualityNotice}</span>
          <button
            onClick={() => setQualityNotice(null)}
            className="text-slate-400 hover:text-white text-[11px] font-bold px-1.5 py-0.5 rounded bg-slate-800"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Hộp thoại cho phép người dùng chọn bật/tắt định vị khi mở trang (tạm ẩn khi chưa phát triển kịp) */}
      {ENABLE_USER_LOCATION_FEATURE && (
        <UserLocationConsentPrompt
          consent={userLocationConsent}
          status={userLocationStatus}
          userLocation={userLocation}
          errorMessage={userLocationError}
          isTimelineExpanded={isTimelineExpanded}
          isPinningMode={isPinningUserLocation}
          onAcceptLocation={acceptLocationConsent}
          onDeclineLocation={declineLocationConsent}
          onTogglePinMode={handleToggleUserPinMode}
        />
      )}

      {/* Thẻ Giám Sát Vị Trí Người Dùng (Chỉ mở khi tính năng bật và người dùng chọn xem) */}
      {ENABLE_USER_LOCATION_FEATURE && userLocationConsent === 'accepted' && (
        <div className={`absolute left-2.5 right-2.5 sm:right-auto sm:left-4 z-30 pointer-events-none transition-all duration-200 ${isTimelineExpanded ? 'bottom-44' : 'bottom-14'}`}>
          <UserLocationInspectorCard
            location={userLocation}
            status={userLocationStatus}
            errorMessage={userLocationError}
            radiusMeters={userInspectionRadiusM}
            floodSummary={userFloodSummary}
            weather={userPointWeather}
            weatherLoading={userWeatherLoading}
            timelineHour={timelineHour}
            isPinningMode={isPinningUserLocation}
            isOpen={isUserInspectorOpen}
            onClose={() => setIsUserInspectorOpen(false)}
            onDisableLocation={declineLocationConsent}
            onChangeRadius={handleChangeUserRadius}
            onFlyToUser={flyToUser}
            onRequestGps={requestGpsAndFly}
            onTogglePinMode={handleToggleUserPinMode}
            onRefreshWeather={refreshUserWeather}
            onFlyToStudyDomain={() => flyTo(DEFAULT_CAMERA.CENTER, DEFAULT_CAMERA.ZOOM, DEFAULT_CAMERA.PITCH, DEFAULT_CAMERA.BEARING)}
          />
        </div>
      )}

      {/* Khung Thông Tin Vị Trí Khi Nhấn Chuột 2 Lần Trên Bản Đồ 3D */}
      {inspectedPointData && (
        <div
          className={`absolute left-2.5 right-2.5 sm:right-auto sm:left-4 z-30 pointer-events-none transition-all duration-200 ${
            isTimelineExpanded ? 'bottom-44' : 'bottom-14'
          }`}
        >
          <PointLocationInfoCard
            data={inspectedPointData}
            onClose={closeInspectedPoint}
            onFlyToPoint={(coords) => flyTo(coords, 13.8, 62, -15)}
            onRefreshWeather={refreshInspectedPointWeather}
          />
        </div>
      )}

      {/* Widget Khí Tượng Thực Tế Open-Meteo Live (100% Số Liệu Thực Tế) */}
      <OpenMeteoLiveHUD
        onFlyToRegion={handleFlyToOpenMeteo}
        onFloodRiskDetected={handleFloodRiskDetected}
        isHidden={isOpenMeteoHidden}
        onToggleHidden={handleToggleOpenMeteoHidden}
        hideTriggerButton={hasMobileNonOpenMeteoFeature}
      />

      {/* Lớp Chỉ Báo Địa Danh Trọng Điểm */}
      <MajorLandmarksLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={true}
        onSelectLandmark={handleSelectLandmark}
      />

      {/* Lớp Biểu Tượng Nổi 3D Trạm & Hồ Chứa */}
      <ElevatedSymbolsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        onFeatureClick={handleSelectFeature}
        visible={showSymbolsLayer}
        regionFilter={symbolRegionFilter}
      />

      {/* Thân Neo Phát Sáng 3D */}
      <DynamicAnchorStemsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        visible={showAnchorStems}
        regionFilter={symbolRegionFilter}
        minZoomThreshold={11.2}
        onFeatureClick={handleSelectFeature}
        stemConfig={DEFAULT_STEM_CONFIG}
      />

      {/* Smart Badge 3D khi chọn trạm */}
      <SmartBadge3D
        feature={selectedFeature}
        onClose={handleCloseSmartBadge}
        timelineExpanded={isTimelineExpanded}
        onOpenReservoirDetail={handleOpenBadgeReservoirDetail}
      />

      {/* Modal Chi Tiết Hồ Kỹ Thuật */}
      {internalReservoirModal && (
        <React.Suspense fallback={null}>
          <ReservoirDetailModal
            reservoir={internalReservoirModal}
            onClose={() => setInternalReservoirModal(null)}
            onFlyTo={(coords) => flyTo(coords, 13, 70, 30)}
          />
        </React.Suspense>
      )}

      {/* 6 Lớp Thủy Văn Chuyên Sâu */}
      <Hydro3DEngineLayers
        map={mapRef.current}
        isMapLoaded={isLoaded}
        showCenterlines={showStrahlerRivers}
        showBanks={showHydroBanks}
        showWaterSurface={showHydroWaterSurface}
        showBathymetry={showHydroBathymetry}
        showCoastalBathymetry={showHydroCoastalBathymetry}
        showFloodDepth={showHydroFloodDepth}
        naturalWaterMode={naturalWaterMode}
        basemapMode={basemapMode}
        timelineHour={timelineHour}
        showSatelliteCompare={showSatelliteCompare}
        strahlerFilter={strahlerFilterMode}
        floodScenario={hydroFloodScenario}
        scenarioParams={whatIfScenario}
        onSelectRiver={ENABLE_HYDRO_6_LAYERS_FEATURE ? handleSelectRiver : undefined}
        onSelectLake={handleSelectLake}
        onSelectStation={handleSelectStation}
      />

      {/* Cơ Chế Kích Hoạt Nhanh Dòng Thời Gian Lũ Góc Dưới Bên Trái */}
      {activeTool !== 'timeline' && !hasMobileFocusedFeature && (
        <div className="absolute bottom-3 left-2.5 sm:left-4 z-20 pointer-events-auto select-none animate-in fade-in slide-in-from-bottom-1 duration-200">
          <button
            onClick={() => {
              clearOtherMobileFeatures('tool', 'timeline');
              setIsTimelineMinimized(false);
              setActiveTool('timeline');
            }}
            className="glass-panel h-9 px-2.5 sm:px-3 rounded-lg border border-white/12 hover:border-cyan-500/40 shadow-lg flex items-center gap-1.5 sm:gap-2 backdrop-blur-xl bg-slate-950/82 text-xs font-medium text-slate-300 hover:text-white transition group"
            title="Mở Thanh Diễn Biến Thủy Văn Thực Tế 96h"
          >
            <Clock className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition shrink-0" />
            <span className="sm:hidden">Thủy Văn 96h</span>
            <span className="hidden sm:inline">Diễn Biến Thủy Văn</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          </button>
        </div>
      )}

      {/* Thanh Dòng Thời Gian Lũ */}
      {activeTool === 'timeline' && (
        <Suspense fallback={null}>
          <FutureTimelineBar
          currentHour={timelineHour}
          onChangeHour={(h) => setTimelineHour(h)}
          isPlaying={timelinePlaying}
          onTogglePlay={() => setTimelinePlaying(!timelinePlaying)}
          playSpeed={timelineSpeed}
          onChangeSpeed={(spd) => setTimelineSpeed(spd)}
          showSatelliteCompare={showSatelliteCompare}
          onToggleSatelliteCompare={() => setShowSatelliteCompare(!showSatelliteCompare)}
          showVectors={showStreamflowVectors}
          onToggleVectors={() => setShowStreamflowVectors(!showStreamflowVectors)}
          showInfra={showCriticalInfra}
          onToggleInfra={() => setShowCriticalInfra(!showCriticalInfra)}
          onOpenForecastModal={() => {
            setForecastInitialTab('timeline');
            setShowFloodForecastModal(true);
          }}
          onOpenWhatIfModal={ENABLE_FLOOD_SIMULATION_FEATURE ? () => setShowWhatIfModal(true) : undefined}
          showElevationHUD={showElevationHUD}
          onMinimizedChange={setIsTimelineMinimized}
          scenarioParams={whatIfScenario}
          onToggleFloodMode={ENABLE_FLOOD_SIMULATION_FEATURE ? handleToggleFloodMode : undefined}
          onClose={() => {
            setTimelinePlaying(false);
            setIsTimelineMinimized(false);
            setActiveTool(null);
          }}
        />
        </Suspense>
      )}

      {/* Modal Trắc Ngang Đáy Sông */}
      {showCrossSectionModal && (
        <Suspense fallback={null}>
          <RiverCrossSectionModal
            isOpen={showCrossSectionModal}
            onClose={() => setShowCrossSectionModal(false)}
            selectedStationId={selectedBathymetryStationId}
          />
        </Suspense>
      )}

      {/* Modal GeoAI Workbench */}
      {showGeoAIModal && (
        <Suspense fallback={null}>
          <GeoAIWorkbenchModal
            isOpen={showGeoAIModal}
            onClose={() => setShowGeoAIModal(false)}
            onFlyToCoordinates={(coords) => flyTo(coords, 12.8, 68, -15)}
          />
        </Suspense>
      )}

      {/* Modal Mô Phỏng Kịch Bản Ngập Vật Lý & Bất Định Đa Mô Hình */}
      {showPhysicalScenarioModal && (
        <Suspense fallback={null}>
          <PhysicalScenarioModal
            isOpen={showPhysicalScenarioModal}
            onClose={() => setShowPhysicalScenarioModal(false)}
            onFlyToCoordinates={(coords) => flyTo(coords, 12.8, 68, -15)}
          />
        </Suspense>
      )}

      {/* Lớp Rủi Ro Ngập & Mạng Lưới Sơ Tán */}
      <FloodHazardLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={showFloodHazardLayer}
        selectedScenario={floodScenario}
        selectedDepthClass={floodDepthClass}
        onSelectZone={setSelectedFloodZone}
      />

      <EvacuationNetworkLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={ENABLE_EVACUATION_ROUTE_FEATURE && showEvacNetworkLayer}
        onSelectShelter={handleSelectEvacShelter}
        onSelectRoute={setSelectedEvacRoute}
      />

      {/* Vector Dòng Chảy & Lưới Mưa */}
      <StreamflowVectorLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={activeTool === 'timeline' && showStreamflowVectors}
        currentHour={timelineHour}
        hasFlood={whatIfScenario.hasFlood}
      />

      <RainfallGridLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={false}
        currentHour={timelineHour}
      />

      <CriticalInfrastructureLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={activeTool === 'hazard' || (activeTool === 'timeline' && showCriticalInfra)}
        showBridges={basemapMode === 'dark_urban'}
        currentHour={timelineHour}
        scenarioParams={whatIfScenario}
        onSelectPOI={handleSelectCriticalPOI}
      />

      <HazardHotspotBeaconLayer
        map={mapRef.current}
        visible={(activeTool === 'hazard' && showFloodBillboards) || activeTool === 'timeline'}
        scenario={activeTool === 'hazard' ? floodScenario : undefined}
        onlyCriticalRed={false}
        timelineHour={activeTool === 'timeline' ? timelineHour : undefined}
        scenarioParams={whatIfScenario}
        onSelectHotspot={handleSelectHotspot}
      />

      {showFloodForecastModal && (
        <Suspense fallback={null}>
          <DynamicFloodForecastModal
            isOpen={showFloodForecastModal}
            onClose={() => setShowFloodForecastModal(false)}
            currentHour={timelineHour}
            onSelectHour={(h) => setTimelineHour(h)}
            onFlyToCoords={(coords) => flyTo(coords, 13.8, 65, 0)}
            activePlanarWseM={whatIfScenario.planarWaterLevel_m}
            initialTab={forecastInitialTab}
            refreshNonce={forecastRefreshNonce}
            onApplyPlanarScenario={(planarParams) => {
              const next: FloodScenarioParams = {
                ...whatIfScenario,
                ...planarParams,
                hasFlood: true,
              };
              setWhatIfScenario(next);
              if (timelineHour <= 0 || timelineHour >= 72) {
                setTimelineHour(24);
              }
              setActiveTool('timeline');
            }}
          />
        </Suspense>
      )}

      {ENABLE_FLOOD_SIMULATION_FEATURE && showWhatIfModal && (
        <Suspense fallback={null}>
          <AIWhatIfSimulatorModal
            isOpen={showWhatIfModal}
            onClose={() => setShowWhatIfModal(false)}
            onApplyScenario={(params) => {
              const applied: FloodScenarioParams = { ...params, hasFlood: true };
              setWhatIfScenario(applied);
              appStore.setWhatIfScenario({
                rainfallMultiplier: params.rainfallMultiplier,
                reservoirAdjustments: params.reservoirAdjustments,
                externalBias_m: params.externalBias_m,
                hasFlood: true,
              });
              if (timelineHour <= 0 || timelineHour >= 72) {
                setTimelineHour(24);
              }
              setActiveTool('timeline');
            }}
          />
        </Suspense>
      )}

      <ContextualHoverAlertCard
        data={hoverAlertData}
        containerWidth={containerSizeRef.current.width}
        containerHeight={containerSizeRef.current.height}
      />

      {activeTool === 'cross_section' && (
        <Suspense fallback={null}>
          <InteractiveCrossSectionModal
            isOpen={activeTool === 'cross_section'}
            onClose={() => setActiveTool(null)}
            onFlyToSection={(coords) => flyTo(coords, 12.5, 65, 0)}
          />
        </Suspense>
      )}

      {activeTool === 'sitrep' && (
        <Suspense fallback={null}>
          <EmergencySitRepModal
            isOpen={activeTool === 'sitrep'}
            onClose={() => setActiveTool(null)}
            mapCanvasSnapshot={mapSnapshotUri}
            floodScenario={floodScenario}
            glofasDayOffset={3}
          />
        </Suspense>
      )}

      {/* Phân hệ Giáo Dục, Thí Nghiệm Ảo, Quiz & An Toàn (Giai đoạn 5) */}
      {activeTool === 'education' && (
        <Suspense fallback={null}>
          <EducationSafetyHubModal
            isOpen={activeTool === 'education'}
            onClose={() => setActiveTool(null)}
            onFlyToCoords={(coords, zoom = 12) => flyTo(coords, zoom, 52, 0)}
            onApplyVirtualLabTo3D={(labParams) => {
              const next: FloodScenarioParams = {
                ...whatIfScenario,
                ...labParams,
                hasFlood: true,
              };
              setWhatIfScenario(next);
              if (timelineHour <= 0 || timelineHour >= 72) {
                setTimelineHour(24);
              }
              setActiveTool('timeline');
            }}
          />
        </Suspense>
      )}

      {/* Phân hệ Biên Tập & Số Hóa Sông Suối 3D */}
      {activeTool === 'river_editor' && (
        <Suspense fallback={null}>
          <RiverEditorStudioModal
            isOpen={activeTool === 'river_editor'}
            onClose={() => setActiveTool(null)}
            map={mapRef.current}
          />
        </Suspense>
      )}
    </div>
  );
};

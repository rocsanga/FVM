import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl, { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { 
  Compass, 
  ZoomIn, 
  ZoomOut, 
  EyeOff,
  Activity, 
  Gauge, 
  KeyRound,
  CheckCircle2,
  Radio,
  Filter,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { ElevationService, ElevationLookupResult } from '../../services/elevationService';
import { TerrainExaggerationControls } from './TerrainExaggerationControls';
import { HillshadeTerrainLayer, HillshadeSettings } from './HillshadeTerrainLayer';
import { API_CONFIG } from '../config/apiConfig';
// ── Giai đoạn 3 & 4: Biểu Tượng Nổi 3D, Thân Neo & Viễn Trắc Thủy Văn ───
import { ElevatedSymbolsLayer, HydrologyFeature, HydrologyFeatureCollection } from './ElevatedSymbolsLayer';
import { DynamicAnchorStemsLayer } from './DynamicAnchorStemsLayer';
import { MajorLandmarksLayer } from './MajorLandmarksLayer';
import { SmartBadge3D } from './SmartBadge3D';
import { TelemetryStreamService, ReservoirTelemetry } from '../../services/telemetryStreamService';
// ── Kế Hoạch Thủy Văn Mới Giai đoạn 2-6: Kiến Trúc 6 Tầng Thủy Văn Chuyên Sâu ──
import { Hydro3DEngineLayers, FloodDepthProperties, StrahlerRiverProperties, StrahlerFilterType } from './Hydro3DEngineLayers';
import { StrahlerRiverControls } from './StrahlerRiverControls';
import { RiverCrossSectionModal } from './RiverCrossSectionModal';
// ── Sprint 5 & Giai đoạn 5: GeoAI Workbench ─────────────────────────────
import { GeoAIWorkbenchModal } from './GeoAIWorkbenchModal';
// ── Giai đoạn 6: Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán Khẩn Cấp ──────
import { FloodHazardLayer, FloodScenario, FloodDepthClass, FloodZoneProperties } from './FloodHazardLayer';
import { EvacuationNetworkLayer, EmergencyShelter, EvacuationRoute } from './EvacuationNetworkLayer';
import { FloodRiskControls } from './FloodRiskControls';
import { FloodRiskBillboardLayer } from './FloodRiskBillboardLayer';
import { X } from 'lucide-react';
// ── Giai đoạn C & D: Dock Icon Bên Phải & Thẻ Cảnh Báo Hover ───────────
import { RightToolstripDock, ActiveToolType } from './RightToolstripDock';
import { ContextualHoverAlertCard, HoverAlertData } from './ContextualHoverAlertCard';
// ── Giai đoạn E & F: Tính năng mở rộng đột phá & Tối ưu ngầm ───────────
import { SolarLightingService } from '../../services/solarLightingService';
import { SmartSearchBar } from './SmartSearchBar';
import { InteractiveCrossSectionModal } from './InteractiveCrossSectionModal';
import { EmergencySitRepModal } from './EmergencySitRepModal';
import { FutureTimelineBar } from './FutureTimelineBar';
import { StreamflowVectorLayer } from './StreamflowVectorLayer';
import { RainfallGridLayer } from './RainfallGridLayer';
import { CriticalInfrastructureLayer } from './CriticalInfrastructureLayer';
import { DynamicFloodForecastModal } from './DynamicFloodForecastModal';

const ReservoirDetailModal = React.lazy(() =>
  import('./ReservoirDetailModal').then((m) => ({ default: m.ReservoirDetailModal }))
);

// Tọa độ trung tâm hành lang Tỉnh Khánh Hòa
const DEFAULT_CENTER: [number, number] = [108.99, 12.00];
const DEFAULT_ZOOM = 8.6;
const DEFAULT_PITCH = 62;
const DEFAULT_BEARING = -15;

// Định dạng nguồn gạch bản đồ nền: Vệ tinh ESRI (mặc định) & Đường phố OSM
type BasemapType = 'satellite' | 'streets';

export interface TerrainMapEngineProps {
  targetCoordinates?: { coords: [number, number]; name?: string } | null;
  onOpenReservoirDetail?: (reservoir: ReservoirTelemetry) => void;
}

export const TerrainMapEngine: React.FC<TerrainMapEngineProps> = ({
  targetCoordinates,
  onOpenReservoirDetail,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);

  // Trạng thái địa hình & góc nhìn
  const [isLoaded, setIsLoaded] = useState(false);
  const [exaggeration, setExaggeration] = useState(1.5);
  const [is3DMode, setIs3DMode] = useState(true);
  const [currentPitch, setCurrentPitch] = useState(DEFAULT_PITCH);
  const [currentBearing, setCurrentBearing] = useState(DEFAULT_BEARING);
  const [currentZoom, setCurrentZoom] = useState(DEFAULT_ZOOM);
  const [showElevationHUD, setShowElevationHUD] = useState<boolean>(true);
  const [basemapType, setBasemapType] = useState<BasemapType>('satellite');
  const [customKey, setCustomKey] = useState(API_CONFIG.apiKey);
  const [showKeyModal, setShowKeyModal] = useState(false);

  // Trạng thái Hillshade (Giai đoạn A: Tinh chỉnh cho nền sáng tự nhiên)
  const [hillshadeSettings, setHillshadeSettings] = useState<HillshadeSettings>({
    enabled: true,
    exaggeration: 0.55,
    illuminationDirection: 315,
    shadowColor: '#475569',
    highlightColor: '#ffffff'
  });

  // HUD Tọa độ & Cao độ chuột - dùng refs để không trigger re-render
  const [cursorElevation, setCursorElevation] = useState<ElevationLookupResult | null>(null);
  const [cursorCoords, setCursorCoords] = useState<{ lon: number; lat: number } | null>(null);
  const rafCursorRef = useRef<number | null>(null); // RAF throttle cho mousemove

  // Bộ đo FPS thời gian thực - tách ref để không ép re-render toàn trang
  const [fps, setFps] = useState(60);
  const fpsFrameCount = useRef(0);
  const fpsLastTime = useRef(performance.now());
  // Cache camera state bằng refs để giảm State update khi camera đang di chuyển
  const bearingRef = useRef(DEFAULT_BEARING);
  const pitchRef = useRef(DEFAULT_PITCH);
  const zoomRef = useRef(DEFAULT_ZOOM);
  const cameraSyncRafRef = useRef<number | null>(null);

  // ── Giai đoạn C & D: Quản lý công cụ độc quyền qua Right Toolstrip Dock ──
  const [activeTool, setActiveTool] = useState<ActiveToolType>('strahler_rivers');
  const [hoverAlertData, setHoverAlertData] = useState<HoverAlertData | null>(null);

  // ── Giai đoạn E & F: Mở rộng đột phá & Tối ưu ngầm ─────────────────────
  const [realtimeSolar, setRealtimeSolar] = useState<boolean>(false);
  const [mapSnapshotUri, setMapSnapshotUri] = useState<string | null>(null);

  // ── Giai đoạn 3 & 4: State phân hệ biểu tượng nổi & thân neo ─────────────
  const [hydroGeojson, setHydroGeojson] = useState<HydrologyFeatureCollection | null>(null);
  const [showSymbolsLayer, setShowSymbolsLayer] = useState(true);
  const [showAnchorStems, setShowAnchorStems] = useState(true);
  const [selectedFeature, setSelectedFeature] = useState<HydrologyFeature | null>(null);
  const [symbolRegionFilter, setSymbolRegionFilter] = useState<'all' | 'Khanh Hoa' | 'Ninh Thuan'>('all');
  const [internalReservoirModal, setInternalReservoirModal] = useState<ReservoirTelemetry | null>(null);

  // ── Kế Hoạch Thủy Văn Mới Giai đoạn 2-6: Mạng Sông 6 Lớp Đa Tầng ──
  const [showStrahlerRivers, setShowStrahlerRivers] = useState<boolean>(true);
  const [strahlerFilterMode, setStrahlerFilterMode] = useState<StrahlerFilterType>('all');
  const [selectedStrahlerRiver, setSelectedStrahlerRiver] = useState<StrahlerRiverProperties | null>(null);
  const [showHydroBanks, setShowHydroBanks] = useState<boolean>(true);
  const [showHydroWaterSurface, setShowHydroWaterSurface] = useState<boolean>(true);
  const [showHydroBathymetry, setShowHydroBathymetry] = useState<boolean>(true);
  const [showHydroCoastalBathymetry, setShowHydroCoastalBathymetry] = useState<boolean>(true);
  // L6 trong Hydro3DEngineLayers mặc định tắt để nhường toàn quyền cho FloodHazardLayer (tránh z-fighting chồng lấn)
  const [showHydroFloodDepth, setShowHydroFloodDepth] = useState<boolean>(false);
  const [hydroFloodScenario, setHydroFloodScenario] = useState<'all' | 'RP10' | 'RP50' | 'RP100'>('all');
  const [selectedHydroFloodZone, setSelectedHydroFloodZone] = useState<FloodDepthProperties | null>(null);
  const [selectedBathymetryStationId, setSelectedBathymetryStationId] = useState<string | null>(null);
  const [showCrossSectionModal, setShowCrossSectionModal] = useState<boolean>(false);
  const [showGeoAIModal, setShowGeoAIModal] = useState<boolean>(false);

  // ── Tính năng Mới: Dòng Thời Gian Lũ Tương Lai & Đối Chiếu Vệ Tinh Sentinel-1 SAR ──
  const [timelineHour, setTimelineHour] = useState<number>(0);
  const [timelinePlaying, setTimelinePlaying] = useState<boolean>(false);
  const [timelineSpeed, setTimelineSpeed] = useState<1 | 2 | 5>(1);
  const [showSatelliteCompare, setShowSatelliteCompare] = useState<boolean>(false);
  // ── Tính năng Mới: Mũi Tên Vector Dòng Chảy & Phân Tích Lũ Đa Tầng ──────────
  const [showStreamflowVectors, setShowStreamflowVectors] = useState<boolean>(true);
  const [showRainfallGrid, setShowRainfallGrid] = useState<boolean>(false);
  const [showCriticalInfra, setShowCriticalInfra] = useState<boolean>(true);
  const [showFloodForecastModal, setShowFloodForecastModal] = useState<boolean>(false);

  // ── Giai đoạn 6: Phân Vùng Rủi Ro Ngập Lụt & Tuyến Sơ Tán Khẩn Cấp (Mặc định TẮT để không che khuất mạng sông) ──────
  const [showFloodHazardLayer, setShowFloodHazardLayer] = useState<boolean>(false);
  const [showEvacNetworkLayer, setShowEvacNetworkLayer] = useState<boolean>(false);
  const [showFloodBillboards, setShowFloodBillboards] = useState<boolean>(true);
  const [floodScenario, setFloodScenario] = useState<FloodScenario>('all');
  const [floodDepthClass, setFloodDepthClass] = useState<FloodDepthClass>('all');
  const [selectedFloodZone, setSelectedFloodZone] = useState<FloodZoneProperties | null>(null);
  const [selectedEmergencyShelter, setSelectedEmergencyShelter] = useState<EmergencyShelter | null>(null);
  const [selectedShelterCoords, setSelectedShelterCoords] = useState<[number, number] | null>(null);
  const [selectedEvacRoute, setSelectedEvacRoute] = useState<EvacuationRoute | null>(null);

  // ── Nạp dữ liệu GeoJSON thủy văn & Đồng bộ Telemetry Stream thời gian thực ─
  useEffect(() => {
    const telemetryService = TelemetryStreamService.getInstance();

    // Đăng ký nhận cập nhật stream viễn trắc thời gian thực
    const unsubscribe = telemetryService.subscribe(() => {
      setHydroGeojson(telemetryService.toGeoJson());
    });

    // Khởi tạo nạp dữ liệu thống nhất từ 3 bộ trạm quan trắc (Thủy văn, Hồ chứa, Đo mưa)
    telemetryService.initialize().then(() => {
      setHydroGeojson(telemetryService.toGeoJson());
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // ── Phản ứng khi targetCoordinates từ bên ngoài thay đổi (bay 3D) ─────────
  useEffect(() => {
    if (!targetCoordinates || !mapRef.current) return;
    mapRef.current.flyTo({
      center: targetCoordinates.coords,
      zoom: 12.8,
      pitch: 70,
      bearing: -25,
      essential: true,
      duration: 2200,
    });
  }, [targetCoordinates]);

  // Giai đoạn F: Tự động tính toán và điều chỉnh góc chiếu sáng mặt trời thời gian thực
  useEffect(() => {
    if (!realtimeSolar) return;
    const updateSunLighting = () => {
      const lighting = SolarLightingService.getHillshadeSettings();
      setHillshadeSettings((prev) => ({
        ...prev,
        illuminationDirection: lighting.illuminationDirection,
        exaggeration: lighting.exaggeration,
        shadowColor: lighting.shadowColor,
        highlightColor: lighting.highlightColor
      }));
    };
    updateSunLighting();
    const interval = setInterval(updateSunLighting, 60000); // 1 phút / lần
    return () => clearInterval(interval);
  }, [realtimeSolar]);

  // Vòng lặp đo FPS - cập nhật tối đa 1 lần/giây để giảm tải re-render
  useEffect(() => {
    let animId: number;
    const updateFps = () => {
      fpsFrameCount.current++;
      const now = performance.now();
      if (now - fpsLastTime.current >= 1000) { // Tăng từ 500ms lên 1000ms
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
      if (cameraSyncRafRef.current !== null) {
        cancelAnimationFrame(cameraSyncRafRef.current);
      }
    };
  }, []);

  // Hàm tạo Style Specification cho MapLibre GL: Vệ tinh ESRI (Mặc định) hoặc Đường phố OSM
  const createMapStyle = useCallback((type: BasemapType): StyleSpecification => {
    let rasterTileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
    let attribution = '© Esri, Maxar, Earthstar Geographics';

    if (type === 'streets') {
      rasterTileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
      attribution = '© OpenStreetMap contributors';
    }

    return {
      version: 8,
      sources: {
        'basemap-source': {
          type: 'raster',
          tiles: [rasterTileUrl],
          tileSize: 256,
          attribution
        },
        // Nguồn địa hình AWS Terrarium: SRTM 30m toàn cầu bao phủ trọn vẹn Tỉnh Khánh Hòa
        'terrain-source': {
          type: 'raster-dem',
          tiles: [
            'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
          ],
          tileSize: 256,
          maxzoom: 15,
          encoding: 'terrarium'
        }
      },
      layers: [
        {
          id: 'basemap-layer',
          type: 'raster',
          source: 'basemap-source',
          minzoom: 0,
          maxzoom: 20
        },
        {
          id: 'hillshade-layer',
          type: 'hillshade',
          source: 'terrain-source',
          layout: {
            visibility: hillshadeSettings.enabled ? 'visible' : 'none'
          },
          paint: {
            'hillshade-exaggeration': hillshadeSettings.exaggeration,
            'hillshade-illumination-direction': hillshadeSettings.illuminationDirection,
            'hillshade-shadow-color': hillshadeSettings.shadowColor,
            'hillshade-highlight-color': hillshadeSettings.highlightColor
          }
        }
      ]
    };
  }, [hillshadeSettings]);

  // Khởi tạo bản đồ MapLibre GL JS
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const initialStyle = createMapStyle(basemapType);

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: initialStyle,
      center: DEFAULT_CENTER,
      zoom: DEFAULT_ZOOM,
      pitch: DEFAULT_PITCH,
      bearing: DEFAULT_BEARING,
      maxPitch: 85,
      canvasContextAttributes: {
        antialias: true,
        preserveDrawingBuffer: true, // Bật để chụp ảnh Snapshot báo cáo SitRep độ phân giải cao
        powerPreference: 'high-performance', // Ưu tiên GPU rời nếu có (NVIDIA/AMD)
        failIfMajorPerformanceCaveat: false,
      }
    });

    // Giai đoạn F: Kích hoạt đầy đủ cử chỉ cảm ứng 2 ngón tay (Touch Gestures) cho Tablet & Mobile
    map.touchZoomRotate.enable();
    map.touchPitch.enable();

    mapRef.current = map;

    // Ngăn chặn ngắt hiển thị nếu có lỗi nạp tài nguyên ngoài
    map.on('error', (e) => {
      // Bỏ qua lỗi 404 lẻ tẻ của các lát gạch ngoài vùng phủ
      if (e.error && !e.error.message.includes('abort')) {
        console.warn('MapLibre Notice:', e.error.message);
      }
    });

    map.on('load', () => {
      try {
        // Kích hoạt mô hình địa hình 3D thực tế
        map.setTerrain({
          source: 'terrain-source',
          exaggeration: 1.5
        });

        // Thêm bầu trời & sương mù 3D cho bản đồ vệ tinh thực tế
        map.setSky({
          'sky-color': '#38bdf8',
          'sky-horizon-blend': 0.6,
          'horizon-color': '#bae6fd',
          'horizon-fog-blend': 0.8,
          'fog-color': '#0f172a',
          'fog-ground-blend': 0.5
        });
      } catch (err) {
        console.warn('Lỗi kích hoạt 3D terrain:', err);
      }

      setIsLoaded(true);
    });

    // Lắng nghe sự kiện camera: chỉ cập nhật State khi camera DỪNG (không cập nhật từng frame)
    // Trong lúc camera đang chạy dùng RAF để đồng bộ nhẹ nhàng, tránh tranh chấp với WebGL
    const scheduleCameraStateSync = () => {
      if (cameraSyncRafRef.current !== null) return;
      cameraSyncRafRef.current = requestAnimationFrame(() => {
        cameraSyncRafRef.current = null;
        bearingRef.current = Math.round(map.getBearing());
        pitchRef.current = Math.round(map.getPitch());
        zoomRef.current = parseFloat(map.getZoom().toFixed(1));
      });
    };

    // Cập nhật State React chỉ khi animation KẾT THÚC (rotateend, pitchend, zoomend)
    map.on('rotate', scheduleCameraStateSync);
    map.on('pitch', scheduleCameraStateSync);
    map.on('zoom', scheduleCameraStateSync);

    map.on('rotateend', () => {
      setCurrentBearing(Math.round(map.getBearing()));
    });
    map.on('pitchend', () => {
      const p = Math.round(map.getPitch());
      setCurrentPitch(p);
      setIs3DMode(p > 10);
    });
    map.on('zoomend', () => {
      setCurrentZoom(parseFloat(map.getZoom().toFixed(1)));
    });

    // Mousemove: throttle bằng requestAnimationFrame - chỉ 1 tính toán/frame
    map.on('mousemove', (e) => {
      if (rafCursorRef.current !== null) return; // Bỏ qua nếu frame trước chưa xử lý xong

      rafCursorRef.current = requestAnimationFrame(() => {
        const { lng, lat } = e.lngLat;
        setCursorCoords({ lon: lng, lat });

        const elevationService = ElevationService.getInstance();
        if (elevationService.getIsLoaded()) {
          const result = elevationService.getElevationAt(lng, lat);
          setCursorElevation(result);
        }

        // Giai đoạn D: Thẻ Cảnh Báo Ngữ Cảnh Khi Rê Chuột Vào Đối Tượng Có Cảnh Báo
        const candidateLayers = [
          'fvm-flood-hazard-fill',
          'fvm-hydro-symbols-circle',
          'fvm-sentinel1-fill',
          'fvm-glofas-fill'
        ].filter((id) => map.getLayer(id));

        if (candidateLayers.length > 0) {
          const hitFeatures = map.queryRenderedFeatures(e.point, { layers: candidateLayers });
          if (hitFeatures && hitFeatures.length > 0) {
            const feat = hitFeatures[0];
            const p = feat.properties || {};
            const layerId = feat.layer?.id || '';

            if (layerId === 'fvm-flood-hazard-fill') {
              const isCrit = p.return_period?.includes('100') || p.evacuation_priority === 'KHẨN CẤP';
              const isHigh = p.return_period?.includes('50') || p.evacuation_priority === 'CAO';
              setHoverAlertData({
                type: 'hazard',
                title: p.zone_name || 'Vùng Rủi Ro Ngập Lụt',
                severity: isCrit ? 'critical' : isHigh ? 'high' : 'moderate',
                metrics: [
                  { label: 'Mức ngập', value: p.depth_range || '---', highlight: true },
                  { label: 'Chu kỳ lặp', value: p.return_period || '---' },
                  { label: 'Dân số ảnh hưởng', value: p.population_affected ? `${Number(p.population_affected).toLocaleString()} ng` : '---' },
                  { label: 'Ưu tiên sơ tán', value: p.evacuation_priority || '---', highlight: isCrit }
                ],
                warningMessage: p.description || 'Khu vực có nguy cơ ngập sâu khi lưu lượng thoát lũ dâng cao.',
                screenPos: { x: e.point.x, y: e.point.y }
              });
            } else if (layerId === 'fvm-hydro-symbols-circle') {
              const hasAlert = p.alert_status === 'alert3' || p.alert_status === 'alert2' || (p.discharge_rate_m3s && Number(p.discharge_rate_m3s) > 0) || (p.storage_percent && Number(p.storage_percent) >= 80);
              if (hasAlert) {
                const isCrit = p.alert_status === 'alert3' || (p.storage_percent && Number(p.storage_percent) >= 95);
                setHoverAlertData({
                  type: p.type === 'reservoir' ? 'reservoir' : 'station',
                  title: p.name || 'Công Trình Thủy Văn',
                  severity: isCrit ? 'critical' : 'high',
                  metrics: [
                    { label: 'Trạng thái', value: isCrit ? 'Báo Động 3 (Cực kỳ nguy hiểm)' : 'Báo Động 2 (Mực nước cao)', highlight: true },
                    { label: 'Dung tích hồ', value: p.storage_percent ? `${p.storage_percent}%` : '---' },
                    { label: 'Lưu lượng xả', value: p.discharge_rate_m3s ? `${p.discharge_rate_m3s} m³/s` : '---', highlight: Boolean(p.discharge_rate_m3s && Number(p.discharge_rate_m3s) > 0) },
                    { label: 'Cửa xả đang mở', value: p.spillway_open_gates ? `${p.spillway_open_gates}/${p.max_gates || 4} cửa` : '---' }
                  ],
                  warningMessage: isCrit
                    ? 'Hồ đang mở cửa xả lũ khẩn cấp. Vùng hạ du khẩn trương di dời tài sản lên cao.'
                    : 'Mực nước hồ đang dâng cao, vùng hạ du cần chủ động phòng chống ngập úng.',
                  screenPos: { x: e.point.x, y: e.point.y }
                });
              } else {
                setHoverAlertData(null);
              }
            } else if (layerId === 'fvm-sentinel1-fill') {
              setHoverAlertData({
                type: 'sar',
                title: p.zone_name || 'Vết Ngập Viễn Thám Sentinel-1 SAR',
                severity: 'high',
                metrics: [
                  { label: 'Diện tích ngập', value: p.inundated_area_km2 ? `${p.inundated_area_km2} km²` : '---', highlight: true },
                  { label: 'Độ sâu TB', value: p.avg_water_depth_m ? `${p.avg_water_depth_m} m` : '---' },
                  { label: 'Độ sâu max', value: p.max_water_depth_m ? `${p.max_water_depth_m} m` : '---' },
                  { label: 'Vệ tinh', value: 'Sentinel-1 C-band SAR' }
                ],
                warningMessage: 'Dữ liệu ảnh radar khẩu độ tổng hợp ghi nhận thực tế từ quỹ đạo Trái Đất.',
                screenPos: { x: e.point.x, y: e.point.y }
              });
            } else if (layerId === 'fvm-glofas-fill') {
              setHoverAlertData({
                type: 'glofas',
                title: p.zone_name || 'Dự Báo Lũ Tương Lai GloFAS',
                severity: 'moderate',
                metrics: [
                  { label: 'Dự báo ngập', value: p.inundated_area_km2 ? `${p.inundated_area_km2} km²` : '---', highlight: true },
                  { label: 'Chu kỳ lặp', value: p.return_period || 'RP5' },
                  { label: 'Mô hình', value: 'Copernicus LISFLOOD' },
                  { label: 'Độ tin cậy', value: 'Ensemble 51 mem' }
                ],
                warningMessage: 'Mô phỏng thủy văn dự báo rủi ro ngập lũ tương lai T+1 đến T+10.',
                screenPos: { x: e.point.x, y: e.point.y }
              });
            } else {
              setHoverAlertData(null);
            }
          } else {
            setHoverAlertData(null);
          }
        } else {
          setHoverAlertData(null);
        }

        rafCursorRef.current = null;
      });
    });

    map.on('mouseout', () => {
      if (rafCursorRef.current !== null) {
        cancelAnimationFrame(rafCursorRef.current);
        rafCursorRef.current = null;
      }
      setCursorCoords(null);
      setCursorElevation(null);
      setHoverAlertData(null);
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [createMapStyle, basemapType]);

  // Đổi kiểu bản đồ nền (Dark Matter / Vệ tinh thực tế)
  const switchBasemap = (newType: BasemapType) => {
    setBasemapType(newType);
    if (!mapRef.current || !isLoaded) return;

    const map = mapRef.current;
    const newStyle = createMapStyle(newType);
    map.setStyle(newStyle, { diff: false });

    map.once('style.load', () => {
      try {
        map.setTerrain({
          source: 'terrain-source',
          exaggeration
        });
        map.setSky({
          'sky-color': newType === 'satellite' ? '#38bdf8' : '#60a5fa',
          'sky-horizon-blend': 0.6,
          'horizon-color': '#bae6fd',
          'horizon-fog-blend': 0.8,
          'fog-color': newType === 'satellite' ? '#0f172a' : '#1e293b',
          'fog-ground-blend': 0.5
        });
      } catch (err) {
        console.warn('Cập nhật địa hình sau đổi nền:', err);
      }
    });
  };

  // Cập nhật Exaggeration địa hình 3D
  const handleExaggerationChange = useCallback((newExaggeration: number) => {
    setExaggeration(newExaggeration);
    if (mapRef.current && isLoaded) {
      try {
        mapRef.current.setTerrain({
          source: 'terrain-source',
          exaggeration: newExaggeration
        });
      } catch (err) {
        console.warn('Lỗi chỉnh phóng đại địa hình:', err);
      }
    }
  }, [isLoaded]);

  // Cập nhật thuộc tính Hillshade
  const handleHillshadeChange = useCallback((newSettings: HillshadeSettings) => {
    setHillshadeSettings(newSettings);
    if (!mapRef.current || !isLoaded) return;

    const map = mapRef.current;
    if (map.getLayer('hillshade-layer')) {
      map.setLayoutProperty(
        'hillshade-layer',
        'visibility',
        newSettings.enabled ? 'visible' : 'none'
      );
      if (newSettings.enabled) {
        map.setPaintProperty('hillshade-layer', 'hillshade-exaggeration', newSettings.exaggeration);
        map.setPaintProperty('hillshade-layer', 'hillshade-illumination-direction', newSettings.illuminationDirection);
      }
    }
  }, [isLoaded]);

  // Chuyển đổi nhanh 2D / 3D
  const toggle2D3D = () => {
    if (!mapRef.current) return;
    const map = mapRef.current;
    if (is3DMode) {
      map.easeTo({
        pitch: 0,
        bearing: 0,
        duration: 1000
      });
    } else {
      map.easeTo({
        pitch: 65,
        bearing: -15,
        duration: 1200
      });
    }
  };

  // Điều khiển góc nghiêng Pitch
  const handlePitchChange = (p: number) => {
    if (!mapRef.current) return;
    mapRef.current.easeTo({ pitch: p, duration: 400 });
  };

  // Reset hướng Bắc (Bearing = 0)
  const resetNorth = () => {
    if (!mapRef.current) return;
    mapRef.current.easeTo({ bearing: 0, duration: 800 });
  };

  // Toàn màn hình (Fullscreen)
  const [isFullscreen, setIsFullscreen] = useState(false);
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Bổ sung phím tắt bàn phím điều hướng tác chiến (N: Bắc, 3: 2D/3D, +/-: Zoom, F: Fullscreen)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA'].includes(tag)) return;
      if (e.key === 'n' || e.key === 'N') {
        resetNorth();
      } else if (e.key === '3') {
        toggle2D3D();
      } else if (e.key === '+' || e.key === '=') {
        mapRef.current?.zoomIn();
      } else if (e.key === '-' || e.key === '_') {
        mapRef.current?.zoomOut();
      } else if (e.key === 'f' || e.key === 'F') {
        toggleFullscreen();
      } else if (e.key === 'Escape') {
        if (activeTool) setActiveTool(null);
        if (selectedFeature) setSelectedFeature(null);
        if (showKeyModal) setShowKeyModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [is3DMode, isFullscreen, activeTool, selectedFeature, showKeyModal]);

  return (
    <div className="relative w-full h-full overflow-hidden bg-slate-950" style={{ contain: 'layout style paint', willChange: 'transform' }}>
      {/* Container bản đồ MapLibre */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" style={{ transform: 'translateZ(0)' }} />

      {/* Top Floating Bar: SmartSearchBar + Quick Action Hotspot Chips + Settings Pill */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100vw-80px)] pointer-events-auto">
        {/* Smart Geocoding Search */}
        <SmartSearchBar
          onSelectLocation={(coords, zoom, pitch) => {
            mapRef.current?.flyTo({
              center: coords,
              zoom: zoom || 12.5,
              pitch: pitch ?? 60,
              duration: 2200,
              essential: true
            });
          }}
        />

        {/* Quick Action Hotspot Chips */}
        <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto py-0.5">
          {[
            { label: '🌐 Toàn cảnh', coords: DEFAULT_CENTER, zoom: DEFAULT_ZOOM, pitch: DEFAULT_PITCH },
            { label: 'Nha Trang', coords: [109.1967, 12.2388] as [number, number], zoom: 12.8, pitch: 58 },
            { label: 'P. Ninh Hòa', coords: [109.1306, 12.4961] as [number, number], zoom: 12.5, pitch: 55 },
            { label: 'Phan Rang', coords: [108.9950, 11.5650] as [number, number], zoom: 13.0, pitch: 56 },
            { label: 'Diên Khánh', coords: [109.0944, 12.2611] as [number, number], zoom: 12.5, pitch: 60 },
            { label: 'Hồ Đá Bàn', coords: [109.1006, 12.6517] as [number, number], zoom: 13.5, pitch: 65 },
            { label: 'Hồ Sông Sắt', coords: [108.9335, 11.8524] as [number, number], zoom: 13.5, pitch: 65 },
          ].map((chip) => (
            <button
              key={chip.label}
              onClick={() => {
                mapRef.current?.flyTo({
                  center: chip.coords,
                  zoom: chip.zoom,
                  pitch: chip.pitch,
                  duration: 2000,
                  essential: true
                });
              }}
              className="px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-medium text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 hover:bg-slate-900/90 transition shadow-sm whitespace-nowrap"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {/* System Info / Settings Compact Pill */}
        <button
          onClick={() => setShowKeyModal(true)}
          className="glass-panel px-3 py-1.5 rounded-xl border-white/10 hover:border-cyan-500/40 text-xs font-mono text-slate-300 hover:text-cyan-300 flex items-center gap-2 shadow-md transition ml-auto"
          title="Thông số hệ thống & Cấu hình API Key"
        >
          <div className="flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[11px] font-bold text-emerald-400">{fps} FPS</span>
          </div>
          <span className="text-slate-600">•</span>
          <div className="flex items-center gap-1 text-amber-300">
            <KeyRound className="w-3 h-3 text-amber-400" />
            <span className="text-[10px]">Cài đặt</span>
          </div>
        </button>
      </div>

      {/* ════════ GIAI ĐOẠN C: RIGHT TOOLSTRIP DOCK (THANH DOCK BÊN PHẢI) ════════ */}
      <RightToolstripDock
        activeTool={activeTool}
        onToggleTool={(tool) => {
          if (tool === 'forecast') {
            setShowFloodForecastModal(true);
            setActiveTool('timeline');
          } else if (tool === 'geoai') {
            setShowGeoAIModal(true);
            setActiveTool(null);
          } else if (tool === 'sitrep') {
            try {
              if (mapRef.current) {
                const canvas = mapRef.current.getCanvas();
                setMapSnapshotUri(canvas.toDataURL('image/png'));
              }
            } catch (err) {
              console.warn('Lỗi chụp canvas bản đồ SitRep:', err);
            }
            setActiveTool('sitrep');
          } else if (tool === 'hazard') {
            const next = activeTool === 'hazard' ? null : 'hazard';
            setActiveTool(next);
            if (next === 'hazard') {
              setShowFloodHazardLayer(true);
            }
          } else {
            setActiveTool(activeTool === tool ? null : tool);
          }
        }}
        showHUD={showElevationHUD}
        onToggleHUD={() => setShowElevationHUD(!showElevationHUD)}
        realtimeSolar={realtimeSolar}
        onToggleRealtimeSolar={() => setRealtimeSolar(!realtimeSolar)}
        basemapType={basemapType}
        onChangeBasemap={switchBasemap}
      />

      {/* ── Slide-in Panels khi click icon trên Right Toolstrip Dock ── */}
      {activeTool === 'terrain' && (
        <div className="absolute top-20 right-16 z-30 animate-in fade-in slide-in-from-right-3 duration-200">
          <TerrainExaggerationControls
            currentExaggeration={exaggeration}
            onExaggerationChange={handleExaggerationChange}
            onClose={() => setActiveTool(null)}
          />
        </div>
      )}

      {activeTool === 'hillshade' && (
        <div className="absolute top-20 right-16 z-30 animate-in fade-in slide-in-from-right-3 duration-200">
          <HillshadeTerrainLayer
            settings={hillshadeSettings}
            onSettingsChange={handleHillshadeChange}
            onClose={() => setActiveTool(null)}
          />
        </div>
      )}

      {/* Giai đoạn 3: Symbol & Stem Control Panel */}
      {activeTool === 'symbols' && (
        <div className="absolute top-20 right-16 z-30 animate-in fade-in slide-in-from-right-3 duration-200">
          <div
            className="glass-panel p-4 rounded-2xl border-emerald-500/30 space-y-3 w-64 shadow-2xl shadow-emerald-900/30"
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
                title="Đóng bảng trạm thủy văn"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Toggle biểu tượng */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Biểu Tượng Nổi 3D</span>
              <button
                onClick={() => setShowSymbolsLayer(!showSymbolsLayer)}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  showSymbolsLayer ? 'bg-emerald-600' : 'bg-slate-700'
                }`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  showSymbolsLayer ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
            </div>

            {/* Toggle thân neo */}
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Thân Neo Phát Sáng</span>
              <button
                onClick={() => setShowAnchorStems(!showAnchorStems)}
                className={`relative w-10 h-5 rounded-full transition-colors ${
                  showAnchorStems ? 'bg-cyan-600' : 'bg-slate-700'
                }`}
              >
                <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  showAnchorStems ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
            </div>

            {/* Bộ lọc vùng */}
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
                    className={`px-1.5 py-1 rounded-lg text-[10px] font-medium transition ${
                      symbolRegionFilter === r
                        ? 'bg-emerald-600/80 text-white border border-emerald-500'
                        : 'text-slate-400 border border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {r === 'all' ? 'Toàn Tỉnh' : r === 'Khanh Hoa' ? 'Phía Bắc' : 'Phía Nam'}
                  </button>
                ))}
              </div>
            </div>

            {/* Thống kê nhanh */}
            {hydroGeojson && (
              <div className="pt-1 border-t border-slate-800 space-y-1">
                {[{key:'alert3',label:'Báo Động 3',color:'text-red-400'},{key:'alert2',label:'Báo Động 2',color:'text-orange-400'},{key:'alert1',label:'Báo Động 1',color:'text-yellow-400'},{key:'normal',label:'An Toàn',color:'text-cyan-400'}].map(({key,label,color}) => {
                  const count = hydroGeojson.features.filter(f => f.properties.alert_status === key).length;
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

      {/* Giai đoạn Mới: Trung Tâm Chỉ Huy Tác Chiến Ngập Lụt & Hạ Tầng 3D */}
      {activeTool === 'hazard' && (
        <div className="absolute top-20 right-16 z-30 animate-in fade-in slide-in-from-right-3 duration-200">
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
            onFlyToCoordinates={(coords, zoom) => {
              if (mapRef.current) {
                mapRef.current.flyTo({ center: coords, zoom: zoom || 13.8, pitch: 65, duration: 2000 });
              }
            }}
            showBillboards={showFloodBillboards}
            onToggleBillboards={() => setShowFloodBillboards(!showFloodBillboards)}
            onOpenTimeline={() => setActiveTool('timeline')}
            onOpenSitRep={() => setActiveTool('sitrep')}
            onClose={() => setActiveTool(null)}
          />
        </div>
      )}

      {/* Thẻ Nổi 3D Billboard Trên Không Gian (Hình 3 Tứ Xuyên) */}
      <FloodRiskBillboardLayer
        map={mapRef.current}
        visible={activeTool === 'hazard' && showFloodBillboards}
      />

      {/* ── CỤM ĐIỀU HƯỚNG TÁC CHIẾN THỐNG NHẤT (UNIFIED CAMERA CLUSTER) ── */}
      <div className="absolute bottom-16 right-4 z-20 flex flex-col items-center gap-1.5 glass-panel p-1.5 rounded-2xl border-white/10 shadow-2xl backdrop-blur-xl bg-slate-950/85">
        {/* Reset North Compass Button */}
        <button
          onClick={resetNorth}
          className="w-10 h-10 rounded-xl flex flex-col items-center justify-center text-slate-300 hover:text-cyan-300 hover:bg-slate-800/80 transition relative group"
          title="Đặt lại hướng Bắc (Phím tắt: N)"
        >
          <Compass 
            className="w-4 h-4 text-cyan-400 transition-transform duration-300"
            style={{ transform: `rotate(${-currentBearing}deg)` }}
          />
          <span className="text-[8px] font-mono font-bold text-slate-400 leading-none">{currentBearing}°</span>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
            Hướng Bắc (N)
          </div>
        </button>

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* 2D / 3D Switcher Button */}
        <button
          onClick={toggle2D3D}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all relative group ${
            is3DMode
              ? 'bg-cyan-950/90 text-cyan-300 border border-cyan-700/60 font-bold shadow-md shadow-cyan-950'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/80 font-medium'
          }`}
          title="Chuyển đổi góc nhìn 2D / 3D (Phím tắt: 3)"
        >
          <span className="text-[11px] font-extrabold font-mono">{is3DMode ? '3D' : '2D'}</span>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
            Góc nhìn: <span className="text-cyan-300 font-bold">{is3DMode ? '3D Sa Bàn' : '2D Mặt Phẳng'}</span> (3)
          </div>
        </button>

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* Pitch Angle Stepper Buttons */}
        <div className="flex flex-col items-center gap-0.5">
          <button
            onClick={() => handlePitchChange(Math.min(85, currentPitch + 15))}
            className="w-10 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition text-[10px] font-bold flex items-center justify-center"
            title="Tăng góc nghiêng nhìn ngang"
          >
            +Tilt
          </button>
          <span className="text-[9px] font-mono text-cyan-300 font-bold leading-none py-0.5">{currentPitch}°</span>
          <button
            onClick={() => handlePitchChange(Math.max(0, currentPitch - 15))}
            className="w-10 h-7 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition text-[10px] font-bold flex items-center justify-center"
            title="Giảm góc nghiêng nhìn từ trên cao"
          >
            -Tilt
          </button>
        </div>

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* Zoom Controls */}
        <div className="flex flex-col items-center gap-1">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="w-10 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center"
            title="Phóng to (+)"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="w-10 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center"
            title="Thu nhỏ (-)"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* Fullscreen Toggle */}
        <button
          onClick={toggleFullscreen}
          className="w-10 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition flex items-center justify-center relative group"
          title={isFullscreen ? 'Thoát toàn màn hình (F)' : 'Toàn màn hình (F)'}
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4 text-cyan-400" /> : <Maximize2 className="w-4 h-4 text-slate-400" />}
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white whitespace-nowrap opacity-0 group-hover:opacity-100 transition pointer-events-none z-30 shadow-xl">
            {isFullscreen ? 'Thoát Toàn Màn Hình' : 'Toàn Màn Hình (F)'}
          </div>
        </button>
      </div>

      {/* Bottom Floating Bar: Real-time Cursor Elevation HUD (Dynamic Island Giai đoạn D) */}
      {showElevationHUD ? (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-200 max-w-[92vw]">
          <div className="glass-panel-glow px-4 py-2 rounded-full border-cyan-500/40 flex items-center gap-4 pointer-events-auto shadow-2xl backdrop-blur-xl bg-slate-950/90 text-xs">
            {/* Cao độ AMSL */}
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-full bg-gradient-to-br from-cyan-950 to-blue-950 border border-cyan-700/70 text-cyan-400">
                <Activity className="w-3.5 h-3.5 animate-pulse" />
              </div>
              <div className="flex items-baseline gap-1">
                <span className="text-base font-black text-white font-mono tracking-tight">
                  {cursorElevation
                    ? (cursorElevation.elevation > 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))
                    : '---'}
                </span>
                <span className="text-[11px] font-bold text-cyan-400">m</span>
                {cursorElevation && (
                  <span className={`ml-2 text-[10px] font-semibold px-2 py-0.2 rounded-full border hidden sm:inline-block ${
                    cursorElevation.elevation <= 0
                      ? 'bg-cyan-950/90 text-cyan-300 border-cyan-700'
                      : cursorElevation.elevation <= 15
                        ? 'bg-amber-950/90 text-amber-300 border-amber-700'
                        : cursorElevation.elevation <= 300
                          ? 'bg-emerald-950/90 text-emerald-300 border-emerald-700'
                          : cursorElevation.elevation <= 1000
                            ? 'bg-orange-950/90 text-orange-300 border-orange-700'
                            : 'bg-red-950/90 text-red-300 border-red-700'
                  }`}>
                    {cursorElevation.elevation <= 0
                      ? 'Vịnh & Biển'
                      : cursorElevation.elevation <= 15
                        ? 'Đồng Bằng Trũng Lũ'
                        : cursorElevation.elevation <= 300
                          ? 'Đồi Bán Sơn Địa'
                          : 'Núi Cao'}
                  </span>
                )}
              </div>
            </div>

            <div className="h-4 w-px bg-slate-800 hidden sm:block" />

            {/* Coordinate Readout */}
            <div className="text-xs font-mono hidden sm:flex items-center gap-2 text-slate-300">
              <span>{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N, ${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
            </div>

            <div className="h-4 w-px bg-slate-800 hidden md:block" />

            {/* Zoom & Camera State */}
            <div className="text-xs font-mono space-y-0.5 hidden md:flex items-center gap-2 text-slate-400">
              <span>z<span className="text-cyan-300 font-bold">{currentZoom}</span></span>
              <span>•</span>
              <span><span className="text-cyan-300 font-bold">{currentPitch}°</span> nghiêng</span>
            </div>

            <div className="h-4 w-px bg-slate-800" />

            {/* Nút Ẩn / Thu gọn HUD */}
            <button
              onClick={() => setShowElevationHUD(false)}
              className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Ẩn thanh HUD cao độ"
            >
              <EyeOff className="w-3.5 h-3.5 text-slate-400 hover:text-cyan-300" />
            </button>
          </div>
        </div>
      ) : (
        /* Nút Khôi Phục HUD khi đang ẩn */
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 pointer-events-auto animate-in fade-in slide-in-from-bottom-1 duration-200">
          <button
            onClick={() => setShowElevationHUD(true)}
            className="glass-panel px-3.5 py-1.5 rounded-full border-white/10 hover:border-cyan-500/40 text-xs font-medium text-slate-300 hover:text-cyan-300 flex items-center gap-2 shadow-2xl backdrop-blur-md transition group"
            title="Hiện thanh HUD cao độ & tọa độ"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition" />
            <span>Hiện HUD Cao Độ</span>
          </button>
        </div>
      )}
      {/* ════════ GIAI ĐOẠN 3: Biểu Tượng Nổi 3D & Thân Neo Thủy Văn ════════ */}

      {/* Lớp chỉ báo địa danh trọng điểm ở góc nhìn vĩ mô (chỉ hiện khi zoom < 11.2) */}
      <MajorLandmarksLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={true}
        onSelectLandmark={(coords, zoom, pitch) => {
          mapRef.current?.flyTo({
            center: coords,
            zoom: zoom || 12.5,
            pitch: pitch || 58,
            duration: 2000,
            essential: true,
          });
        }}
      />

      {/* Lớp biểu tượng nổi 3D toàn bộ trạm & hồ đập (chỉ hiện khi zoom >= 11.0) */}
      <ElevatedSymbolsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        onFeatureClick={(f) => setSelectedFeature(f)}
        visible={showSymbolsLayer}
        regionFilter={symbolRegionFilter}
      />

      {/* Thân neo phát sáng 3D động (chỉ hiện khi zoom >= 11.2 và trong khung nhìn) */}
      <DynamicAnchorStemsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        visible={showAnchorStems}
        regionFilter={symbolRegionFilter}
        minZoomThreshold={11.2}
        onFeatureClick={(f) => setSelectedFeature(f)}
        stemConfig={{ enablePulse: true }}
      />

      {/* Nhãn thông minh 3D khi click vào trạm */}
      <SmartBadge3D
        feature={selectedFeature}
        onClose={() => setSelectedFeature(null)}
        onOpenReservoirDetail={(feature) => {
          const service = TelemetryStreamService.getInstance();
          const found = service.getReservoirs().find(r => r.id === feature.properties.id);
          if (found) {
            if (onOpenReservoirDetail) {
              onOpenReservoirDetail(found);
            } else {
              setInternalReservoirModal(found);
            }
          }
        }}
      />

      {/* Hộp thoại chi tiết hồ chứa kỹ thuật */}
      {internalReservoirModal && (
        <React.Suspense fallback={null}>
          <ReservoirDetailModal
            reservoir={internalReservoirModal}
            onClose={() => setInternalReservoirModal(null)}
            onFlyTo={(coords) => {
              if (mapRef.current) {
                mapRef.current.flyTo({
                  center: coords,
                  zoom: 13,
                  pitch: 70,
                  bearing: 30,
                  duration: 2000,
                });
              }
            }}
          />
        </React.Suspense>
      )}

      {/* ════════ KẾ HOẠCH THỦY VĂN MỚI GIAI ĐOẠN 2 - 6: 6 LỚP THỦY VĂN CHUYÊN SÂU ════════ */}
      <Hydro3DEngineLayers
        map={mapRef.current}
        isMapLoaded={isLoaded}
        showCenterlines={showStrahlerRivers}
        showBanks={showHydroBanks}
        showWaterSurface={showHydroWaterSurface}
        showBathymetry={showHydroBathymetry}
        showCoastalBathymetry={showHydroCoastalBathymetry}
        showFloodDepth={showHydroFloodDepth}
        timelineHour={timelineHour}
        showSatelliteCompare={showSatelliteCompare}
        strahlerFilter={strahlerFilterMode}
        floodScenario={hydroFloodScenario}
        onSelectRiver={(river) => {
          setSelectedStrahlerRiver(river);
          setActiveTool('strahler_rivers');
        }}
        onSelectLake={(lake) => {
          const telemetryService = TelemetryStreamService.getInstance();
          const cleanName = lake.name.toLowerCase().replace('hồ', '').replace('đầm', '').trim();
          const found = telemetryService.getReservoirs().find(
            (r) => r.id === lake.id || r.name.toLowerCase().includes(cleanName)
          );
          if (found) {
            if (onOpenReservoirDetail) onOpenReservoirDetail(found);
            else setInternalReservoirModal(found);
          } else {
            const virtualRes: ReservoirTelemetry = {
              id: lake.id,
              name: lake.name,
              shortName: lake.name,
              type: 'reservoir',
              region: lake.province?.includes('Ninh Thuận') ? 'Ninh Thuan' : 'Khanh Hoa',
              province: lake.province || '',
              district: lake.district || '',
              river: lake.name,
              coordinates: lake.clickedCoords || [109.05, 12.2],
              elevation_m: lake.elevation_m || lake.mean_surface_ele_m || 28,
              capacity_total_m3: (lake.volume_mcm || 10) * 1e6,
              capacity_useful_m3: (lake.volume_mcm || 10) * 0.85 * 1e6,
              capacity_dead_m3: (lake.volume_mcm || 10) * 0.15 * 1e6,
              capacity_current_m3: (lake.volume_mcm || 10) * 0.78 * 1e6,
              capacity_current_pct: 78,
              water_level_m: lake.elevation_m || lake.mean_surface_ele_m || 28,
              water_level_normal_m: (lake.elevation_m || lake.mean_surface_ele_m || 28) + 2,
              water_level_flood_design_m: (lake.elevation_m || lake.mean_surface_ele_m || 28) + 4,
              water_level_dead_m: (lake.elevation_m || lake.mean_surface_ele_m || 28) - 5,
              inflow_m3s: lake.dis_avg_cms || 12.5,
              outflow_m3s: lake.dis_avg_cms || 12.5,
              spillway_type: 'Tràn xả lũ tự do có cửa van điều tiết',
              spillway_gates_total: 3,
              spillway_gates_open: 1,
              spillway_open: false,
              alert_status: 'normal',
              dam_height_m: lake.depth_avg_m ? Math.round(lake.depth_avg_m * 2.8) : 35,
              dam_length_m: lake.shore_len_km ? Math.round(lake.shore_len_km * 25) : 420,
              year_built: 2008,
              operator: 'Công ty TNHH MTV Khai thác Công trình Thủy lợi',
              description: `Hồ chứa ${lake.name} tích hợp từ cơ sở dữ liệu quốc tế HydroATLAS v1.0 (LakeATLAS / HydroLAKES). Diện tích mặt nước: ${lake.area_km2 || 'N/A'} km², Dung tích thiết kế: ${lake.volume_mcm || 'N/A'} triệu m³, Độ sâu trung bình: ${lake.depth_avg_m || lake.depth_m || 'N/A'}m.`,
              lastUpdated: 'Thời gian thực'
            };
            if (onOpenReservoirDetail) onOpenReservoirDetail(virtualRes);
            else setInternalReservoirModal(virtualRes);
          }
        }}
        onSelectStation={(stId) => {
          setSelectedBathymetryStationId(stId);
          setShowCrossSectionModal(true);
        }}
        onSelectFloodZone={(zone) => setSelectedHydroFloodZone(zone)}
      />

      {/* ════════ THANH CÔNG CỤ THỜI GIAN TƯƠNG LAI THU GỌN ════════ */}
      {activeTool === 'timeline' && (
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
          showRainGrid={showRainfallGrid}
          onToggleRainGrid={() => setShowRainfallGrid(!showRainfallGrid)}
          showInfra={showCriticalInfra}
          onToggleInfra={() => setShowCriticalInfra(!showCriticalInfra)}
          onOpenForecastModal={() => setShowFloodForecastModal(true)}
          onClose={() => {
            setTimelinePlaying(false);
            setActiveTool(null);
          }}
        />
      )}

      {/* Bảng điều khiển Hệ Thống Thủy Văn Chuyên Sâu 3D */}
      {activeTool === 'strahler_rivers' && (
        <div className="absolute top-20 right-16 z-30 animate-in fade-in slide-in-from-right-3 duration-200">
          <StrahlerRiverControls
            visible={showStrahlerRivers}
            onToggleVisible={() => setShowStrahlerRivers(!showStrahlerRivers)}
            filterMode={strahlerFilterMode}
            onFilterChange={(m) => setStrahlerFilterMode(m)}
            showBanks={showHydroBanks}
            onToggleBanks={() => setShowHydroBanks(!showHydroBanks)}
            showWaterSurface={showHydroWaterSurface}
            onToggleWaterSurface={() => setShowHydroWaterSurface(!showHydroWaterSurface)}
            showBathymetry={showHydroBathymetry}
            onToggleBathymetry={() => setShowHydroBathymetry(!showHydroBathymetry)}
            showCoastalBathymetry={showHydroCoastalBathymetry}
            onToggleCoastalBathymetry={() => setShowHydroCoastalBathymetry(!showHydroCoastalBathymetry)}
            onOpenCrossSectionModal={() => setShowCrossSectionModal(true)}
            showFloodDepth={showHydroFloodDepth}
            onToggleFloodDepth={() => setShowHydroFloodDepth(!showHydroFloodDepth)}
            floodScenario={hydroFloodScenario}
            onFloodScenarioChange={(sc) => setHydroFloodScenario(sc)}
            selectedRiver={selectedStrahlerRiver}
            onCloseSelectedRiver={() => setSelectedStrahlerRiver(null)}
            selectedFloodZone={selectedHydroFloodZone}
            onCloseSelectedFloodZone={() => setSelectedHydroFloodZone(null)}
            onOpenTimeline={() => setActiveTool('timeline')}
            onFlyToRiver={(river: any) => {
              if (mapRef.current) {
                let centerCoords = river.clickedCoords;
                if (!centerCoords) {
                  const isKhanhHoa = river.province?.includes('Khánh Hòa');
                  centerCoords = isKhanhHoa ? [109.12, 12.26] : [108.95, 11.58];
                }
                mapRef.current.flyTo({
                  center: centerCoords,
                  zoom: 13.0,
                  pitch: 66,
                  bearing: -20,
                  duration: 2000,
                });
              }
            }}
            onClose={() => setActiveTool(null)}
          />
        </div>
      )}

      {/* Modal Trắc Ngang Hình Học Đáy Sông & Bathymetry SVG */}
      <RiverCrossSectionModal
        isOpen={showCrossSectionModal}
        onClose={() => setShowCrossSectionModal(false)}
        selectedStationId={selectedBathymetryStationId}
      />

      {/* Giai đoạn 5: Modal Phân Hệ Trí Tuệ Địa Không Gian GeoAI Workbench (500 Cây) */}
      <GeoAIWorkbenchModal
        isOpen={showGeoAIModal}
        onClose={() => setShowGeoAIModal(false)}
        onFlyToCoordinates={(coords) => {
          if (mapRef.current) {
            mapRef.current.flyTo({
              center: coords,
              zoom: 12.8,
              pitch: 68,
              bearing: -15,
              duration: 2200,
            });
          }
        }}
      />

      {/* ════════ GIAI ĐOẠN 6: PHÂN VÙNG RỦI RO NGẬP & TUYẾN SƠ TÁN ════════ */}
      <FloodHazardLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={showFloodHazardLayer}
        selectedScenario={floodScenario}
        selectedDepthClass={floodDepthClass}
        onSelectZone={(zone) => setSelectedFloodZone(zone)}
      />

      <EvacuationNetworkLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={showEvacNetworkLayer}
        onSelectShelter={(shelter, coords) => {
          setSelectedEmergencyShelter(shelter);
          setSelectedShelterCoords(coords);
        }}
        onSelectRoute={(route) => setSelectedEvacRoute(route)}
      />

      {/* ════════════════════════════════════════════════════════════════════ */}
      {/* ════════ TÍNH NĂNG MỚI: DỰ BÁO LŨ THEO GIAI ĐOẠN & DÒNG CHẢY ════════ */}
      <StreamflowVectorLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={activeTool === 'timeline' && showStreamflowVectors}
        currentHour={timelineHour}
      />

      <RainfallGridLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={activeTool === 'timeline' && showRainfallGrid}
        currentHour={timelineHour}
      />

      <CriticalInfrastructureLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visible={activeTool === 'hazard' || (activeTool === 'timeline' && showCriticalInfra)}
        currentHour={timelineHour}
        onSelectPOI={(poi) => {
          if (poi && poi.coordinates && mapRef.current) {
            mapRef.current.flyTo({
              center: poi.coordinates,
              zoom: 13.5,
              pitch: 60,
              duration: 1800,
            });
          }
        }}
      />

      <DynamicFloodForecastModal
        isOpen={showFloodForecastModal}
        onClose={() => setShowFloodForecastModal(false)}
        currentHour={timelineHour}
        onSelectHour={(h) => setTimelineHour(h)}
        onFlyToCoords={(coords) => {
          if (mapRef.current) {
            mapRef.current.flyTo({
              center: coords,
              zoom: 13.8,
              pitch: 65,
              duration: 2000,
            });
          }
        }}
      />

      {/* ════════════════════════════════════════════════════════════════════ */}

      {/* Settings & API Key Modal Dialog */}
      {showKeyModal && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-3xl border-cyan-500/40 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-amber-500/20 rounded-xl border border-amber-500/40">
                  <KeyRound className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">Cài Đặt & Thông Số Kỹ Thuật</h3>
                  <span className="text-xs text-slate-400">FVM 3D Engine • Tỉnh Khánh Hòa</span>
                </div>
              </div>
              <button
                onClick={() => setShowKeyModal(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* System Specs Overview */}
            <div className="grid grid-cols-2 gap-2 text-center text-xs">
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Tốc độ khung hình</span>
                <span className="text-sm font-bold font-mono text-emerald-400">{fps} FPS (Mượt mà)</span>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 block">Lưới dữ liệu DEM</span>
                <span className="text-sm font-bold font-mono text-cyan-300">362.781 điểm (15 ĐVHC)</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Khóa API hiện đang cấu hình trong tệp môi trường <code className="text-cyan-300">.env</code>:
            </p>

            <div className="space-y-2">
              <label className="text-xs text-slate-400 font-medium block">API Key Hiện Tại:</label>
              <div className="flex gap-2">
                <input 
                  type="text"
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-sm text-cyan-300 font-mono focus:outline-none focus:border-cyan-500"
                />
                <button
                  onClick={() => setShowKeyModal(false)}
                  className="px-4 py-2 bg-cyan-600 hover:bg-cyan-500 text-white rounded-xl text-xs font-semibold transition"
                >
                  Xong
                </button>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-[11px] text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Bản đồ 3D hoạt động hoàn toàn độc lập:</span>
              </div>
              <p>Nguồn gạch vệ tinh ESRI, CARTO và địa hình 3D AWS Terrarium được tích hợp sẵn không bị giới hạn bởi API key bên thứ ba.</p>
            </div>
          </div>
        </div>
      )}

      {/* ── Giai đoạn D: Thẻ Cảnh Báo Ngữ Cảnh Khi Rê Chuột (Contextual Hover Popover Card) ── */}
      <ContextualHoverAlertCard
        data={hoverAlertData}
        containerWidth={mapContainerRef.current?.clientWidth || 1200}
        containerHeight={mapContainerRef.current?.clientHeight || 840}
      />

      {/* ── Giai đoạn E: Modal Mặt Cắt Cao Độ 3D & Mực Nước Lũ ── */}
      <InteractiveCrossSectionModal
        isOpen={activeTool === 'cross_section'}
        onClose={() => setActiveTool(null)}
        onFlyToSection={(coords) => {
          mapRef.current?.flyTo({
            center: coords,
            zoom: 12.5,
            pitch: 65,
            duration: 2000
          });
        }}
      />

      {/* ── Giai đoạn E: Modal Báo Cáo Tình Huống Khẩn Cấp PCTT SitRep ── */}
      <EmergencySitRepModal
        isOpen={activeTool === 'sitrep'}
        onClose={() => setActiveTool(null)}
        mapCanvasSnapshot={mapSnapshotUri}
        floodScenario={floodScenario}
        glofasDayOffset={3}
      />
    </div>
  );
};

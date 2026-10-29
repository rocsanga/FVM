import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl, { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { 
  Compass, 
  ZoomIn, 
  ZoomOut, 
  Eye, 
  MapPin, 
  Activity, 
  Layers, 
  Gauge, 
  Sparkles,
  KeyRound,
  CheckCircle2,
  Satellite,
  Radio,
  Filter,
  CloudRain
} from 'lucide-react';
import { ElevationService, ElevationLookupResult } from '../../services/elevationService';
import { TerrainExaggerationControls } from './TerrainExaggerationControls';
import { HillshadeTerrainLayer, HillshadeSettings } from './HillshadeTerrainLayer';
import { API_CONFIG } from '../config/apiConfig';
// ── Giai đoạn 3 & 4: Biểu Tượng Nổi 3D, Thân Neo & Viễn Trắc Thủy Văn ───
import { ElevatedSymbolsLayer, HydrologyFeature, HydrologyFeatureCollection } from './ElevatedSymbolsLayer';
import { DynamicAnchorStemsLayer } from './DynamicAnchorStemsLayer';
import { SmartBadge3D } from './SmartBadge3D';
import { TelemetryStreamService, ReservoirTelemetry } from '../../services/telemetryStreamService';
// ── Kế hoạch Tính Năng Thủy Văn Chuyên Sâu: 6 Trụ Cột ───────────────────
import { HydroLayers, HydroLayerVisibility } from './HydroLayers';
import { FloodForecastControls } from './FloodForecastControls';
import { RiverCorridor3DModal } from './RiverCorridor3DModal';

const ReservoirDetailModal = React.lazy(() =>
  import('./ReservoirDetailModal').then((m) => ({ default: m.ReservoirDetailModal }))
);

// Tọa độ trung tâm hành lang liên vùng Khánh Hòa - Ninh Thuận
const DEFAULT_CENTER: [number, number] = [108.99, 12.00];
const DEFAULT_ZOOM = 8.6;
const DEFAULT_PITCH = 62;
const DEFAULT_BEARING = -15;

// Điểm bay chiến lược Giai đoạn 2
const STRATEGIC_FLIGHT_POINTS = [
  {
    id: 'overview',
    name: 'Toàn Cảnh KH - NT',
    center: DEFAULT_CENTER,
    zoom: 8.6,
    pitch: 58,
    bearing: -15,
    tag: 'Tổng thể 8.500+ km²'
  },
  {
    id: 'hon_ba',
    name: 'Đỉnh Hòn Bà (1.578m)',
    center: [108.9499, 12.1201] as [number, number],
    zoom: 12.8,
    pitch: 74,
    bearing: 45,
    tag: 'Núi cao Khánh Hòa'
  },
  {
    id: 'nui_chua',
    name: 'Dãy Núi Chúa (1.039m)',
    center: [109.1330, 11.7160] as [number, number],
    zoom: 12.2,
    pitch: 70,
    bearing: -35,
    tag: 'Bán khô hạn ven biển'
  },
  {
    id: 'ngoan_muc',
    name: 'Đèo Ngoạn Mục',
    center: [108.6400, 11.8300] as [number, number],
    zoom: 12.4,
    pitch: 76,
    bearing: 85,
    tag: 'Dốc đứng Đơn Dương - Ninh Sơn'
  },
  {
    id: 'phuoc_binh',
    name: 'VQG Phước Bình (>2.000m)',
    center: [108.6621, 12.0910] as [number, number],
    zoom: 12.2,
    pitch: 72,
    bearing: 20,
    tag: 'Đỉnh cao nhất toàn vùng'
  }
];

// Định dạng nguồn gạch bản đồ nền
type BasemapType = 'dark' | 'satellite' | 'streets';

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
  const [activePreset, setActivePreset] = useState('overview');
  const [basemapType, setBasemapType] = useState<BasemapType>('dark');
  const [customKey, setCustomKey] = useState(API_CONFIG.apiKey);
  const [showKeyModal, setShowKeyModal] = useState(false);

  // Trạng thái Hillshade
  const [hillshadeSettings, setHillshadeSettings] = useState<HillshadeSettings>({
    enabled: true,
    exaggeration: 0.65,
    illuminationDirection: 315,
    shadowColor: '#050b14',
    highlightColor: '#06b6d4'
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

  // Panel điều khiển hiển thị
  const [showTerrainPanel, setShowTerrainPanel] = useState(true);
  const [showHillshadePanel, setShowHillshadePanel] = useState(false);

  // ── Giai đoạn 3 & 4: State phân hệ biểu tượng nổi & thân neo ─────────────
  const [hydroGeojson, setHydroGeojson] = useState<HydrologyFeatureCollection | null>(null);
  const [showSymbolsLayer, setShowSymbolsLayer] = useState(true);
  const [showAnchorStems, setShowAnchorStems] = useState(true);
  const [selectedFeature, setSelectedFeature] = useState<HydrologyFeature | null>(null);
  const [symbolRegionFilter, setSymbolRegionFilter] = useState<'all' | 'Khanh Hoa' | 'Ninh Thuan'>('all');
  const [showSymbolControlPanel, setShowSymbolControlPanel] = useState(false);
  const [internalReservoirModal, setInternalReservoirModal] = useState<ReservoirTelemetry | null>(null);

  // ── Kế Hoạch Tính Năng Thủy Văn Chuyên Sâu 6 Trụ Cột (HydroSHEDS/OSM/GEBCO/SAR/GloFAS) ──
  const [hydroVisibility, setHydroVisibility] = useState<HydroLayerVisibility>({
    showRivers: true,
    showBasins: false,
    showOsmInfra: true,
    showGebco: true,
    showSentinel1SAR: true,
    showGloFASForecast: true,
  });
  const [glofasDayOffset, setGlofasDayOffset] = useState<number>(3); // Mặc định ngày 3: Đỉnh lũ
  const [showCorridorModal, setShowCorridorModal] = useState<boolean>(false);
  const [selectedFeatureInfo, setSelectedFeatureInfo] = useState<{ title: string; info: Record<string, string | number> } | null>(null);
  const [showFloodForecastBar, setShowFloodForecastBar] = useState<boolean>(true);

  // ── Nạp dữ liệu GeoJSON thủy văn & Đồng bộ Telemetry Stream thời gian thực ─
  useEffect(() => {
    const telemetryService = TelemetryStreamService.getInstance();
    telemetryService.initialize();

    // Nạp ban đầu từ file JSON
    fetch('/data/hydrology_stations_phase3.json')
      .then((r) => r.json())
      .then((data: HydrologyFeatureCollection) => setHydroGeojson(data))
      .catch((err) => console.warn('Không thể nạp dữ liệu thủy văn GĐ3:', err));

    // Đăng ký nhận cập nhật stream thời gian thực
    const unsubscribe = telemetryService.subscribe(() => {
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

  // Hàm tạo Style Specification cho MapLibre GL
  const createMapStyle = useCallback((type: BasemapType): StyleSpecification => {
    let rasterTileUrl = 'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png';
    let attribution = '© CARTO, © OpenStreetMap contributors';

    if (type === 'satellite') {
      rasterTileUrl = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
      attribution = '© Esri, Maxar, Earthstar Geographics';
    } else if (type === 'streets') {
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
        // Nguồn địa hình AWS Terrarium: SRTM 30m toàn cầu bao phủ trọn vẹn Khánh Hòa - Ninh Thuận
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
        preserveDrawingBuffer: false, // Tắt preserveDrawingBuffer để GPU không giữ bản sao frame cũ
        powerPreference: 'high-performance', // Ưu tiên GPU rời nếu có (NVIDIA/AMD)
        failIfMajorPerformanceCaveat: false,
      }
    });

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

        // Thêm bầu trời & sương mù 3D khí quyển
        map.setSky({
          'sky-color': '#020617',
          'sky-horizon-blend': 0.5,
          'horizon-color': '#0f172a',
          'horizon-fog-blend': 0.8,
          'fog-color': '#090d16',
          'fog-ground-blend': 0.6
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
          'sky-color': '#020617',
          'sky-horizon-blend': 0.5,
          'horizon-color': '#0f172a',
          'horizon-fog-blend': 0.8,
          'fog-color': '#090d16',
          'fog-ground-blend': 0.6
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

  // Bay đến điểm chiến lược
  const flyToStrategicPoint = (point: typeof STRATEGIC_FLIGHT_POINTS[0]) => {
    if (!mapRef.current) return;
    setActivePreset(point.id);
    mapRef.current.flyTo({
      center: point.center,
      zoom: point.zoom,
      pitch: point.pitch,
      bearing: point.bearing,
      essential: true,
      duration: 2500
    });
  };

  return (
    <div className="relative w-full h-[840px] rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-slate-950" style={{ contain: 'layout style paint', willChange: 'transform' }}>
      {/* Container bản đồ MapLibre */}
      <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" style={{ transform: 'translateZ(0)' }} />

      {/* Top Floating Bar: Tên vùng & Chỉ số FPS & API Key Badge */}
      <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-3">
        <div className="glass-panel px-4 py-2 rounded-2xl border-white/10 flex items-center gap-3">
          <div className="p-1.5 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white tracking-wide uppercase">
                3D Terrain Mesh Engine
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 font-mono border border-emerald-800">
                Sẵn Sàng
              </span>
            </div>
            <span className="text-[11px] text-slate-400">
              Khánh Hòa - Ninh Thuận (8.500+ km²)
            </span>
          </div>
        </div>

        {/* API Key Status Pill */}
        <button
          onClick={() => setShowKeyModal(true)}
          className="glass-panel px-3 py-2 rounded-2xl border-white/10 flex items-center gap-2 hover:border-amber-500/40 transition group"
          title="Xem & Cập nhật API Key hệ thống"
        >
          <KeyRound className="w-3.5 h-3.5 text-amber-400 group-hover:scale-110 transition" />
          <div className="text-xs font-mono">
            <span className="text-slate-400">API Key: </span>
            <span className="font-bold text-amber-300">{customKey}</span>
          </div>
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-950/80 text-amber-300 border border-amber-700">
            Kích hoạt
          </span>
        </button>

        {/* FPS Counter Badge */}
        <div className="glass-panel px-3 py-2 rounded-2xl border-white/10 flex items-center gap-2">
          <Gauge className="w-4 h-4 text-emerald-400" />
          <div className="text-xs font-mono">
            <span className="text-slate-400">FPS: </span>
            <span className="font-bold text-emerald-400">{fps}</span>
          </div>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-700">
            Mượt mà
          </span>
        </div>
      </div>

      {/* Top Right: Basemap Selector & Strategic Flight Viewpoints */}
      <div className="absolute top-4 right-4 z-20 flex flex-col items-end gap-2">
        {/* Basemap Switcher Buttons */}
        <div className="glass-panel p-1.5 rounded-2xl border-white/10 flex items-center gap-1">
          <button
            onClick={() => switchBasemap('dark')}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
              basemapType === 'dark'
                ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold shadow-md shadow-cyan-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Bản Đồ Tối (Dark)
          </button>
          <button
            onClick={() => switchBasemap('satellite')}
            className={`px-3 py-1 rounded-xl text-xs font-medium flex items-center gap-1 transition ${
              basemapType === 'satellite'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-semibold shadow-md shadow-emerald-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Satellite className="w-3.5 h-3.5" />
            <span>Vệ Tinh 3D</span>
          </button>
          <button
            onClick={() => switchBasemap('streets')}
            className={`px-3 py-1 rounded-xl text-xs font-medium transition ${
              basemapType === 'streets'
                ? 'bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold shadow-md shadow-blue-500/20'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Đường Phố (OSM)
          </button>
        </div>

        {/* Strategic Points */}
        <div className="glass-panel p-2 rounded-2xl border-white/10 flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-cyan-400 ml-1 mr-0.5" />
          <span className="text-xs font-bold text-slate-300 mr-1">Bay 3D:</span>
          {STRATEGIC_FLIGHT_POINTS.map((pt) => {
            const isCurrent = activePreset === pt.id;
            return (
              <button
                key={pt.id}
                onClick={() => flyToStrategicPoint(pt)}
                className={`px-2.5 py-1 rounded-xl text-xs font-medium transition ${
                  isCurrent
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold shadow-md shadow-cyan-500/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
                }`}
                title={pt.tag}
              >
                {pt.name}
              </button>
            );
          })}
        </div>

        {/* Layer Toggle Pills */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTerrainPanel(!showTerrainPanel)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium glass-pill flex items-center gap-1.5 transition ${
              showTerrainPanel ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40' : 'text-slate-400'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Phóng Đại ({exaggeration}x)</span>
          </button>

          <button
            onClick={() => setShowHillshadePanel(!showHillshadePanel)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium glass-pill flex items-center gap-1.5 transition ${
              showHillshadePanel ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'text-slate-400'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Đổ Bóng ({hillshadeSettings.enabled ? 'Bật' : 'Tắt'})</span>
          </button>

          {/* Giai đoạn 3 - Toggle Biểu Tượng Thủy Văn */}
          <button
            onClick={() => setShowSymbolControlPanel(!showSymbolControlPanel)}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium glass-pill flex items-center gap-1.5 transition ${
              showSymbolsLayer ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'text-slate-400'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>Trạm & Hồ Đập ({hydroGeojson?.features.length ?? 0})</span>
          </button>

          {/* Phân hệ Thủy Văn Chuyên Sâu 6 Trụ Cột (GloFAS & SAR) */}
          <button
            onClick={() => setShowFloodForecastBar(!showFloodForecastBar)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold glass-pill flex items-center gap-1.5 transition ${
              showFloodForecastBar
                ? 'bg-gradient-to-r from-cyan-500/30 to-blue-600/30 text-cyan-200 border-cyan-400 shadow-md shadow-cyan-950'
                : 'text-slate-400'
            }`}
          >
            <CloudRain className="w-3.5 h-3.5 text-cyan-400" />
            <span>Dự Báo Lũ GloFAS & SAR</span>
          </button>
        </div>
      </div>

      {/* Floating Control Panels (Left Side) */}
      <div className="absolute top-20 left-4 z-20 space-y-3">
        {showTerrainPanel && (
          <TerrainExaggerationControls
            currentExaggeration={exaggeration}
            onExaggerationChange={handleExaggerationChange}
          />
        )}

        {showHillshadePanel && (
          <HillshadeTerrainLayer
            settings={hillshadeSettings}
            onSettingsChange={handleHillshadeChange}
          />
        )}

        {/* Giai đoạn 3: Symbol & Stem Control Panel */}
        {showSymbolControlPanel && (
          <div
            className="glass-panel p-4 rounded-2xl border-emerald-500/30 space-y-3 w-60 shadow-2xl shadow-emerald-900/30"
            style={{ background: 'rgba(2,15,10,0.88)', backdropFilter: 'blur(14px)' }}
          >
            <div className="flex items-center gap-2 pb-1 border-b border-emerald-900/60">
              <div className="p-1.5 rounded-lg bg-emerald-900/60 border border-emerald-700/60">
                <Radio className="w-3.5 h-3.5 text-emerald-400" />
              </div>
              <div>
                <div className="text-xs font-bold text-emerald-300">Phân Hệ Biểu Tượng Nổi</div>
                <div className="text-[10px] text-slate-500">Giai Đoạn 3 - Anchor Stems</div>
              </div>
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
                    {r === 'all' ? 'Tất cả' : r === 'Khanh Hoa' ? 'KH' : 'NT'}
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
        )}
      </div>

      {/* Right Side: 3D Camera & Orientation Controls */}
      <div className="absolute bottom-20 right-4 z-20 flex flex-col gap-2">
        {/* 2D / 3D Switcher Button */}
        <button
          onClick={toggle2D3D}
          className={`p-3 rounded-2xl glass-panel border flex flex-col items-center justify-center gap-1 shadow-xl transition-all duration-300 hover:scale-105 ${
            is3DMode
              ? 'border-cyan-500/50 bg-cyan-950/80 text-cyan-300 shadow-cyan-500/20'
              : 'border-white/10 bg-slate-900/80 text-slate-400'
          }`}
          title="Chuyển đổi góc nhìn 2D (nhìn thẳng) / 3D (nghiêng 65 độ)"
        >
          <span className="text-xs font-extrabold font-mono">{is3DMode ? '3D' : '2D'}</span>
          <span className="text-[9px] uppercase tracking-wider">{is3DMode ? 'Địa Hình' : 'Mặt Phẳng'}</span>
        </button>

        {/* Reset North Compass Button */}
        <button
          onClick={resetNorth}
          className="p-3 rounded-2xl glass-panel border border-white/10 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/40 flex flex-col items-center justify-center gap-1 shadow-xl transition hover:scale-105"
          title="Khóa và đưa về hướng Bắc (Bearing: 0°)"
        >
          <Compass 
            className="w-5 h-5 text-cyan-400 transition-transform duration-300"
            style={{ transform: `rotate(${-currentBearing}deg)` }}
          />
          <span className="text-[9px] font-mono font-bold text-slate-400">{currentBearing}°</span>
        </button>

        {/* Pitch Angle Stepper Buttons */}
        <div className="glass-panel p-1.5 rounded-2xl border-white/10 flex flex-col items-center gap-1">
          <button
            onClick={() => handlePitchChange(Math.min(85, currentPitch + 15))}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition text-xs font-bold"
            title="Tăng góc nghiêng nhìn ngang sườn núi"
          >
            +Tilt
          </button>
          <span className="text-[10px] font-mono text-cyan-300 font-bold">{currentPitch}°</span>
          <button
            onClick={() => handlePitchChange(Math.max(0, currentPitch - 15))}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition text-xs font-bold"
            title="Giảm góc nghiêng nhìn từ trên cao xuống"
          >
            -Tilt
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="glass-panel p-1.5 rounded-2xl border-white/10 flex flex-col items-center gap-1">
          <button
            onClick={() => mapRef.current?.zoomIn()}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Phóng to"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            onClick={() => mapRef.current?.zoomOut()}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Thu nhỏ"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Bottom Floating Bar: Real-time Cursor Elevation HUD */}
      <div className="absolute bottom-4 left-4 right-4 z-20 flex flex-wrap items-center justify-between gap-3 pointer-events-none">
        <div className="glass-panel-glow px-5 py-3 rounded-2xl border-cyan-500/30 flex items-center gap-6 pointer-events-auto shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-950 border border-cyan-800">
              <Activity className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                Cao Độ Con Trỏ Thực Tế (AMSL)
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-xl font-black text-white font-mono">
                  {cursorElevation
                    ? (cursorElevation.elevation > 0 ? `+${cursorElevation.elevation.toFixed(1)}` : cursorElevation.elevation.toFixed(1))
                    : '---'}
                </span>
                <span className="text-xs font-semibold text-cyan-400">m</span>
              </div>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          {/* Coordinate Readout */}
          <div className="text-xs font-mono space-y-0.5">
            <div className="text-slate-400">
              Kinh độ: <span className="text-slate-200 font-semibold">{cursorCoords ? `${cursorCoords.lon.toFixed(4)}°E` : '---'}</span>
            </div>
            <div className="text-slate-400">
              Vĩ độ: <span className="text-slate-200 font-semibold">{cursorCoords ? `${cursorCoords.lat.toFixed(4)}°N` : '---'}</span>
            </div>
          </div>

          <div className="h-8 w-px bg-slate-800" />

          {/* Zoom & Camera State */}
          <div className="text-xs font-mono space-y-0.5">
            <div className="text-slate-400">
              Thu phóng: <span className="text-cyan-300 font-semibold">z{currentZoom}</span>
            </div>
            <div className="text-slate-400">
              Góc nghiêng: <span className="text-cyan-300 font-semibold">{currentPitch}°</span> (Xoay: {currentBearing}°)
            </div>
          </div>
        </div>

        {/* Legend Hint */}
        <div className="glass-panel px-4 py-2.5 rounded-2xl border-white/10 text-xs text-slate-400 pointer-events-auto flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span>Giữ chuột phải để xoay 3D • Nhấp nút Vệ Tinh để xem ảnh địa hình thực tế</span>
        </div>
      </div>
      {/* ════════ GIAI ĐOẠN 3: Biểu Tượng Nổi 3D & Thân Neo Thủy Văn ════════ */}

      {/* Lớp biểu tượng nổi 3D toàn bộ trạm & hồ đập */}
      <ElevatedSymbolsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        onFeatureClick={(f) => setSelectedFeature(f)}
        visible={showSymbolsLayer}
        regionFilter={symbolRegionFilter}
      />

      {/* Thân neo phát sáng 3D động */}
      <DynamicAnchorStemsLayer
        map={mapRef.current}
        isMapLoaded={isLoaded}
        geojsonData={hydroGeojson}
        visible={showAnchorStems}
        regionFilter={symbolRegionFilter}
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

      {/* ════════ PHÂN HỆ THỦY VĂN CHUYÊN SÂU: 6 TRỤ CỘT DỮ LIỆU ════════ */}
      <HydroLayers
        map={mapRef.current}
        isMapLoaded={isLoaded}
        visibility={hydroVisibility}
        glofasDayOffset={glofasDayOffset}
        onSelectFeature={(title, info) => setSelectedFeatureInfo({ title, info })}
        onOpenCorridorModal={() => setShowCorridorModal(true)}
      />

      {/* Bảng điều khiển dự báo lũ GloFAS & Vết ngập Sentinel-1 SAR */}
      {showFloodForecastBar && (
        <FloodForecastControls
          currentDayOffset={glofasDayOffset}
          onDayChange={(d) => setGlofasDayOffset(d)}
          visibility={hydroVisibility}
          onToggleLayer={(k) => setHydroVisibility((prev) => ({ ...prev, [k]: !prev[k] }))}
          onOpenCorridorModal={() => setShowCorridorModal(true)}
          selectedFeatureInfo={selectedFeatureInfo}
          onCloseFeatureInfo={() => setSelectedFeatureInfo(null)}
        />
      )}

      {/* Hộp thoại Mặt cắt 3D Lòng Sông & Hành lang thoát lũ Qgis2threejs */}
      {showCorridorModal && (
        <RiverCorridor3DModal
          onClose={() => setShowCorridorModal(false)}
          onFlyToSection={(coords) => {
            if (mapRef.current) {
              mapRef.current.flyTo({
                center: coords,
                zoom: 13.5,
                pitch: 70,
                bearing: 25,
                duration: 2000,
              });
            }
            setShowCorridorModal(false);
          }}
        />
      )}

      {/* ════════════════════════════════════════════════════════════════════ */}

      {/* API Key Modal Dialog */}
      {showKeyModal && (
        <div className="absolute inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-panel p-6 rounded-3xl border-cyan-500/40 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-amber-500/20 rounded-xl border border-amber-500/40">
                <KeyRound className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Cấu Hình API Key Hệ Thống</h3>
                <span className="text-xs text-slate-400">Đã lưu trong tệp: d:\projects\FVM\.env</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Khóa API của bạn hiện đang được áp dụng cho toàn bộ các phân hệ của dự án:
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
    </div>
  );
};

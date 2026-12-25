/**
 * src/components/RiverEditorStudioPage.tsx
 * Trang River & Waterbody Editor Studio — Chạy độc lập với bản đồ chính
 * Tránh xung đột sự kiện với HydrologyDashboard, StrahlerRiverControls và các panel khác
 * Dữ liệu đồng bộ về bản đồ chính qua localStorage + CustomEvent 'fvm:river-data-updated'
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl, { Map as MapLibreMap, type StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { ArrowLeft, Layers, AlertTriangle, HardDrive, CheckCircle2 } from 'lucide-react';
import { RiverEditorStudioModal } from './RiverEditorStudioModal';
import { RiverExportManager } from '../models/riverEditor/riverExportManager';
import { RiverLayersController } from '../map/controllers/riverLayersController';
import { MapHoverDispatcher } from '../map/controllers/mapHoverDispatcher';
import { MAPLIBRE_SMOOTH_PERF_OPTIONS, getLocalGlyphsUrl } from '../map/controllers/basemapController';

interface RiverEditorStudioPageProps {
  onBack: () => void;
}

function createStudioMapStyle(): StyleSpecification {
  return {
    version: 8,
    glyphs: getLocalGlyphsUrl(),
    sources: {
      satellite: {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        attribution: 'Tiles &copy; Esri',
      },
    },
    layers: [
      {
        id: 'satellite-layer',
        type: 'raster',
        source: 'satellite',
        minzoom: 0,
        maxzoom: 20,
      },
    ],
  };
}

export const RiverEditorStudioPage: React.FC<RiverEditorStudioPageProps> = ({ onBack }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const studioApplyRef = useRef<(() => Promise<boolean>) | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [applySuccess, setApplySuccess] = useState(false);
  const [persistMode, setPersistMode] = useState<'idle' | 'project_api' | 'local_only'>(() =>
    RiverExportManager.getInstance().getLastPersistMode()
  );

  const registerStudioApply = useCallback((fn: () => Promise<boolean>) => {
    studioApplyRef.current = fn;
  }, []);

  // Khởi tạo MapLibre riêng cho trang Studio (không dùng chung với bản đồ chính)
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: createStudioMapStyle(),
      center: [109.19, 12.25],  // Nha Trang center
      zoom: 10.5,
      pitch: 0,
      bearing: 0,
      ...MAPLIBRE_SMOOTH_PERF_OPTIONS,
      pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 1.25) : 1,
      canvasContextAttributes: {
        antialias: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance',
      },
    });

    map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-left');

    map.on('load', async () => {
      mapRef.current = map;
      // Nạp các lớp sông hồ + catalog tùy biến trong 1 lượt duy nhất (tránh tải đúp)
      try {
        await RiverLayersController.setupRiverLayers(map);
      } catch (err) {
        console.warn('Lỗi nạp base rivers trên studio map:', err);
      }
      setMapReady(true);
    });

    return () => {
      MapHoverDispatcher.cleanup(map);
      RiverLayersController.cleanupRiverLayers(map);
      map.remove();
      mapRef.current = null;
      setMapReady(false);
    };
  }, []);

  // Khi người dùng nhấn "Áp Dụng Về Bản Đồ Chính", chờ lưu & nạp chồng hoàn tất rồi đồng bộ tức thì về bản đồ chính
  const handleApplyToMainMap = useCallback(async () => {
    if (isApplying) return;
    setIsApplying(true);
    try {
      if (studioApplyRef.current) {
        await studioApplyRef.current();
      } else {
        const manager = RiverExportManager.getInstance();
        if (mapRef.current) {
          await manager.applyToRuntimeMap(mapRef.current, { force: true });
        }
        await manager.persistToProjectFileNow();
        window.dispatchEvent(new CustomEvent('fvm:apply-river-to-main', {
          detail: { force: true, timestamp: Date.now() }
        }));
      }
      setPersistMode(RiverExportManager.getInstance().getLastPersistMode());
      setApplySuccess(true);
      setTimeout(() => setApplySuccess(false), 3500);
    } catch (err) {
      console.warn('[RiverEditorStudioPage] Lỗi áp dụng về bản đồ chính:', err);
    } finally {
      setIsApplying(false);
    }
  }, [isApplying]);

  // Tự động lưu & đồng bộ hoàn tất sang bản đồ chính trước khi nhấn Trở Về
  const handleBackToMainMap = useCallback(async () => {
    try {
      if (studioApplyRef.current) {
        await studioApplyRef.current();
      } else {
        const manager = RiverExportManager.getInstance();
        await manager.persistToProjectFileNow();
        window.dispatchEvent(new CustomEvent('fvm:apply-river-to-main', {
          detail: { force: true, timestamp: Date.now() }
        }));
      }
    } catch (err) {
      console.warn('[RiverEditorStudioPage] Lỗi đồng bộ khi quay về bản đồ chính:', err);
    }
    onBack();
  }, [onBack]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-950">
      {/* Studio Header */}
      <header className="min-h-11 py-1.5 sm:py-0 sm:h-11 flex-shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 bg-slate-950/95 border-b border-sky-500/20 z-20">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            onClick={handleBackToMainMap}
            className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">Quay Lại</span>
            <span className="hidden sm:inline">Trở Về Bản Đồ 3D</span>
          </button>
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <Layers className="w-4 h-4 text-sky-400 shrink-0" />
            <span className="text-xs sm:text-sm font-bold text-white truncate">
              <span className="sm:hidden">River Studio</span>
              <span className="hidden sm:inline">FVM River &amp; Waterbody Studio</span>
            </span>
            <span className="hidden md:inline-flex px-2 py-0.5 text-[10px] font-bold rounded-full bg-sky-950 text-sky-300 border border-sky-700/60 whitespace-nowrap shrink-0">
              Trang Biên Tập Riêng Biệt
            </span>
          </div>
        </div>

        {/* Apply to Main Map Button */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {applySuccess && (
            <span
              role="status"
              aria-live="polite"
              className={`hidden sm:inline text-xs font-semibold whitespace-nowrap ${
                persistMode === 'local_only' ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {persistMode === 'local_only'
                ? '✓ Đã áp dụng (Lưu cục bộ trình duyệt — hãy xuất GeoJSON để sao lưu)'
                : '✓ Đã lưu & đồng bộ về bản đồ chính!'}
            </span>
          )}
          {persistMode === 'local_only' && !applySuccess && (
            <span
              className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-amber-300 bg-amber-950/50 px-2 py-1 rounded-lg border border-amber-700/50 whitespace-nowrap"
              title="Bản triển khai tĩnh không có máy chủ ghi tệp trực tiếp; dữ liệu được lưu trong trình duyệt này. Dùng nút Xuất GeoJSON để sao lưu dài hạn."
            >
              <HardDrive className="w-3 h-3 shrink-0" />
              <span>Lưu cục bộ (Trình duyệt)</span>
            </span>
          )}
          {persistMode === 'project_api' && !applySuccess && (
            <span className="hidden xl:inline-flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-950/50 px-2 py-1 rounded-lg border border-emerald-700/50 whitespace-nowrap">
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span>Đã đồng bộ tệp dự án</span>
            </span>
          )}
          <button
            type="button"
            onClick={handleApplyToMainMap}
            disabled={isApplying}
            aria-label="Áp dụng dữ liệu sông hồ về bản đồ chính"
            className="px-2.5 sm:px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5 sm:gap-2 shadow-lg shadow-emerald-600/30 transition whitespace-nowrap"
          >
            <span className="sm:hidden">{isApplying ? 'Đang áp dụng...' : '⚡ Áp Dụng'}</span>
            <span className="hidden sm:inline">{isApplying ? '⏳ Đang Áp Dụng...' : '⚡ Áp Dụng Về Bản Đồ Chính'}</span>
          </button>

          <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-sky-300 bg-sky-950/40 px-2 py-1 rounded-lg border border-sky-700/40 whitespace-nowrap">
            <AlertTriangle className="w-3 h-3" />
            <span>Trang độc lập — không xung đột</span>
          </div>
        </div>
      </header>

      {/* Map Container */}
      <div className="flex-1 relative">
        <div ref={mapContainerRef} className="absolute inset-0 w-full h-full" />

        {/* River Editor Studio Modal mở mặc định trên bản đồ riêng này */}
        {mapReady && mapRef.current && (
          <RiverEditorStudioModal
            isOpen={true}
            onClose={handleBackToMainMap}
            map={mapRef.current}
            onRegisterApply={registerStudioApply}
          />
        )}

        {/* Loading overlay */}
        {!mapReady && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950">
            <div className="flex flex-col items-center gap-3">
              <div className="w-10 h-10 border-4 border-sky-500 border-t-transparent rounded-full animate-spin" />
              <p className="text-sky-300 text-sm font-medium">Đang khởi tạo bản đồ Studio riêng...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

/**
 * src/components/RiverEditorStudioModal.tsx
 * Giao Diện Không Gian Biên Tập & Số Hóa Mạng Lưới Sông Suối (FVM River Editor Studio)
 * Tích hợp MapLibre 3D, DEM Valley Snapping, Catmull-Rom Spline và Hot-Reload Runtime
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { Map as MapLibreMap, MapMouseEvent } from 'maplibre-gl';
import {
  PenTool,
  Move,
  Magnet,
  Spline as SplineIcon,
  ArrowLeftRight,
  Scissors,
  Trash2,
  Undo2,
  Redo2,
  Save,
  Download,
  Upload,
  Play,
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  Layers,
  RotateCcw
} from 'lucide-react';

import type {
  RiverVertex,
  RiverFeatureProperties,
  CustomRiverFeature
} from '../types/riverEditor.types';
import { RiverDrawingEngine } from '../models/riverEditor/riverDrawingEngine';
import { DemSnappingService } from '../models/riverEditor/demSnappingService';
import { RiverExportManager } from '../models/riverEditor/riverExportManager';
import {
  RiverEditorController,
  EDITOR_LAYERS
} from '../map/controllers/riverEditorController';

interface RiverEditorStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  map: MapLibreMap | null;
}

export const RiverEditorStudioModal: React.FC<RiverEditorStudioModalProps> = ({
  isOpen,
  onClose,
  map
}) => {
  // Engine tham chiếu duy nhất trong suốt vòng đời session
  const engineRef = useRef<RiverDrawingEngine>(new RiverDrawingEngine());
  const exportManager = RiverExportManager.getInstance();
  const snappingService = DemSnappingService.getInstance();

  // State giao diện
  const [activeTool, setActiveTool] = useState<'draw' | 'select'>('draw');
  const [autoValleySnap, setAutoValleySnap] = useState<boolean>(true);
  const [useSplineSmooth, setUseSplineSmooth] = useState<boolean>(true);
  const [selectedVertexIndex, setSelectedVertexIndex] = useState<number | null>(null);

  // Thuộc tính & Thống kê
  const [properties, setProperties] = useState<RiverFeatureProperties>(
    engineRef.current.getProperties()
  );
  const [vertices, setVertices] = useState<RiverVertex[]>([]);
  const [savedRivers, setSavedRivers] = useState<CustomRiverFeature[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('Sẵn sàng. Click trên bản đồ để thêm đỉnh mới.');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'warn'>('info');

  // Con trỏ chuột trực tiếp
  const [cursorInfo, setCursorInfo] = useState<{ lon: number; lat: number; ele: number } | null>(null);

  // Danh sách lưu trữ đã lưu
  const refreshSavedList = useCallback(() => {
    setSavedRivers(exportManager.getSavedRivers());
  }, [exportManager]);

  // Đồng bộ hình học lên MapLibre Layers
  const syncToMap = useCallback(
    (snappedCoord: RiverVertex | null = null) => {
      if (!map) return;
      const currentVerts = useSplineSmooth && vertices.length >= 3
        ? engineRef.current.getSmoothedVertices()
        : vertices;
      RiverEditorController.updateEditorGeometries(
        map,
        currentVerts,
        selectedVertexIndex,
        snappedCoord
      );
    },
    [map, vertices, useSplineSmooth, selectedVertexIndex]
  );

  // Khởi tạo Editor Layers trên Map khi Modal mở
  useEffect(() => {
    if (!isOpen || !map) return;

    RiverEditorController.setupEditorLayers(map);
    refreshSavedList();

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedVertexIndex !== null) {
          handleDeleteSelectedVertex();
        }
      } else if (e.key === 'Escape') {
        setSelectedVertexIndex(null);
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      RiverEditorController.clearEditorLayers(map);
    };
  }, [isOpen, map, refreshSavedList]);

  // Cập nhật Map khi vertices hoặc selectedIndex thay đổi
  useEffect(() => {
    if (isOpen && map) {
      syncToMap();
    }
  }, [isOpen, map, vertices, selectedVertexIndex, useSplineSmooth, syncToMap]);

  // Lắng nghe sự kiện click và mousemove trên bản đồ
  useEffect(() => {
    if (!isOpen || !map) return;

    const onMapClick = (e: MapMouseEvent) => {
      const lon = Math.round(e.lngLat.lng * 100000) / 100000;
      const lat = Math.round(e.lngLat.lat * 100000) / 100000;

      // 1. Kiểm tra nếu click trúng một đỉnh đã có (trong mode select)
      if (activeTool === 'select') {
        const hits = map.queryRenderedFeatures(e.point, {
          layers: [EDITOR_LAYERS.VERTICES_CIRCLES, EDITOR_LAYERS.MIDPOINTS_CIRCLES].filter(id => map.getLayer(id))
        });

        if (hits && hits.length > 0) {
          const hit = hits[0];
          if (hit.layer.id === EDITOR_LAYERS.VERTICES_CIRCLES) {
            const idx = hit.properties?.index;
            if (typeof idx === 'number') {
              setSelectedVertexIndex(idx);
              setStatusMessage(`Đã chọn đỉnh #${idx + 1} (Cao độ: ${vertices[idx]?.[2] ?? 0}m). Bấm Delete để xóa hoặc kéo chuột để dời.`);
              setStatusType('info');
              return;
            }
          } else if (hit.layer.id === EDITOR_LAYERS.MIDPOINTS_CIRCLES) {
            const insertAfter = hit.properties?.insertAfterIndex;
            if (typeof insertAfter === 'number') {
              const ele = snappingService.sampleElevation(lon, lat);
              engineRef.current.insertVertexAt(insertAfter + 1, [lon, lat, ele]);
              setVertices(engineRef.current.getVertices());
              setProperties(engineRef.current.getProperties());
              setSelectedVertexIndex(insertAfter + 1);
              setStatusMessage(`Đã chèn đỉnh mới vào giữa đoạn #${insertAfter + 1} và #${insertAfter + 2}.`);
              setStatusType('success');
              return;
            }
          }
        }

        // Nếu click ra khoảng trống trong mode select và đang chọn một đỉnh -> di chuyển đỉnh tới đó
        if (selectedVertexIndex !== null) {
          let targetCoord: RiverVertex = [lon, lat, snappingService.sampleElevation(lon, lat)];
          if (autoValleySnap) {
            targetCoord = snappingService.snapToValley(lon, lat, 45);
          }
          engineRef.current.updateVertex(selectedVertexIndex, targetCoord);
          setVertices(engineRef.current.getVertices());
          setProperties(engineRef.current.getProperties());
          setStatusMessage(`Đã dời đỉnh #${selectedVertexIndex + 1} tới vị trí mới (${targetCoord[0]}, ${targetCoord[1]}).`);
          setStatusType('success');
          return;
        }
      }

      // 2. Chế độ vẽ mới (Draw mode) -> Thêm đỉnh tiếp theo vào tuyến
      if (activeTool === 'draw') {
        let newVertex: RiverVertex = [lon, lat, snappingService.sampleElevation(lon, lat)];
        if (autoValleySnap) {
          newVertex = snappingService.snapToValley(lon, lat, 45);
        }

        engineRef.current.addVertex(newVertex, false);
        const updated = engineRef.current.getVertices();
        setVertices(updated);
        setProperties(engineRef.current.getProperties());
        setSelectedVertexIndex(updated.length - 1);
        setStatusMessage(`Đã thêm đỉnh #${updated.length} (Cao độ: ${newVertex[2]}m).`);
        setStatusType('info');
      }
    };

    const onMapMouseMove = (e: MapMouseEvent) => {
      const lon = Math.round(e.lngLat.lng * 100000) / 100000;
      const lat = Math.round(e.lngLat.lat * 100000) / 100000;
      const ele = snappingService.sampleElevation(lon, lat);
      setCursorInfo({ lon, lat, ele });

      if (autoValleySnap && activeTool === 'draw') {
        const valleyPoint = snappingService.snapToValley(lon, lat, 45);
        syncToMap(valleyPoint);
      }
    };

    map.on('click', onMapClick);
    map.on('mousemove', onMapMouseMove);

    return () => {
      map.off('click', onMapClick);
      map.off('mousemove', onMapMouseMove);
    };
  }, [isOpen, map, activeTool, autoValleySnap, selectedVertexIndex, vertices, snappingService, syncToMap]);

  // Các thao tác nút bấm (Actions)
  const handleUndo = () => {
    if (engineRef.current.undo()) {
      setVertices(engineRef.current.getVertices());
      setProperties(engineRef.current.getProperties());
      setSelectedVertexIndex(null);
      setStatusMessage('Đã hoàn tác thao tác vừa thực hiện.');
      setStatusType('info');
    }
  };

  const handleRedo = () => {
    if (engineRef.current.redo()) {
      setVertices(engineRef.current.getVertices());
      setProperties(engineRef.current.getProperties());
      setSelectedVertexIndex(null);
      setStatusMessage('Đã phục hồi thao tác.');
      setStatusType('info');
    }
  };

  const handleDeleteSelectedVertex = () => {
    if (selectedVertexIndex === null) return;
    const idx = selectedVertexIndex;
    engineRef.current.deleteVertex(idx);
    setVertices(engineRef.current.getVertices());
    setProperties(engineRef.current.getProperties());
    setSelectedVertexIndex(null);
    setStatusMessage(`Đã xóa đỉnh #${idx + 1}.`);
    setStatusType('warn');
  };

  const handleReverseDirection = () => {
    engineRef.current.reverseDirection();
    setVertices(engineRef.current.getVertices());
    setProperties(engineRef.current.getProperties());
    setStatusMessage('Đã đảo chiều dòng chảy (nguồn ⇄ hạ lưu).');
    setStatusType('success');
  };

  const handleSplitLine = () => {
    if (selectedVertexIndex === null || selectedVertexIndex <= 0 || selectedVertexIndex >= vertices.length - 1) {
      setStatusMessage('Hãy chọn 1 đỉnh ở giữa tuyến sông để thực hiện cắt đoạn.');
      setStatusType('warn');
      return;
    }
    const splitRes = engineRef.current.splitAt(selectedVertexIndex);
    if (splitRes) {
      exportManager.saveRiver(splitRes.part1);
      exportManager.saveRiver(splitRes.part2);
      refreshSavedList();
      engineRef.current.loadFromFeature(splitRes.part1);
      setVertices(engineRef.current.getVertices());
      setProperties(engineRef.current.getProperties());
      setStatusMessage(`Đã chia tuyến sông thành 2 nhánh và lưu vào bộ nhớ.`);
      setStatusType('success');
    }
  };

  const handleClear = () => {
    if (confirm('Bạn có chắc chắn muốn xóa trắng tuyến sông đang vẽ không?')) {
      engineRef.current.clear();
      setVertices([]);
      setProperties(engineRef.current.getProperties());
      setSelectedVertexIndex(null);
      if (map) RiverEditorController.clearEditorLayers(map);
      setStatusMessage('Đã xóa trắng bản vẽ.');
      setStatusType('info');
    }
  };

  const handleSaveCurrentRiver = () => {
    if (vertices.length < 2) {
      setStatusMessage('Tuyến sông cần tối thiểu 2 đỉnh tọa độ để lưu trữ!');
      setStatusType('warn');
      return;
    }
    const feature = engineRef.current.toGeoJsonFeature(useSplineSmooth);
    exportManager.saveRiver(feature);
    refreshSavedList();
    setStatusMessage(`Đã lưu tuyến "${feature.properties.name}" (${feature.properties.length_km} km) thành công.`);
    setStatusType('success');
  };

  const handleApplyTo3DMap = async () => {
    if (!map) return;
    const count = exportManager.getSavedRivers().length;
    if (count === 0 && vertices.length >= 2) {
      handleSaveCurrentRiver();
    }
    const success = await exportManager.applyToRuntimeMap(map);
    if (success) {
      setStatusMessage(`Đã áp dụng các tuyến sông tùy chỉnh vào sa bàn 3D thành công!`);
      setStatusType('success');
    } else {
      setStatusMessage(`Đã lưu dữ liệu. Lưu ý: Lớp sông 3D sẽ tự động cập nhật khi tải dữ liệu.`);
      setStatusType('info');
    }
  };

  const handleExportGeoJson = () => {
    const geoJsonStr = exportManager.exportToGeoJsonString();
    const blob = new Blob([geoJsonStr], { type: 'application/geo+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khanhhoa_ninhthuan_custom_rivers_${Date.now()}.geojson`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setStatusMessage('Đã xuất file GeoJSON thành công!');
    setStatusType('success');
  };

  const handleImportGeoJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const res = exportManager.importFromGeoJsonString(content);
        if (res.success) {
          refreshSavedList();
          setStatusMessage(`Đã nhập thành công ${res.count} tuyến sông từ tệp GeoJSON.`);
          setStatusType('success');
        } else {
          setStatusMessage(`Lỗi nhập GeoJSON: ${res.error}`);
          setStatusType('warn');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleLoadSavedRiver = (river: CustomRiverFeature) => {
    engineRef.current.loadFromFeature(river);
    setVertices(engineRef.current.getVertices());
    setProperties(engineRef.current.getProperties());
    setSelectedVertexIndex(null);
    setStatusMessage(`Đã nạp tuyến "${river.properties.name}" lên không gian biên tập.`);
    setStatusType('info');
  };

  const handleDeleteSavedRiver = (hyrivId: number) => {
    if (confirm('Bạn có muốn xóa vĩnh viễn tuyến sông này khỏi bộ nhớ?')) {
      exportManager.deleteRiver(hyrivId);
      refreshSavedList();
      setStatusMessage(`Đã xóa tuyến sông #${hyrivId}.`);
      setStatusType('warn');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden flex flex-col justify-between p-4">
      {/* ── Top Bar: Header & Controls ── */}
      <div className="pointer-events-auto flex items-center justify-between glass-panel bg-slate-950/90 border border-sky-500/30 rounded-2xl p-3 shadow-2xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-tr from-sky-500 to-indigo-600 rounded-xl shadow-lg shadow-sky-500/20 text-white">
            <PenTool className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-black tracking-wide text-white uppercase">
                FVM River Editor Studio
              </h2>
              <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-sky-950 text-sky-400 border border-sky-700/60 font-mono">
                Số Hóa & Biên Tập Sông 3D
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Uốn nắn khúc sông • Tự động bắt dính thung lũng DEM 30m • Nội suy Catmull-Rom Spline
            </p>
          </div>
        </div>

        {/* Status Indicator */}
        <div className="hidden md:flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Đang vẽ: <strong className="text-white">{properties.name}</strong></span>
          </div>
          <div className="flex items-center gap-2 font-mono text-slate-300">
            <span>Đỉnh: <strong className="text-sky-400">{vertices.length}</strong></span>
            <span>•</span>
            <span>Dài: <strong className="text-amber-400">{properties.length_km} km</strong></span>
            <span>•</span>
            <span>Dốc: <strong className="text-cyan-400">{properties.slope_deg}°</strong></span>
          </div>
        </div>

        {/* Close Button */}
        <button
          onClick={onClose}
          className="p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-xl transition"
          title="Đóng công cụ biên tập"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* ── Main Workspace: Left Toolbar & Right Attribute Drawer ── */}
      <div className="flex-1 flex justify-between items-start gap-4 my-3 pointer-events-none overflow-hidden">
        {/* Left Floating Toolbar */}
        <div className="pointer-events-auto flex flex-col gap-1.5 glass-panel bg-slate-950/90 border border-white/10 rounded-2xl p-2 shadow-2xl backdrop-blur-xl w-14 items-center">
          {/* Mode: Draw */}
          <button
            onClick={() => {
              setActiveTool('draw');
              setSelectedVertexIndex(null);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'draw'
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title="Chế độ Vẽ Tuyến Mới (Click để thêm đỉnh)"
          >
            <PenTool className="w-5 h-5" />
          </button>

          {/* Mode: Select & Edit Vertices */}
          <button
            onClick={() => setActiveTool('select')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'select'
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title="Chế độ Chọn & Dời Đỉnh (Click đỉnh để chọn hoặc dời vị trí)"
          >
            <Move className="w-5 h-5" />
          </button>

          <div className="w-6 h-px bg-slate-800 my-1" />

          {/* Toggle: DEM Valley Snapping */}
          <button
            onClick={() => setAutoValleySnap(!autoValleySnap)}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              autoValleySnap
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 ring-1 ring-emerald-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title={`Bắt dính đáy thung lũng DEM 30m: ${autoValleySnap ? 'BẬT' : 'TẮT'}`}
          >
            <Magnet className="w-5 h-5" />
          </button>

          {/* Toggle: Catmull-Rom Spline */}
          <button
            onClick={() => setUseSplineSmooth(!useSplineSmooth)}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              useSplineSmooth
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30 ring-1 ring-indigo-400'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title={`Làm mượt Catmull-Rom Spline: ${useSplineSmooth ? 'BẬT' : 'TẮT'}`}
          >
            <SplineIcon className="w-5 h-5" />
          </button>

          {/* Reverse Direction */}
          <button
            onClick={handleReverseDirection}
            disabled={vertices.length < 2}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition"
            title="Đảo ngược chiều dòng chảy (Thượng nguồn ⇄ Hạ lưu)"
          >
            <ArrowLeftRight className="w-5 h-5" />
          </button>

          {/* Split Line */}
          <button
            onClick={handleSplitLine}
            disabled={selectedVertexIndex === null || selectedVertexIndex <= 0 || selectedVertexIndex >= vertices.length - 1}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent transition"
            title="Cắt đôi tuyến sông tại đỉnh đang chọn"
          >
            <Scissors className="w-5 h-5" />
          </button>

          {/* Delete Vertex */}
          <button
            onClick={handleDeleteSelectedVertex}
            disabled={selectedVertexIndex === null}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-rose-400 hover:text-rose-200 hover:bg-rose-950/60 disabled:opacity-30 disabled:hover:bg-transparent transition"
            title="Xóa đỉnh đang chọn (Delete)"
          >
            <Trash2 className="w-5 h-5" />
          </button>

          <div className="w-6 h-px bg-slate-800 my-1" />

          {/* Undo */}
          <button
            onClick={handleUndo}
            disabled={!engineRef.current.canUndo()}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition"
            title="Hoàn tác (Ctrl+Z)"
          >
            <Undo2 className="w-5 h-5" />
          </button>

          {/* Redo */}
          <button
            onClick={handleRedo}
            disabled={!engineRef.current.canRedo()}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 disabled:opacity-30 transition"
            title="Làm lại (Ctrl+Y)"
          >
            <Redo2 className="w-5 h-5" />
          </button>

          {/* Clear All */}
          <button
            onClick={handleClear}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-rose-400 hover:bg-slate-800 transition"
            title="Xóa trắng tuyến"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>

        {/* Right Attributes Drawer */}
        <div className="pointer-events-auto w-84 max-h-full flex flex-col glass-panel bg-slate-950/90 border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl overflow-hidden">
          <div className="p-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/60">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Layers className="w-4 h-4 text-sky-400" />
              <span>Thuộc Tính Thủy Văn</span>
            </span>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
              Cấp Strahler {properties.strahler}
            </span>
          </div>

          <div className="p-3 space-y-3 overflow-y-auto text-xs flex-1 custom-scrollbar">
            {/* Tên sông */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">Tên Tuyến Sông</label>
              <input
                type="text"
                value={properties.name}
                onChange={(e) => {
                  engineRef.current.setProperties({ name: e.target.value });
                  setProperties(engineRef.current.getProperties());
                }}
                className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium focus:outline-none focus:border-sky-500"
                placeholder="Ví dụ: Sông Quán Trường..."
              />
            </div>

            {/* Lưu vực & Tỉnh */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Lưu Vực Chính</label>
                <select
                  value={properties.basin_name}
                  onChange={(e) => {
                    engineRef.current.setProperties({ basin_name: e.target.value });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="Lưu Vực Sông Cái Nha Trang">Sông Cái Nha Trang</option>
                  <option value="Lưu Vực Sông Dinh Ninh Hòa">Sông Dinh Ninh Hòa</option>
                  <option value="Lưu Vực Sông Cái Phan Rang">Sông Cái Phan Rang</option>
                  <option value="Lưu Vực Vịnh Cam Ranh">Vịnh Cam Ranh</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Tỉnh Thành</label>
                <select
                  value={properties.province}
                  onChange={(e) => {
                    engineRef.current.setProperties({ province: e.target.value });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-sky-500"
                >
                  <option value="Khánh Hòa">Khánh Hòa</option>
                  <option value="Ninh Thuận">Ninh Thuận</option>
                </select>
              </div>
            </div>

            {/* Cấp Strahler */}
            <div>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                Cấp Phân Nhánh Strahler (1 - 5)
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {[1, 2, 3, 4, 5].map((order) => (
                  <button
                    key={order}
                    onClick={() => {
                      const widths: Record<number, number> = { 1: 5, 2: 12, 3: 25, 4: 60, 5: 140 };
                      const depths: Record<number, number> = { 1: 0.8, 2: 1.5, 3: 2.5, 4: 4.0, 5: 6.5 };
                      engineRef.current.setProperties({
                        strahler: order,
                        width_m: widths[order] || 25,
                        depth_m: depths[order] || 2.5
                      });
                      setProperties(engineRef.current.getProperties());
                    }}
                    className={`py-1.5 rounded-lg font-bold font-mono text-center transition ${
                      properties.strahler === order
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-600/40'
                        : 'bg-slate-900 text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    C{order}
                  </button>
                ))}
              </div>
            </div>

            {/* Bề rộng & Độ sâu */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Rộng Đáy W (m)</label>
                <input
                  type="number"
                  step="0.5"
                  value={properties.width_m}
                  onChange={(e) => {
                    engineRef.current.setProperties({ width_m: parseFloat(e.target.value) || 10 });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Sâu Lòng H (m)</label>
                <input
                  type="number"
                  step="0.1"
                  value={properties.depth_m}
                  onChange={(e) => {
                    engineRef.current.setProperties({ depth_m: parseFloat(e.target.value) || 1 });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Lưu lượng dòng chảy */}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Q_tb (m³/s)</label>
                <input
                  type="number"
                  step="0.5"
                  value={properties.dis_av_cms}
                  onChange={(e) => {
                    engineRef.current.setProperties({ dis_av_cms: parseFloat(e.target.value) || 0 });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-400 mb-1">Q_lũ Max (m³/s)</label>
                <input
                  type="number"
                  step="1"
                  value={properties.dis_max_cms}
                  onChange={(e) => {
                    engineRef.current.setProperties({ dis_max_cms: parseFloat(e.target.value) || 0 });
                    setProperties(engineRef.current.getProperties());
                  }}
                  className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-sky-500"
                />
              </div>
            </div>

            {/* Bảng tổng hợp trắc địa */}
            <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-1 font-mono text-[11px]">
              <div className="flex justify-between text-slate-400">
                <span>Số đỉnh kiểm soát:</span>
                <span className="text-white font-bold">{vertices.length}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Chiều dài thực địa:</span>
                <span className="text-amber-400 font-bold">{properties.length_km} km</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Độ cao nguồn ➔ hạ lưu:</span>
                <span className="text-cyan-400 font-bold">
                  {vertices[0]?.[2] ?? 0}m ➔ {vertices[vertices.length - 1]?.[2] ?? 0}m
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Độ dốc dọc lòng dẫn:</span>
                <span className="text-emerald-400 font-bold">{properties.slope_deg}°</span>
              </div>
            </div>

            {/* Nhóm nút Hành động */}
            <div className="space-y-1.5 pt-1">
              <button
                onClick={handleSaveCurrentRiver}
                className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-sky-600/30 transition"
              >
                <Save className="w-4 h-4" />
                <span>Lưu Tuyến Vào Thư Viện</span>
              </button>

              <button
                onClick={handleApplyTo3DMap}
                className="w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/30 transition"
              >
                <Play className="w-4 h-4" />
                <span>Áp Dụng Vào Bản Đồ 3D</span>
              </button>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={handleExportGeoJson}
                  className="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold flex items-center justify-center gap-1.5 transition text-[11px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xuất GeoJSON</span>
                </button>

                <label className="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold flex items-center justify-center gap-1.5 transition text-[11px] cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Nhập File</span>
                  <input
                    type="file"
                    accept=".json,.geojson"
                    onChange={handleImportGeoJson}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {/* Danh sách tuyến sông đã lưu */}
            {savedRivers.length > 0 && (
              <div className="border-t border-slate-800 pt-2 mt-2">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Đã Lưu ({savedRivers.length} tuyến)
                </div>
                <div className="max-h-32 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {savedRivers.map((r) => (
                    <div
                      key={r.properties.hyriv_id}
                      className="p-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-sky-500/50 flex items-center justify-between transition group"
                    >
                      <button
                        onClick={() => handleLoadSavedRiver(r)}
                        className="text-left font-medium text-slate-300 hover:text-white truncate flex-1 pr-1"
                        title={r.properties.name}
                      >
                        {r.properties.name}
                        <span className="text-[10px] text-slate-500 ml-1">({r.properties.length_km}km)</span>
                      </button>
                      <button
                        onClick={() => handleDeleteSavedRiver(r.properties.hyriv_id)}
                        className="text-slate-500 hover:text-rose-400 p-1 transition opacity-0 group-hover:opacity-100"
                        title="Xóa tuyến này"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Bottom Bar: Status, Snapping & Coordinates ── */}
      <div className="pointer-events-auto flex items-center justify-between glass-panel bg-slate-950/90 border border-white/10 rounded-2xl px-4 py-2 shadow-2xl backdrop-blur-xl text-xs font-mono">
        <div className="flex items-center gap-2">
          {statusType === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          {statusType === 'warn' && <AlertTriangle className="w-4 h-4 text-amber-400" />}
          {statusType === 'info' && <Info className="w-4 h-4 text-sky-400" />}
          <span className="text-slate-300 font-sans">{statusMessage}</span>
        </div>

        {cursorInfo && (
          <div className="hidden sm:flex items-center gap-4 text-slate-400">
            <span>Kinh độ: <strong className="text-slate-200">{cursorInfo.lon}°E</strong></span>
            <span>Vĩ độ: <strong className="text-slate-200">{cursorInfo.lat}°N</strong></span>
            <span>Cao độ DEM: <strong className="text-cyan-400">{cursorInfo.ele}m AMSL</strong></span>
            <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-emerald-400 font-bold">
              {autoValleySnap ? 'DEM Snapped' : 'Raw GPS'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};

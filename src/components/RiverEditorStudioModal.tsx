/**
 * src/components/RiverEditorStudioModal.tsx
 * Giao Diện Không Gian Biên Tập & Số Hóa Sông Suối & Tẩy Xóa Hồ Sông (FVM River Editor Studio)
 * Tích hợp MapLibre 3D, DEM Valley Snapping, Catmull-Rom Spline, Eraser & Hot-Reload Runtime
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
  RotateCcw,
  Eraser,
  MousePointerClick,
  Eye,
  Pencil,
  PlusCircle,
  Waves,
  Square
} from 'lucide-react';

import type {
  RiverVertex,
  RiverFeatureProperties,
  CustomRiverFeature,
  DeletedFeatureItem,
  RiverEditorTool,
  LakeVertex,
  LakeFeatureProperties,
  CustomLakeFeature
} from '../types/riverEditor.types';
import { RiverDrawingEngine } from '../models/riverEditor/riverDrawingEngine';
import { DemSnappingService } from '../models/riverEditor/demSnappingService';
import { RiverExportManager } from '../models/riverEditor/riverExportManager';
import {
  RiverEditorController,
  EDITOR_LAYERS
} from '../map/controllers/riverEditorController';
import { RIVER_LAYERS } from '../map/controllers/riverLayersController';
import { RiverStudioDialog, type StudioDialogState } from './river-editor/RiverStudioDialog';

let studioFeatureSeq = 0;
function nextStudioFeatureId(base: number): number {
  studioFeatureSeq += 1;
  return base + ((Date.now() % 40000) + studioFeatureSeq);
}

interface RiverEditorStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  map: MapLibreMap | null;
  onRegisterApply?: (fn: () => Promise<boolean>) => void;
}

export const RiverEditorStudioModal: React.FC<RiverEditorStudioModalProps> = ({
  isOpen,
  onClose,
  map,
  onRegisterApply
}) => {
  // Engine tham chiếu duy nhất trong suốt vòng đời session
  const engineRef = useRef<RiverDrawingEngine>(new RiverDrawingEngine());
  const exportManager = RiverExportManager.getInstance();
  const snappingService = DemSnappingService.getInstance();

  // State công cụ & chế độ
  const [activeTool, setActiveTool] = useState<RiverEditorTool>('draw');
  const [autoValleySnap, setAutoValleySnap] = useState<boolean>(true);
  const [useSplineSmooth, setUseSplineSmooth] = useState<boolean>(true);
  const [selectedVertexIndex, setSelectedVertexIndex] = useState<number | null>(null);

  // Quản lý tuyến sông đang chỉnh sửa lại từ thư viện
  const [editingSavedRiverId, setEditingSavedRiverId] = useState<number | null>(null);
  // Quản lý hồ đang chỉnh sửa / đổi tên lại từ thư viện hoặc lớp nền
  const [editingSavedLakeId, setEditingSavedLakeId] = useState<number | null>(null);

  // Tab giao diện ngăn kéo bên phải & trạng thái mở ngăn kéo trên mobile
  const [activeDrawerTab, setActiveDrawerTab] = useState<'attributes' | 'saved' | 'deleted'>('attributes');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState<boolean>(false);

  // Thuộc tính & Thống kê
  const [properties, setProperties] = useState<RiverFeatureProperties>(
    engineRef.current.getProperties()
  );
  const [vertices, setVertices] = useState<RiverVertex[]>([]);
  const [lakeVertices, setLakeVertices] = useState<LakeVertex[]>([]);
  const [lakeProperties, setLakeProperties] = useState<LakeFeatureProperties>({
    lake_id: nextStudioFeatureId(800000),
    name: 'Hồ Mới (Chưa đặt tên)',
    lake_type: 'reservoir',
    basin_name: 'Lưu Vực Sông Cái Nha Trang',
    province: 'Khánh Hòa',
    area_km2: 0,
    perimeter_km: 0,
    avg_depth_m: 5.0,
    capacity_million_m3: 0,
    is_custom_edited: true,
    edited_timestamp: new Date().toISOString(),
  });
  const [savedRivers, setSavedRivers] = useState<CustomRiverFeature[]>([]);
  const [savedLakes, setSavedLakes] = useState<CustomLakeFeature[]>([]);
  const [deletedFeatures, setDeletedFeatures] = useState<DeletedFeatureItem[]>([]);
  const [statusMessage, setStatusMessage] = useState<string>('Sẵn sàng. Click trên bản đồ để thêm đỉnh mới.');
  const [statusType, setStatusType] = useState<'info' | 'success' | 'warn'>('info');

  // Con trỏ chuột trực tiếp (dùng DOM Ref để 0 React re-render component 2.263 dòng khi lia chuột)
  const cursorBoxRef = useRef<HTMLDivElement | null>(null);
  const cursorLonRef = useRef<HTMLElement | null>(null);
  const cursorLatRef = useRef<HTMLElement | null>(null);
  const cursorEleRef = useRef<HTMLElement | null>(null);
  const eraserBrushDomRef = useRef<HTMLDivElement | null>(null);
  const lastHoverStatusRef = useRef<string>('');

  // Hộp thoại xác nhận / nhập tên nội bộ (thay thế hoàn toàn window.confirm & window.prompt)
  const [studioDialog, setStudioDialog] = useState<StudioDialogState | null>(null);

  // Làm mới danh sách lưu trữ và danh sách đã tẩy xóa
  const refreshCatalogs = useCallback(() => {
    setSavedRivers(exportManager.getSavedRivers());
    setSavedLakes(exportManager.getSavedLakes());
    setDeletedFeatures(exportManager.getDeletedFeatures());
  }, [exportManager]);

  // Lưu tạm ID sông/hồ nền đang mở sửa để chỉ xóa bản gốc khi người dùng bấm Lưu/Áp dụng
  const pendingReplaceBaseRiverRef = useRef<{ id: string | number; name: string } | null>(null);
  const pendingReplaceBaseLakeRef = useRef<{ id: string | number; name: string } | null>(null);

  // Đồng bộ hình học tuyến đang vẽ lên MapLibre Layers
  const syncToMap = useCallback(
    (snappedCoord: RiverVertex | null = null) => {
      if (!map) return;
      // Tuyến đã có mật độ điểm dày (> 350 đỉnh) không cần nội suy nhân 6 lần để tránh đơ/lỗi WebGL
      const currentVerts =
        useSplineSmooth && vertices.length >= 3 && vertices.length <= 350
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

  const handleUpdateSavedLakeRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const handleSaveCurrentRiverRef = useRef<() => Promise<void>>(() => Promise.resolve());
  const handleApplyTo3DMapRef = useRef<() => Promise<boolean>>(() => Promise.resolve(false));
  const handleEditSavedLakeRef = useRef<(lake: CustomLakeFeature) => void>(() => {});
  const handleEditSavedRiverRef = useRef<(river: CustomRiverFeature) => void>(() => {});
  const studioKeyCtxRef = useRef({
    activeTool,
    editingSavedLakeId,
    editingSavedRiverId,
    selectedVertexIndex,
    onDeleteVertex: () => {},
    onFinishLake: () => {},
  });
  studioKeyCtxRef.current.activeTool = activeTool;
  studioKeyCtxRef.current.editingSavedLakeId = editingSavedLakeId;
  studioKeyCtxRef.current.editingSavedRiverId = editingSavedRiverId;
  studioKeyCtxRef.current.selectedVertexIndex = selectedVertexIndex;

  // Đăng ký hàm Áp Dụng cho trang Studio cha (RiverEditorStudioPage)
  useEffect(() => {
    if (onRegisterApply) {
      onRegisterApply(() => handleApplyTo3DMapRef.current());
    }
  }, [onRegisterApply]);

  // Khởi tạo Editor Layers trên Map khi Modal mở
  useEffect(() => {
    if (!isOpen || !map) return;

    RiverEditorController.setupEditorLayers(map);
    refreshCatalogs();

    // Tự động nạp catalog tầng dự án & nạp chồng các sông/hồ đã lưu (bỏ qua nếu đã áp phiên bản mới nhất)
    let cancelled = false;
    (async () => {
      await exportManager.ensureProjectCatalogLoaded();
      if (cancelled) return;
      refreshCatalogs();
      await exportManager.applyToRuntimeMap(map, { force: false });
    })();

    const handleStudioRequestApply = async () => {
      await handleApplyTo3DMapRef.current();
    };
    window.addEventListener('fvm:studio-request-apply', handleStudioRequestApply);

    const handleKeyDown = (e: KeyboardEvent) => {
      const ctx = studioKeyCtxRef.current;
      const targetTag = (e.target as HTMLElement)?.tagName;
      const isInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(targetTag);
      if (isInput) {
        if (e.key === 'Enter') {
          if (ctx.editingSavedLakeId) {
            e.preventDefault();
            handleUpdateSavedLakeRef.current();
          } else if (ctx.editingSavedRiverId) {
            e.preventDefault();
            handleSaveCurrentRiverRef.current();
          }
        }
        return;
      }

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
        if (ctx.selectedVertexIndex !== null) {
          ctx.onDeleteVertex();
        }
      } else if (e.key === 'Escape') {
        setSelectedVertexIndex(null);
        RiverEditorController.updateEraserHighlight(map, null);
      } else if (e.key === 'Enter') {
        if (ctx.activeTool === 'draw_lake') {
          ctx.onFinishLake();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      cancelled = true;
      window.removeEventListener('fvm:studio-request-apply', handleStudioRequestApply);
      window.removeEventListener('keydown', handleKeyDown);
      RiverEditorController.clearEditorLayers(map);
    };
  }, [isOpen, map, exportManager, refreshCatalogs]);

  // Cập nhật Map khi vertices hoặc selectedIndex thay đổi
  useEffect(() => {
    if (isOpen && map) {
      syncToMap();
    }
  }, [isOpen, map, vertices, selectedVertexIndex, useSplineSmooth, syncToMap]);

  // ───────────────────────────────────────────────────────────────────────────
  // LẮNG NGHE SỰ KIỆN CLICK VÀ MOUSEMOVE TRÊN BẢN ĐỒ
  // ───────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!isOpen || !map) return;

    const onMapClick = async (e: MapMouseEvent) => {
      try {
      const lon = Math.round(e.lngLat.lng * 100000) / 100000;
      const lat = Math.round(e.lngLat.lat * 100000) / 100000;

      // ── CHẾ ĐỘ 1: TẨY XÓA SÔNG HOẶC HỒ CÓ SẴN (Eraser Mode) ──
      if (activeTool === 'eraser') {
        const candidateLayers = [
          RIVER_LAYERS.RIVER_LINE,
          RIVER_LAYERS.RIVER_GLOW,
          RIVER_LAYERS.WATER_POLY_FILL,
          EDITOR_LAYERS.VERTICES_CIRCLES
        ].filter((id) => map.getLayer(id));

        const hits = map.queryRenderedFeatures(e.point, { layers: candidateLayers });

        if (hits && hits.length > 0) {
          const hit = hits[0];

          // Nếu click trúng đỉnh của tuyến đang vẽ -> Xóa đỉnh đó
          if (hit.layer.id === EDITOR_LAYERS.VERTICES_CIRCLES) {
            const idx = hit.properties?.index;
            if (typeof idx === 'number') {
              engineRef.current.deleteVertex(idx);
              setVertices(engineRef.current.getVertices());
              setProperties(engineRef.current.getProperties());
              setSelectedVertexIndex(null);
              setStatusMessage(`Đã tẩy xóa đỉnh #${idx + 1}.`);
              setStatusType('warn');
              return;
            }
          }

          // Nếu click trúng sông hoặc hồ có sẵn trên bản đồ -> Tẩy xóa đối tượng
          const p = hit.properties || {};
          const isRiver =
            hit.geometry?.type === 'LineString' ||
            hit.geometry?.type === 'MultiLineString' ||
            hit.layer.id.includes('river');
          const id = isRiver
            ? (p.hyriv_id ?? p.id ?? p.name ?? `river_${Date.now()}`)
            : (p.id ?? (p.lake_id ? `custom_lake_${p.lake_id}` : undefined) ?? p.name ?? `lake_${Date.now()}`);
          const name = p.name || p.river_system || (isRiver ? `Nhánh Sông #${id}` : `Hồ Chứa #${id}`);
          const type: 'river' | 'lake' = isRiver ? 'river' : 'lake';

          exportManager.eraseFeature(id, name, type);
          await exportManager.applyToRuntimeMap(map, { force: true });
          refreshCatalogs();
          RiverEditorController.updateEraserHighlight(map, null);

          setStatusMessage(`Đã tẩy xóa thành công: "${name}" (${isRiver ? 'Sông' : 'Hồ chứa'}). Đối tượng đã được loại bỏ khỏi sa bàn 3D!`);
          setStatusType('success');
          return;
        } else {
          setStatusMessage('Không có đối tượng sông hoặc hồ nào tại vị trí con trỏ để tẩy xóa.');
          setStatusType('info');
          return;
        }
      }

      // ── CHẾ ĐỘ 2: CHỌN SÔNG/HỒ CÓ SẴN ĐỂ SỬA LẠI (Pick Existing Feature) ──
      if (activeTool === 'pick_existing') {
        const candidateLayers = [
          RIVER_LAYERS.RIVER_LINE,
          RIVER_LAYERS.RIVER_GLOW,
          RIVER_LAYERS.WATER_POLY_FILL
        ].filter((id) => map.getLayer(id));

        const hits = map.queryRenderedFeatures(e.point, { layers: candidateLayers });
        if (hits && hits.length > 0) {
          const hit = hits[0];
          const p = hit.properties || {};

          // 2A. Nếu click trúng Hồ Chứa / Mặt Nước (Polygon / MultiPolygon)
          if (
            hit.layer.id === RIVER_LAYERS.WATER_POLY_FILL ||
            hit.geometry?.type === 'Polygon' ||
            hit.geometry?.type === 'MultiPolygon'
          ) {
            const parsedCustomLakeId =
              p.lake_id !== undefined && p.lake_id !== null
                ? Number(p.lake_id)
                : typeof p.id === 'string' && p.id.startsWith('custom_lake_')
                ? Number(p.id.replace('custom_lake_', ''))
                : NaN;

            if (!Number.isNaN(parsedCustomLakeId)) {
              const existingSaved = exportManager.getLakeById(parsedCustomLakeId);
              if (existingSaved) {
                pendingReplaceBaseLakeRef.current = null;
                handleEditSavedLakeRef.current(existingSaved);
                RiverEditorController.updateEraserHighlight(map, null);
                return;
              }
            }

            // Tra cứu hình học đầy đủ từ dữ liệu gốc để tránh cắt lát tile
            const fullBaseLake = await exportManager.getBaseLakeFeature(p.id, p.name);
            const rawGeom = (fullBaseLake?.geometry || hit.geometry) as any;
            let polygonCoords: any = null;
            if (rawGeom?.type === 'Polygon' && Array.isArray(rawGeom.coordinates)) {
              polygonCoords = rawGeom.coordinates;
            } else if (rawGeom?.type === 'MultiPolygon' && Array.isArray(rawGeom.coordinates?.[0])) {
              polygonCoords = rawGeom.coordinates[0];
            }
            if (!polygonCoords) {
              setStatusMessage('Không thể đọc hình học mặt nước này để chỉnh sửa.');
              setStatusType('warn');
              return;
            }

            const lakeId = nextStudioFeatureId(800000);
            const lakeToEdit: CustomLakeFeature = {
              type: 'Feature',
              properties: {
                lake_id: lakeId,
                name: p.name || `Hồ #${lakeId}`,
                lake_type: (p.water_body_type && String(p.water_body_type).toLowerCase().includes('đầm')) ? 'natural' : 'reservoir',
                basin_name: p.basin_name || 'Lưu Vực Tỉnh',
                province: p.province || 'Khánh Hòa',
                area_km2: p.area_km2 ? Number(p.area_km2) : 1.2,
                perimeter_km: 0,
                avg_depth_m: p.depth_m ? Number(p.depth_m) : 5.0,
                capacity_million_m3: p.capacity_mil_m3 ? Number(p.capacity_mil_m3) : 10,
                is_custom_edited: true,
                edited_timestamp: new Date().toISOString()
              },
              geometry: {
                type: 'Polygon',
                coordinates: polygonCoords
              }
            };

            exportManager.saveLake(lakeToEdit);
            if (p.id) {
              pendingReplaceBaseLakeRef.current = { id: p.id, name: lakeToEdit.properties.name };
              exportManager.eraseFeature(p.id, lakeToEdit.properties.name, 'lake');
              await exportManager.applyToRuntimeMap(map, { force: true });
              refreshCatalogs();
            }
            handleEditSavedLakeRef.current(lakeToEdit);
            RiverEditorController.updateEraserHighlight(map, null);
            return;
          }

          // 2B. Nếu click trúng Tuyến Sông (LineString hoặc MultiLineString bị cắt lát tile)
          const parsedHyrivId =
            p.hyriv_id !== undefined && p.hyriv_id !== null && !Number.isNaN(Number(p.hyriv_id))
              ? Number(p.hyriv_id)
              : NaN;

          if (!Number.isNaN(parsedHyrivId)) {
            const existingSavedRiver = exportManager.getRiverById(parsedHyrivId);
            if (existingSavedRiver) {
              pendingReplaceBaseRiverRef.current = null;
              handleEditSavedRiverRef.current(existingSavedRiver);
              RiverEditorController.updateEraserHighlight(map, null);
              return;
            }
          }

          // Ưu tiên lấy hình học đầy đủ từ dữ liệu nền (không bị cắt bởi tile MapLibre)
          const fullBaseRiver = await exportManager.getBaseRiverFeature(p.hyriv_id, p.id, p.name);
          const rawGeom = (fullBaseRiver?.geometry || hit.geometry) as any;
          let coords: any[] | null = null;
          if (rawGeom?.type === 'LineString' && Array.isArray(rawGeom.coordinates)) {
            coords = rawGeom.coordinates;
          } else if (rawGeom?.type === 'MultiLineString' && Array.isArray(rawGeom.coordinates)) {
            // Lấy nhánh dài nhất nếu MapLibre tách MultiLineString qua ranh tile
            coords = rawGeom.coordinates.reduce(
              (best: any[], cur: any[]) => (Array.isArray(cur) && cur.length > best.length ? cur : best),
              []
            );
          }

          if (coords && Array.isArray(coords) && coords.length >= 2) {
            const hyrivId = !Number.isNaN(parsedHyrivId)
              ? parsedHyrivId
              : nextStudioFeatureId(930000);
            const riverToEdit: CustomRiverFeature = {
              type: 'Feature',
              properties: {
                hyriv_id: hyrivId,
                name: p.name ? `${p.name} (Tùy biến)` : `Sông #${hyrivId} (Tùy biến)`,
                river_system: p.river_system || 'Sông Cái Nha Trang',
                basin_name: p.basin_name || 'Lưu Vực Tỉnh',
                province: p.province || 'Khánh Hòa',
                strahler: p.strahler ? Number(p.strahler) : 3,
                length_km: p.length_km ? Number(p.length_km) : 0,
                width_m: p.width_m ? Number(p.width_m) : 25,
                depth_m: p.depth_m ? Number(p.depth_m) : 2.5,
                dis_av_cms: p.dis_av_cms ? Number(p.dis_av_cms) : 15,
                dis_max_cms: p.dis_max_cms ? Number(p.dis_max_cms) : 100,
                slope_deg: p.slope_deg ? Number(p.slope_deg) : 0.5,
                is_custom_edited: true,
                edited_timestamp: new Date().toISOString()
              },
              geometry: {
                type: 'LineString',
                coordinates: coords.map((c: any) => [
                  Number(c[0]),
                  Number(c[1]),
                  c[2] !== undefined ? Number(c[2]) : snappingService.sampleElevation(Number(c[0]), Number(c[1]))
                ])
              }
            };

            // Ghi nhận tuyến sông gốc để chỉ thay thế khi người dùng bấm Lưu / Áp dụng (tránh mất sông khi hủy)
            if (p.hyriv_id || p.id) {
              pendingReplaceBaseRiverRef.current = {
                id: p.hyriv_id ?? p.id,
                name: p.name || riverToEdit.properties.name,
              };
            } else {
              pendingReplaceBaseRiverRef.current = null;
            }

            // Nạp vào engine
            engineRef.current.loadFromFeature(riverToEdit);
            setVertices(engineRef.current.getVertices());
            setProperties(engineRef.current.getProperties());
            setEditingSavedRiverId(hyrivId);
            setEditingSavedLakeId(null);

            // Chuyển sang chế độ chọn đỉnh để người dùng uốn nắn ngay
            setActiveTool('select');
            setActiveDrawerTab('attributes');
            RiverEditorController.updateEraserHighlight(map, null);

            setStatusMessage(`Đã nạp tuyến "${riverToEdit.properties.name}" vào Studio! Kéo đỉnh để nắn dòng rồi bấm Cập Nhật hoặc Áp Dụng.`);
            setStatusType('success');
            return;
          }
        }
      }

      // ── CHẾ ĐỘ 3: CHỌN & SỬA ĐỈNH (Select & Move Vertices) ──
      if (activeTool === 'select') {
        const hits = map.queryRenderedFeatures(e.point, {
          layers: [EDITOR_LAYERS.VERTICES_CIRCLES, EDITOR_LAYERS.MIDPOINTS_CIRCLES].filter((id) => map.getLayer(id))
        });

        if (hits && hits.length > 0) {
          const hit = hits[0];
          if (hit.layer.id === EDITOR_LAYERS.VERTICES_CIRCLES) {
            const idx = hit.properties?.index;
            if (typeof idx === 'number') {
              setSelectedVertexIndex(idx);
              setStatusMessage(`Đã chọn đỉnh #${idx + 1} (Cao độ: ${vertices[idx]?.[2] ?? 0}m). Bấm Delete để xóa hoặc click vị trí mới để dời.`);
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

      // ── CHẾ ĐỘ 4: VẼ TUYẾN MỚI (Draw Mode) ──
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

      // ── CHẾ ĐỘ 5: VẼ HỒ (Polygon) ──
      if (activeTool === 'draw_lake') {
        const ele = snappingService.sampleElevation(lon, lat);
        const newVertex: LakeVertex = [lon, lat, ele];
        setLakeVertices(prev => {
          const updated = [...prev, newVertex];
          RiverEditorController.updateLakePreview(map, updated);
          // Cập nhật vertices vòng tròn cho display
          RiverEditorController.updateEditorGeometries(map, updated, updated.length - 1);
          return updated;
        });
        setStatusMessage(`Đã thêm điểm hồ #${lakeVertices.length + 1}. Double-click hoặc nhấn Enter để đóng vòng hồ.`);
        setStatusType('info');
        return;
      }
      } catch (err) {
        console.warn('[RiverEditorStudioModal] Lỗi xử lý click trên bản đồ Studio:', err);
        setStatusMessage('Không thể chọn đối tượng tại vị trí này, vui lòng thử lại.');
        setStatusType('warn');
      }
    };

    let moveRafId: number | null = null;
    let pendingMoveEvent: MapMouseEvent | null = null;
    let lastHeavyQueryMs = 0;
    let lastQueryX = -9999;
    let lastQueryY = -9999;

    const processMapMouseMove = () => {
      moveRafId = null;
      const e = pendingMoveEvent;
      if (!e || !map) return;
      if (map.isMoving() || map.isZooming()) {
        if (eraserBrushDomRef.current) eraserBrushDomRef.current.style.opacity = '0';
        return;
      }

      try {
        const lon = Math.round(e.lngLat.lng * 100000) / 100000;
        const lat = Math.round(e.lngLat.lat * 100000) / 100000;

        // Cập nhật đầu cọ tẩy xóa HTML GPU-composited (60 FPS, 0 WebGL setData!)
        if (activeTool === 'eraser' && eraserBrushDomRef.current && e.originalEvent) {
          const el = eraserBrushDomRef.current;
          el.style.opacity = '1';
          el.style.transform = `translate3d(${Math.round(e.originalEvent.clientX)}px, ${Math.round(e.originalEvent.clientY)}px, 0) translate(-50%, -50%)`;
        } else if (eraserBrushDomRef.current) {
          eraserBrushDomRef.current.style.opacity = '0';
        }

        const now = performance.now();
        const px = e.point?.x ?? 0;
        const py = e.point?.y ?? 0;
        if (now - lastHeavyQueryMs < 55 && Math.abs(px - lastQueryX) < 3 && Math.abs(py - lastQueryY) < 3) {
          return;
        }
        lastHeavyQueryMs = now;
        lastQueryX = px;
        lastQueryY = py;

        // Cập nhật tọa độ & cao độ bằng DOM Ref (0 React re-render)
        const ele = snappingService.sampleElevation(lon, lat);
        if (cursorBoxRef.current) cursorBoxRef.current.style.display = '';
        if (cursorLonRef.current) cursorLonRef.current.textContent = `${lon}°E`;
        if (cursorLatRef.current) cursorLatRef.current.textContent = `${lat}°N`;
        if (cursorEleRef.current) cursorEleRef.current.textContent = `${ele}m AMSL`;

        // 1. Phản hồi hover trong chế độ Tẩy Xóa (Eraser)
        if (activeTool === 'eraser') {
          const candidateLayers = [
            RIVER_LAYERS.RIVER_LINE,
            RIVER_LAYERS.RIVER_GLOW,
            RIVER_LAYERS.WATER_POLY_FILL
          ].filter((id) => map.getLayer(id));

          const hits = candidateLayers.length > 0
            ? map.queryRenderedFeatures(e.point, { layers: candidateLayers })
            : [];
          if (hits && hits.length > 0) {
            const hit = hits[0];
            RiverEditorController.updateEraserHighlight(map, hit, 'eraser');
            const p = hit.properties || {};
            const isRiver =
              hit.geometry?.type === 'LineString' ||
              hit.geometry?.type === 'MultiLineString' ||
              hit.layer.id.includes('river');
            const nextMsg = `🚨 Tẩy Xóa: Click để xóa ${isRiver ? 'sông' : 'hồ'} "${p.name || p.river_system || 'không tên'}"`;
            if (lastHoverStatusRef.current !== nextMsg) {
              lastHoverStatusRef.current = nextMsg;
              setStatusMessage(nextMsg);
              setStatusType('warn');
            }
          } else {
            RiverEditorController.updateEraserHighlight(map, null);
          }
          return;
        }

        // 2. Phản hồi hover trong chế độ Chọn Sông/Hồ Có Sẵn (Pick Existing)
        if (activeTool === 'pick_existing') {
          const candidateLayers = [
            RIVER_LAYERS.RIVER_LINE,
            RIVER_LAYERS.RIVER_GLOW,
            RIVER_LAYERS.WATER_POLY_FILL
          ].filter((id) => map.getLayer(id));

          const hits = candidateLayers.length > 0
            ? map.queryRenderedFeatures(e.point, { layers: candidateLayers })
            : [];
          if (hits && hits.length > 0) {
            const hit = hits[0];
            RiverEditorController.updateEraserHighlight(map, hit, 'pick');
            const p = hit.properties || {};
            const isLake =
              hit.layer.id === RIVER_LAYERS.WATER_POLY_FILL ||
              hit.geometry?.type === 'Polygon' ||
              hit.geometry?.type === 'MultiPolygon';
            const nextMsg = `🔍 Chọn ${isLake ? 'Hồ' : 'Sông'}: Click để nắn sửa / đổi tên "${p.name || (isLake ? 'Hồ' : 'Sông')}"`;
            if (lastHoverStatusRef.current !== nextMsg) {
              lastHoverStatusRef.current = nextMsg;
              setStatusMessage(nextMsg);
              setStatusType('info');
            }
          } else {
            RiverEditorController.updateEraserHighlight(map, null);
          }
          return;
        }

        // 3. Trong chế độ vẽ hoặc sửa thông thường, dọn dẹp highlight eraser
        RiverEditorController.updateEraserHighlight(map, null);

        if (activeTool === 'draw_lake' && lakeVertices.length >= 1) {
          RiverEditorController.updateLakePreview(map, lakeVertices, [lon, lat]);
        }

        if (autoValleySnap && activeTool === 'draw') {
          const valleyPoint = snappingService.snapToValley(lon, lat, 45);
          RiverEditorController.updateSnapIndicator(map, valleyPoint);
        } else {
          RiverEditorController.updateSnapIndicator(map, null);
        }
      } catch {
        // Tránh làm gián đoạn render khi di chuột
      }
    };

    const onMapMouseMove = (e: MapMouseEvent) => {
      if (map.isMoving() || map.isZooming()) return;
      pendingMoveEvent = e;
      if (moveRafId === null) {
        moveRafId = requestAnimationFrame(processMapMouseMove);
      }
    };

    const onMapMouseOut = () => {
      if (eraserBrushDomRef.current) eraserBrushDomRef.current.style.opacity = '0';
    };

    const onMapDblClick = (e: MapMouseEvent) => {
      if (activeTool === 'draw_lake') {
        e.preventDefault();
        studioKeyCtxRef.current.onFinishLake();
      }
    };

    if (activeTool === 'draw_lake') {
      map.doubleClickZoom.disable();
    } else {
      map.doubleClickZoom.enable();
    }

    const eraserEl = eraserBrushDomRef.current;
    map.on('click', onMapClick);
    map.on('dblclick', onMapDblClick);
    map.on('mousemove', onMapMouseMove);
    map.on('mouseout', onMapMouseOut);

    return () => {
      if (moveRafId !== null) cancelAnimationFrame(moveRafId);
      if (eraserEl) eraserEl.style.opacity = '0';
      map.off('click', onMapClick);
      map.off('dblclick', onMapDblClick);
      map.off('mousemove', onMapMouseMove);
      map.off('mouseout', onMapMouseOut);
      map.doubleClickZoom.enable();
    };
  }, [isOpen, map, activeTool, autoValleySnap, selectedVertexIndex, vertices, lakeVertices, snappingService, exportManager, refreshCatalogs, syncToMap]);

  // ───────────────────────────────────────────────────────────────────────────
  // CÁC THAO TÁC NÚT BẤM (ACTIONS)
  // ───────────────────────────────────────────────────────────────────────────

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
      refreshCatalogs();
      engineRef.current.loadFromFeature(splitRes.part1);
      setVertices(engineRef.current.getVertices());
      setProperties(engineRef.current.getProperties());
      setStatusMessage(`Đã chia tuyến sông thành 2 nhánh và lưu vào bộ nhớ.`);
      setStatusType('success');
    }
  };

  const handleClear = () => {
    setStudioDialog({
      mode: 'confirm',
      title: 'Xóa trắng bản vẽ hiện tại?',
      message: 'Bạn có chắc chắn muốn xóa trắng tuyến sông đang vẽ không?',
      confirmLabel: 'Xóa trắng',
      danger: true,
      onConfirm: () => {
        pendingReplaceBaseRiverRef.current = null;
        engineRef.current.clear();
        setVertices([]);
        setProperties(engineRef.current.getProperties());
        setSelectedVertexIndex(null);
        setEditingSavedRiverId(null);
        if (map) RiverEditorController.clearEditorLayers(map);
        setStatusMessage('Đã xóa trắng bản vẽ.');
        setStatusType('info');
      },
    });
  };

  const commitFinishLake = async (ring: LakeVertex[], newLakeId: number, finalName: string) => {
    const updatedLakeProps: LakeFeatureProperties = {
      ...lakeProperties,
      name: finalName,
      lake_id: newLakeId,
      edited_timestamp: new Date().toISOString(),
    };

    const lakeFeature: CustomLakeFeature = {
      type: 'Feature',
      properties: updatedLakeProps,
      geometry: {
        type: 'Polygon',
        coordinates: [ring]
      }
    };

    exportManager.saveLake(lakeFeature);
    refreshCatalogs();

    setEditingSavedLakeId(newLakeId);
    setEditingSavedRiverId(null);
    setLakeProperties(updatedLakeProps);
    setActiveDrawerTab('attributes');

    if (map) {
      await exportManager.applyToRuntimeMap(map, { force: true });
      RiverEditorController.updateLakePreview(map, []);
      RiverEditorController.clearEditorLayers(map);
    }

    setLakeVertices([]);
    setStatusMessage(`Đã lưu thành công hồ "${finalName}" (${ring.length - 1} đỉnh) lên bản đồ! Bạn có thể tiếp tục đổi tên hoặc chỉnh sửa thuộc tính.`);
    setStatusType('success');
  };

  const handleFinishLake = async () => {
    // Nếu không có đỉnh đang vẽ nhưng đang chọn một hồ đã lưu, cho phép bấm nút này để cập nhật hồ
    if (lakeVertices.length < 3) {
      if (editingSavedLakeId) {
        await handleUpdateSavedLake();
        return;
      }
      setStatusMessage('Hồ cần tối thiểu 3 điểm để đóng vòng polygon!');
      setStatusType('warn');
      return;
    }
    // Tạo ring đóng vòng
    const ring: LakeVertex[] = [...lakeVertices, lakeVertices[0]];
    const newLakeId = nextStudioFeatureId(800000);

    const existingName = (lakeProperties.name || '').trim();
    if (!existingName || existingName === 'Hồ Mới (Chưa đặt tên)') {
      setStudioDialog({
        mode: 'prompt',
        title: 'Đặt tên cho hồ chứa / mặt nước mới',
        message: 'Nhập tên hiển thị cho vùng hồ mới tạo trước khi lưu lên bản đồ 3D:',
        confirmLabel: 'Lưu hồ mới',
        inputValue: 'Hồ Thủy Lợi Mới',
        placeholder: 'Ví dụ: Hồ Suối Trầu',
        onConfirm: async (val) => {
          const finalName = (val || '').trim() || `Hồ Chứa #${newLakeId}`;
          await commitFinishLake(ring, newLakeId, finalName);
        },
      });
      return;
    }

    await commitFinishLake(ring, newLakeId, existingName);
  };

  const handleUpdateSavedLake = async () => {
    if (!editingSavedLakeId) return;
    const existing = exportManager.getLakeById(editingSavedLakeId);
    if (!existing) {
      setStatusMessage('Không tìm thấy hồ trong bộ nhớ!');
      setStatusType('warn');
      return;
    }
    const updatedName = (lakeProperties.name || '').trim() || `Hồ #${editingSavedLakeId}`;
    const updatedLake: CustomLakeFeature = {
      ...existing,
      properties: {
        ...existing.properties,
        ...lakeProperties,
        name: updatedName,
        lake_id: editingSavedLakeId,
        edited_timestamp: new Date().toISOString(),
      }
    };
    exportManager.saveLake(updatedLake);
    setLakeProperties(updatedLake.properties);
    refreshCatalogs();
    if (map) {
      await exportManager.applyToRuntimeMap(map, { force: true });
    }
    setStatusMessage(`Đã cập nhật thành công tên & thuộc tính hồ "${updatedName}"!`);
    setStatusType('success');
  };
  handleUpdateSavedLakeRef.current = handleUpdateSavedLake;

  const handleEditSavedLake = (lake: CustomLakeFeature) => {
    setEditingSavedLakeId(lake.properties.lake_id);
    setEditingSavedRiverId(null);
    setLakeProperties({ ...lake.properties });
    setActiveDrawerTab('attributes');
    handleZoomToLake(lake);
    setStatusMessage(`Đang chỉnh sửa thuộc tính hồ "${lake.properties.name}". Nhập tên mới và bấm Cập Nhật Hồ.`);
    setStatusType('info');
  };
  handleEditSavedLakeRef.current = handleEditSavedLake;

  const handleCancelEditingLake = () => {
    pendingReplaceBaseLakeRef.current = null;
    setEditingSavedLakeId(null);
    setLakeProperties({
      lake_id: nextStudioFeatureId(800000),
      name: 'Hồ Mới (Chưa đặt tên)',
      lake_type: 'reservoir',
      basin_name: 'Lưu Vực Sông Cái Nha Trang',
      province: 'Khánh Hòa',
      area_km2: 0,
      perimeter_km: 0,
      avg_depth_m: 5.0,
      capacity_million_m3: 0,
      is_custom_edited: true,
      edited_timestamp: new Date().toISOString(),
    });
    setStatusMessage('Đã đóng chế độ chỉnh sửa hồ.');
    setStatusType('info');
  };

  const handleDeleteSavedLake = (lakeId: number) => {
    setStudioDialog({
      mode: 'confirm',
      title: 'Xóa hồ khỏi thư viện?',
      message: 'Bạn có chắc chắn muốn xóa hồ này khỏi thư viện tùy chỉnh?',
      confirmLabel: 'Xóa hồ',
      danger: true,
      onConfirm: async () => {
        exportManager.deleteLake(lakeId);
        if (editingSavedLakeId === lakeId) {
          setEditingSavedLakeId(null);
        }
        refreshCatalogs();
        if (map) {
          await exportManager.applyToRuntimeMap(map, { force: true });
        }
        setStatusMessage('Đã xóa hồ thành công.');
        setStatusType('warn');
      },
    });
  };

  const handleClearLake = () => {
    setLakeVertices([]);
    if (map) {
      RiverEditorController.updateLakePreview(map, []);
      RiverEditorController.clearEditorLayers(map);
    }
    setStatusMessage('Đã xóa polygon hồ đang vẽ.');
    setStatusType('info');
  };

  // Lưu hoặc Cập nhật tuyến sông
  const handleSaveCurrentRiver = async () => {
    if (vertices.length < 2) {
      setStatusMessage('Tuyến sông cần tối thiểu 2 đỉnh tọa độ để lưu trữ!');
      setStatusType('warn');
      return;
    }
    const shouldSmooth = useSplineSmooth && vertices.length >= 3 && vertices.length <= 350;
    const feature = engineRef.current.toGeoJsonFeature(shouldSmooth);
    if (pendingReplaceBaseRiverRef.current) {
      const pending = pendingReplaceBaseRiverRef.current;
      exportManager.eraseFeature(pending.id, pending.name, 'river');
      pendingReplaceBaseRiverRef.current = null;
    }
    exportManager.saveRiver(feature);
    refreshCatalogs();

    // Nạp chồng tức thời vào bản đồ
    if (map) {
      await exportManager.applyToRuntimeMap(map, { force: true });
    }

    setStatusMessage(`Đã lưu ${editingSavedRiverId ? 'cập nhật' : ''} tuyến "${feature.properties.name}" (${feature.properties.length_km} km) thành công.`);
    setStatusType('success');
  };
  handleSaveCurrentRiverRef.current = handleSaveCurrentRiver;
  studioKeyCtxRef.current.onDeleteVertex = handleDeleteSelectedVertex;
  studioKeyCtxRef.current.onFinishLake = () => {
    void handleFinishLake();
  };

  // Lưu thành bản sao mới (khi đang sửa tuyến cũ)
  const handleSaveAsNewCopy = async () => {
    if (vertices.length < 2) return;
    const newId = nextStudioFeatureId(940000);
    const shouldSmooth = useSplineSmooth && vertices.length >= 3 && vertices.length <= 350;
    const newFeature = engineRef.current.toGeoJsonFeature(shouldSmooth);
    newFeature.properties.hyriv_id = newId;
    newFeature.properties.name = `${newFeature.properties.name} (Bản sao)`;
    exportManager.saveRiver(newFeature);
    refreshCatalogs();
    setEditingSavedRiverId(newId);
    setProperties({ ...newFeature.properties });

    if (map) {
      await exportManager.applyToRuntimeMap(map, { force: true });
    }

    setStatusMessage(`Đã lưu thành tuyến mới: "${newFeature.properties.name}" (#${newId}).`);
    setStatusType('success');
  };

  // Áp dụng tất cả vào sa bàn 3D (cả bản đồ Studio lẫn bản đồ chính 3D)
  const handleApplyTo3DMap = async (): Promise<boolean> => {
    try {
      if (vertices.length >= 2) {
        await handleSaveCurrentRiver();
      }
      if (lakeVertices.length >= 3) {
        await handleFinishLake();
      } else if (editingSavedLakeId) {
        await handleUpdateSavedLake();
      }
      let studioApplied = false;
      if (map) {
        studioApplied = await exportManager.applyToRuntimeMap(map, { force: true });
      }
      await exportManager.persistToProjectFileNow();
      refreshCatalogs();

      // Luôn phát tín hiệu đồng bộ tức thì (force=true) sang bản đồ 3D chính
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('fvm:apply-river-to-main', {
          detail: { force: true, timestamp: Date.now() }
        }));
      }

      const riverCount = exportManager.getSavedRivers().length;
      const lakeCount = exportManager.getSavedLakes().length;
      setStatusMessage(
        `Đã áp dụng thành công ${riverCount} tuyến sông & ${lakeCount} hồ tùy biến lên bản đồ 3D!`
      );
      setStatusType('success');
      return studioApplied || true;
    } catch (err) {
      console.warn('[RiverEditorStudioModal] Lỗi áp dụng lên bản đồ 3D:', err);
      setStatusMessage('Có lỗi khi áp dụng lên bản đồ 3D, vui lòng thử lại.');
      setStatusType('warn');
      return false;
    }
  };
  handleApplyTo3DMapRef.current = handleApplyTo3DMap;

  // Chỉnh sửa lại một tuyến sông đã lưu
  const handleEditSavedRiver = (river: CustomRiverFeature) => {
    engineRef.current.loadFromFeature(river);
    setVertices(engineRef.current.getVertices());
    setProperties(engineRef.current.getProperties());
    setSelectedVertexIndex(null);
    setEditingSavedRiverId(river.properties.hyriv_id);
    setActiveTool('select');
    setActiveDrawerTab('attributes');

    // Bay camera tới vị trí sông
    if (map && river.geometry.coordinates.length > 0) {
      const firstCoord = river.geometry.coordinates[0];
      map.flyTo({
        center: [firstCoord[0], firstCoord[1]],
        zoom: 12.8,
        pitch: 60,
        essential: true
      });
    }

    setStatusMessage(`Đang chỉnh sửa tuyến đã lưu: "${river.properties.name}". Nhấp Cập Nhật khi hoàn thành.`);
    setStatusType('info');
  };
  handleEditSavedRiverRef.current = handleEditSavedRiver;

  // Hủy chế độ chỉnh sửa tuyến đã lưu
  const handleCancelEditingSaved = () => {
    pendingReplaceBaseRiverRef.current = null;
    engineRef.current.clear();
    setVertices([]);
    setProperties(engineRef.current.getProperties());
    setSelectedVertexIndex(null);
    setEditingSavedRiverId(null);
    if (map) RiverEditorController.clearEditorLayers(map);
    setStatusMessage('Đã thoát chế độ chỉnh sửa. Bạn có thể vẽ tuyến mới.');
    setStatusType('info');
  };

  // Xóa tuyến sông đã lưu
  const handleDeleteSavedRiver = (hyrivId: number) => {
    const target = exportManager.getRiverById(hyrivId);
    const riverName = target?.properties.name || `#${hyrivId}`;

    setStudioDialog({
      mode: 'confirm',
      title: 'Xóa tuyến sông khỏi thư viện?',
      message: `Bạn có chắc chắn muốn XÓA vĩnh viễn tuyến sông "${riverName}" khỏi thư viện?`,
      confirmLabel: 'Xóa tuyến sông',
      danger: true,
      onConfirm: async () => {
        exportManager.deleteRiver(hyrivId);
        if (editingSavedRiverId === hyrivId) {
          handleCancelEditingSaved();
        }
        refreshCatalogs();
        if (map) {
          await exportManager.applyToRuntimeMap(map, { force: true });
        }
        setStatusMessage(`Đã xóa vĩnh viễn tuyến sông "${riverName}".`);
        setStatusType('warn');
      },
    });
  };

  // Bay tới vị trí tuyến sông đã lưu
  const handleZoomToRiver = (river: CustomRiverFeature) => {
    if (!map || !river.geometry.coordinates || river.geometry.coordinates.length === 0) return;
    const midIdx = Math.floor(river.geometry.coordinates.length / 2);
    const midCoord = river.geometry.coordinates[midIdx];
    map.flyTo({
      center: [midCoord[0], midCoord[1]],
      zoom: 13.2,
      pitch: 65,
      essential: true
    });
    setStatusMessage(`Đã bay camera tới: "${river.properties.name}".`);
    setStatusType('info');
  };

  // Bay tới vị trí hồ đã lưu
  const handleZoomToLake = (lake: CustomLakeFeature) => {
    if (!map || !lake.geometry.coordinates || lake.geometry.coordinates.length === 0) return;
    const ring = lake.geometry.coordinates[0];
    if (ring && ring.length > 0) {
      const mid = ring[0];
      map.flyTo({
        center: [mid[0], mid[1]],
        zoom: 13.5,
        pitch: 45,
        essential: true
      });
      setStatusMessage(`Đã bay camera tới hồ: "${lake.properties.name}".`);
      setStatusType('info');
    }
  };

  // Khôi phục đối tượng sông/hồ đã tẩy xóa
  const handleRestoreFeature = async (id: string | number) => {
    exportManager.restoreFeature(id);
    refreshCatalogs();
    if (map) {
      await exportManager.applyToRuntimeMap(map, { force: true });
    }
    setStatusMessage(`Đã khôi phục thành công đối tượng #${id} về bản đồ 3D!`);
    setStatusType('success');
  };

  // Khôi phục toàn bộ đối tượng đã tẩy xóa
  const handleRestoreAllFeatures = () => {
    setStudioDialog({
      mode: 'confirm',
      title: 'Khôi phục toàn bộ sông & hồ?',
      message: 'Khôi phục toàn bộ sông và hồ đã tẩy xóa về nguyên trạng bản đồ ban đầu?',
      confirmLabel: 'Khôi phục tất cả',
      onConfirm: async () => {
        exportManager.restoreAllFeatures();
        refreshCatalogs();
        if (map) {
          await exportManager.applyToRuntimeMap(map, { force: true });
        }
        setStatusMessage('Đã khôi phục toàn bộ đối tượng thủy văn về nguyên trạng ban đầu!');
        setStatusType('success');
      },
    });
  };

  // Xuất file GeoJSON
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

  // Nhập file GeoJSON
  const handleImportGeoJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      const content = event.target?.result as string;
      if (content) {
        const res = exportManager.importFromGeoJsonString(content);
        if (res.success) {
          refreshCatalogs();
          if (map) await exportManager.applyToRuntimeMap(map, { force: true });
          await exportManager.persistToProjectFileNow();
          setStatusMessage(`Đã nhập thành công ${res.count} đối tượng sông/hồ và đồng bộ lên toàn bản đồ.`);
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

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 pointer-events-none z-40 overflow-hidden flex flex-col justify-between p-2 sm:p-4">
      {/* ── Top Bar: Header & Controls ── */}
      <div className="pointer-events-auto flex items-center justify-between gap-2 glass-hud-fast border border-sky-500/30 rounded-2xl p-2 sm:p-3 shadow-2xl">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="p-1.5 sm:p-2 bg-gradient-to-tr from-sky-500 via-indigo-600 to-rose-600 rounded-xl shadow-lg shadow-sky-500/20 text-white shrink-0">
            <PenTool className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-xs sm:text-sm font-black tracking-wide text-white uppercase truncate">
                FVM River & Waterbody Studio
              </h2>
              <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-bold rounded-full bg-sky-950 text-sky-400 border border-sky-700/60 font-mono">
                Số Hóa • Tẩy Xóa • Nắn Sông Hồ 3D
              </span>
            </div>
            <p className="hidden sm:block text-xs text-slate-400 truncate">
              Biên tập sông hồ • Tẩy xóa đối tượng tùy ý • Bắt dính DEM 30m • Nạp chồng Runtime 3D
            </p>
            <p className="sm:hidden text-[10px] text-slate-400 truncate">
              Đỉnh: <strong className="text-sky-400">{vertices.length}</strong> • Đã lưu: <strong className="text-emerald-400">{savedRivers.length + savedLakes.length}</strong>
            </p>
          </div>
        </div>

        {/* Status Indicator & Mode Display */}
        <div className="hidden md:flex items-center gap-4 text-xs">
          {editingSavedRiverId && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-950/80 border border-amber-600/60 text-amber-300 font-semibold animate-pulse">
              <Pencil className="w-3.5 h-3.5" />
              <span>Đang Sửa Tuyến: #{editingSavedRiverId}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300">
            <span
              className={`w-2 h-2 rounded-full ${
                activeTool === 'eraser'
                  ? 'bg-rose-500 animate-ping'
                  : activeTool === 'pick_existing'
                  ? 'bg-cyan-400 animate-ping'
                  : 'bg-emerald-400 animate-pulse'
              }`}
            />
            <span>
              Chế độ:{' '}
              <strong className="text-white">
                {activeTool === 'draw' && 'Vẽ Mới'}
                {activeTool === 'select' && 'Sửa & Dời Đỉnh'}
                {activeTool === 'eraser' && 'Tẩy Xóa Sông/Hồ'}
                {activeTool === 'pick_existing' && 'Chọn Sông Bản Đồ'}
                {activeTool === 'draw_lake' && 'Vẽ Hồ/Mặt Nước'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2 font-mono text-slate-300">
            <span>Đỉnh: <strong className="text-sky-400">{vertices.length}</strong></span>
            <span>•</span>
            <span>Dài: <strong className="text-amber-400">{properties.length_km} km</strong></span>
            <span>•</span>
            <span>Đã Lưu: <strong className="text-emerald-400">{savedRivers.length + savedLakes.length}</strong></span>
            {deletedFeatures.length > 0 && (
              <>
                <span>•</span>
                <span>Đã Xóa: <strong className="text-rose-400">{deletedFeatures.length}</strong></span>
              </>
            )}
          </div>
        </div>

        {/* Mobile Drawer Toggle & Close Button */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={() => setMobileDrawerOpen((v) => !v)}
            className={`md:hidden px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border transition whitespace-nowrap ${
              mobileDrawerOpen
                ? 'bg-sky-600 text-white border-sky-400'
                : 'bg-slate-900 text-sky-300 border-sky-500/40 hover:bg-slate-800'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{mobileDrawerOpen ? 'Xem Bản Đồ' : 'Thuộc Tính'}</span>
          </button>

          <button
            onClick={onClose}
            className="p-1.5 sm:p-2 text-slate-400 hover:text-white hover:bg-slate-800/80 rounded-xl transition"
            title="Đóng công cụ biên tập"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      {/* ── Main Workspace: Left Toolbar & Right Attribute Drawer ── */}
      <div className="flex-1 flex justify-between items-start gap-2 sm:gap-4 my-2 sm:my-3 pointer-events-none overflow-hidden relative">
        {/* Left Floating Toolbar */}
        <div className="pointer-events-auto flex flex-col gap-1 sm:gap-1.5 glass-hud-fast border border-white/10 rounded-2xl p-1.5 sm:p-2 shadow-2xl w-11 sm:w-14 items-center max-h-full overflow-y-auto no-scrollbar shrink-0">
          {/* Mode: Draw */}
          <button
            onClick={() => {
              setActiveTool('draw');
              setSelectedVertexIndex(null);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'draw'
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40 ring-1 ring-sky-300'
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
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40 ring-1 ring-sky-300'
                : 'text-slate-400 hover:text-white hover:bg-slate-800'
            }`}
            title="Chế độ Chọn & Dời Đỉnh (Click đỉnh để dời hoặc chèn đỉnh giữa)"
          >
            <Move className="w-5 h-5" />
          </button>

          {/* Mode: Pick Existing River from Map */}
          <button
            onClick={() => {
              setActiveTool('pick_existing');
              setSelectedVertexIndex(null);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'pick_existing'
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/40 ring-2 ring-cyan-400 animate-pulse'
                : 'text-cyan-400 hover:text-cyan-200 hover:bg-cyan-950/50'
            }`}
            title="Chọn Sông Có Sẵn Trên Bản Đồ (Click bất kỳ nhánh sông nào để đưa vào sửa)"
          >
            <MousePointerClick className="w-5 h-5" />
          </button>

          {/* Mode: Eraser (Tẩy Xóa) */}
          <button
            onClick={() => {
              setActiveTool('eraser');
              setSelectedVertexIndex(null);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'eraser'
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/50 ring-2 ring-rose-400 animate-pulse'
                : 'text-rose-400 hover:text-rose-200 hover:bg-rose-950/50'
            }`}
            title="CÔNG CỤ TẨY XÓA (Eraser): Click vào sông hoặc hồ bất kỳ để xóa bỏ khỏi bản đồ"
          >
            <Eraser className="w-5 h-5" />
          </button>

          {/* Mode: Draw Lake (Polygon) */}
          <button
            onClick={() => {
              setActiveTool('draw_lake');
              setSelectedVertexIndex(null);
            }}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition ${
              activeTool === 'draw_lake'
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/40 ring-2 ring-cyan-300'
                : 'text-cyan-300 hover:text-white hover:bg-cyan-950/60'
            }`}
            title="Vẽ Hồ / Mặt Nước (Polygon): Click từng đỉnh, Enter hoặc Double-click để đóng vòng"
          >
            <Square className="w-5 h-5" />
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

          {/* Delete Selected Vertex */}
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
            title="Xóa trắng bản vẽ"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
        </div>

        {/* Right Attributes & Catalog Drawer */}
        <div
          className={`pointer-events-auto ${
            mobileDrawerOpen ? 'flex absolute inset-0 z-30 md:static' : 'hidden md:flex'
          } w-full md:w-96 max-h-full flex-col glass-hud-fast border border-white/10 rounded-2xl shadow-2xl overflow-hidden`}
        >
          {/* Mobile close bar for drawer */}
          <div className="md:hidden flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-900">
            <span className="text-xs font-bold text-sky-300 uppercase tracking-wide">Bảng Thuộc Tính &amp; Lưu Trữ</span>
            <button
              onClick={() => setMobileDrawerOpen(false)}
              className="px-2 py-1 rounded-lg bg-slate-800 text-slate-200 text-[11px] font-semibold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Quay lại bản đồ</span>
            </button>
          </div>
          {/* Drawer Navigation Tabs */}
          <div className="p-1.5 border-b border-slate-800 flex items-center gap-1 bg-slate-900/80">
            <button
              onClick={() => setActiveDrawerTab('attributes')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                activeDrawerTab === 'attributes'
                  ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Thuộc Tính</span>
            </button>

            <button
              onClick={() => setActiveDrawerTab('saved')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                activeDrawerTab === 'saved'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Save className="w-3.5 h-3.5" />
              <span>Đã Lưu ({savedRivers.length + savedLakes.length})</span>
            </button>

            <button
              onClick={() => setActiveDrawerTab('deleted')}
              className={`flex-1 py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                activeDrawerTab === 'deleted'
                  ? 'bg-rose-600 text-white shadow-md shadow-rose-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Đã Xóa ({deletedFeatures.length})</span>
            </button>
          </div>

          <div className="p-3 space-y-3 overflow-y-auto text-xs flex-1 custom-scrollbar">
            {/* ── TAB 1: THUỘC TÍNH SÔNG ĐANG VẼ / ĐANG SỬA ── */}
            {activeDrawerTab === 'attributes' && (
              <>
                {/* Banner & Form chỉnh sửa hồ đã lưu / chọn từ bản đồ */}
                {editingSavedLakeId && (
                  <div className="p-3 rounded-2xl bg-cyan-950/80 border border-cyan-500/70 space-y-2.5 shadow-lg shadow-cyan-950/50">
                    <div className="flex items-center justify-between border-b border-cyan-800/60 pb-1.5">
                      <div className="truncate pr-2">
                        <span className="font-bold block text-[10px] text-cyan-400 uppercase tracking-wider">
                          Đang Chỉnh Sửa Hồ:
                        </span>
                        <strong className="text-white text-xs truncate block">{lakeProperties.name}</strong>
                      </div>
                      <button
                        onClick={handleCancelEditingLake}
                        className="px-2 py-0.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] font-semibold border border-slate-700 transition shrink-0"
                      >
                        Đóng
                      </button>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-cyan-200 mb-1">Tên Hồ / Mặt Nước</label>
                      <input
                        type="text"
                        value={lakeProperties.name}
                        onChange={(e) => setLakeProperties(p => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-cyan-400 rounded-xl text-white font-bold focus:outline-none focus:ring-1 focus:ring-cyan-300 text-xs"
                        placeholder="Nhập tên hồ mới..."
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Loại Hồ</label>
                        <select
                          value={lakeProperties.lake_type}
                          onChange={(e) => setLakeProperties(p => ({ ...p, lake_type: e.target.value as any }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-cyan-500 text-xs"
                        >
                          <option value="reservoir">Hồ Chứa (Thủy Lợi)</option>
                          <option value="natural">Hồ Tự Nhiên</option>
                          <option value="pond">Ao / Đầm</option>
                          <option value="canal">Kênh / Mương</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Độ sâu TB (m)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={lakeProperties.avg_depth_m}
                          onChange={(e) => setLakeProperties(p => ({ ...p, avg_depth_m: parseFloat(e.target.value) || 0 }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500 text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Lưu Vực</label>
                        <input
                          type="text"
                          value={lakeProperties.basin_name}
                          onChange={(e) => setLakeProperties(p => ({ ...p, basin_name: e.target.value }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Dung tích (triệu m³)</label>
                        <input
                          type="number"
                          step="1"
                          value={lakeProperties.capacity_million_m3}
                          onChange={(e) => setLakeProperties(p => ({ ...p, capacity_million_m3: parseFloat(e.target.value) || 0 }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono text-xs"
                        />
                      </div>
                    </div>

                    <div className="pt-1.5 space-y-1.5">
                      <button
                        onClick={handleUpdateSavedLake}
                        className="w-full py-2 px-3 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-cyan-600/30 transition text-xs"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Cập Nhật Tên Hồ</span>
                      </button>

                      <button
                        onClick={handleCancelEditingLake}
                        className="w-full py-1.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium flex items-center justify-center gap-1.5 transition text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Hủy Chỉnh Sửa Hồ</span>
                      </button>

                      <button
                        onClick={handleApplyTo3DMap}
                        className="w-full py-1.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/30 transition text-xs"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Áp Dụng Vào Bản Đồ 3D</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Banner cảnh báo đang sửa tuyến cũ */}
                {editingSavedRiverId && (
                  <div className="p-2.5 rounded-xl bg-amber-950/80 border border-amber-600/60 flex items-center justify-between text-xs text-amber-200">
                    <div className="truncate pr-2">
                      <span className="font-bold block text-[11px] text-amber-400 uppercase tracking-wide">
                        Đang Chỉnh Sửa Tuyến Đã Lưu:
                      </span>
                      <strong className="text-white truncate block">{properties.name}</strong>
                    </div>
                    <button
                      onClick={handleCancelEditingSaved}
                      className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-[10px] font-semibold border border-slate-700 transition shrink-0"
                    >
                      Hủy / Tạo Mới
                    </button>
                  </div>
                )}

                {/* Panel thông tin hồ khi ở chế độ vẽ hồ */}
                {activeTool === 'draw_lake' && (
                  <div className="p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-700/50 space-y-2">
                    <div className="flex items-center gap-2 text-cyan-300 text-[11px] font-bold uppercase">
                      <Square className="w-3.5 h-3.5" />
                      <span>Vẽ Hồ / Mặt Nước ({lakeVertices.length} điểm)</span>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-400 mb-1">Tên Hồ / Mặt Nước</label>
                      <input
                        type="text"
                        value={lakeProperties.name}
                        onChange={(e) => setLakeProperties(p => ({ ...p, name: e.target.value }))}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-medium focus:outline-none focus:border-cyan-500 text-xs"
                        placeholder="Ví dụ: Hồ Cam Ranh..."
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Loại</label>
                        <select
                          value={lakeProperties.lake_type}
                          onChange={(e) => setLakeProperties(p => ({ ...p, lake_type: e.target.value as any }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white focus:outline-none focus:border-cyan-500 text-xs"
                        >
                          <option value="reservoir">Hồ Chứa (Thủy Lợi)</option>
                          <option value="natural">Hồ Tự Nhiên</option>
                          <option value="pond">Ao / Đầm</option>
                          <option value="canal">Kênh / Mương</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">Độ sâu TB (m)</label>
                        <input
                          type="number"
                          step="0.5"
                          value={lakeProperties.avg_depth_m}
                          onChange={(e) => setLakeProperties(p => ({ ...p, avg_depth_m: parseFloat(e.target.value) || 0 }))}
                          className="w-full px-2.5 py-1.5 bg-slate-900 border border-slate-700 rounded-xl text-white font-mono focus:outline-none focus:border-cyan-500 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={handleFinishLake}
                        disabled={lakeVertices.length < 3}
                        className="flex-1 py-1.5 px-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center justify-center gap-1.5 disabled:opacity-30 transition text-[11px]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đóng Vòng & Lưu</span>
                      </button>
                      <button
                        onClick={handleClearLake}
                        className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-900/60 text-slate-400 hover:text-rose-300 transition"
                        title="Xóa polygon hồ đang vẽ"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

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
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-400">
                      Cấp Phân Nhánh Strahler (1 - 5)
                    </label>
                    <span className="text-[10px] text-sky-400 font-mono">
                      Cấp {properties.strahler}
                    </span>
                  </div>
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
                    <span>Chiều dài ước tính:</span>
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
                  {editingSavedRiverId ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={handleSaveCurrentRiver}
                        className="py-2 px-3 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-amber-600/30 transition text-xs"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Cập Nhật Tuyến</span>
                      </button>

                      <button
                        onClick={handleSaveAsNewCopy}
                        className="py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-sky-600/30 transition text-xs"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        <span>Lưu Bản Sao</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleSaveCurrentRiver}
                      className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-sky-600/30 transition"
                    >
                      <Save className="w-4 h-4" />
                      <span>Lưu Tuyến Vào Thư Viện</span>
                    </button>
                  )}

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
              </>
            )}

            {/* ── TAB 2: QUẢN LÝ CÁC TUYẾN ĐÃ LƯU (Chỉnh sửa lại hoặc Xóa) ── */}
            {activeDrawerTab === 'saved' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-slate-800">
                  <span>DANH SÁCH TUYẾN ĐÃ LƯU</span>
                  <span className="font-mono text-emerald-400">{savedRivers.length} tuyến</span>
                </div>

                {savedRivers.length === 0 && savedLakes.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    <p>Chưa có tuyến sông hoặc hồ nào được lưu.</p>
                    <p className="mt-1 text-[11px]">Hãy vẽ hoặc chọn sông/hồ trên bản đồ để lưu vào đây.</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {/* Danh sách sông */}
                    {savedRivers.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[10px] uppercase font-bold text-sky-400 tracking-wider">
                          Tuyến Sông Đã Lưu ({savedRivers.length})
                        </div>
                        {savedRivers.map((river) => {
                          const isCurrentEditing = editingSavedRiverId === river.properties.hyriv_id;
                          return (
                            <div
                              key={river.properties.hyriv_id}
                              className={`p-2.5 rounded-xl border transition ${
                                isCurrentEditing
                                  ? 'bg-amber-950/40 border-amber-500/80 shadow-md shadow-amber-500/20'
                                  : 'bg-slate-900 border-slate-800 hover:border-sky-500/50'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2 mb-1.5">
                                <div>
                                  <h4 className="font-bold text-white text-xs line-clamp-2 leading-snug" title={river.properties.name}>
                                    {river.properties.name}
                                  </h4>
                                  <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                                    <span className="px-1.5 py-0.2 rounded bg-sky-950 text-sky-400 border border-sky-800">
                                      Cấp {river.properties.strahler}
                                    </span>
                                    <span>{river.properties.length_km} km</span>
                                    <span>•</span>
                                    <span>{river.properties.province}</span>
                                  </div>
                                </div>
                              </div>

                              {/* Action Buttons for Each Saved River */}
                              <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/80">
                                {/* Chỉnh sửa lại */}
                                <button
                                  onClick={() => handleEditSavedRiver(river)}
                                  className={`flex-1 py-1 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 text-[11px] transition ${
                                    isCurrentEditing
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-sky-600/80 hover:bg-sky-500 text-white'
                                  }`}
                                  title="Tải tuyến sông này lên khung vẽ để sửa đỉnh, nắn dòng hoặc thay đổi thuộc tính"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>{isCurrentEditing ? 'Đang Sửa' : 'Chỉnh Sửa'}</span>
                                </button>

                                {/* Bay tới vị trí */}
                                <button
                                  onClick={() => handleZoomToRiver(river)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                                  title="Bay camera tới vị trí tuyến sông trên bản đồ"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>

                                {/* Xóa */}
                                <button
                                  onClick={() => handleDeleteSavedRiver(river.properties.hyriv_id)}
                                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-300 transition"
                                  title="Xóa vĩnh viễn tuyến sông này"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Danh sách hồ đã lưu */}
                    {savedLakes.length > 0 && (
                      <div className="space-y-2 pt-1 border-t border-slate-800">
                        <div className="text-[10px] uppercase font-bold text-cyan-400 tracking-wider">
                          Hồ Chứa & Mặt Nước ({savedLakes.length})
                        </div>
                        {savedLakes.map((lake) => (
                          <div
                            key={lake.properties.lake_id}
                            className="p-2.5 rounded-xl border bg-slate-900 border-slate-800 hover:border-cyan-500/50 transition"
                          >
                            <div className="flex items-start justify-between gap-2 mb-1.5">
                              <div>
                                <h4 className="font-bold text-white text-xs line-clamp-2 leading-snug" title={lake.properties.name}>
                                  {lake.properties.name}
                                </h4>
                                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono mt-0.5">
                                  <span className="px-1.5 py-0.2 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">
                                    {lake.properties.lake_type}
                                  </span>
                                  <span>Sâu TB: {lake.properties.avg_depth_m}m</span>
                                  <span>•</span>
                                  <span>ID #{lake.properties.lake_id}</span>
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/80">
                              <button
                                onClick={() => handleEditSavedLake(lake)}
                                className={`flex-1 py-1 px-2 rounded-lg font-semibold flex items-center justify-center gap-1 text-[11px] transition ${
                                  editingSavedLakeId === lake.properties.lake_id
                                    ? 'bg-cyan-600 text-white shadow-sm'
                                    : 'bg-cyan-950/80 hover:bg-cyan-900/90 text-cyan-200 border border-cyan-700/60'
                                }`}
                                title="Sửa tên hoặc thuộc tính của hồ này"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>{editingSavedLakeId === lake.properties.lake_id ? 'Đang Sửa' : 'Sửa / Đổi Tên'}</span>
                              </button>
                              <button
                                onClick={() => handleZoomToLake(lake)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                                title="Bay camera tới vị trí hồ"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteSavedLake(lake.properties.lake_id)}
                                className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-300 transition"
                                title="Xóa hồ này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* ── TAB 3: QUẢN LÝ ĐỐI TƯỢNG ĐÃ BỊ TẨY XÓA (Khôi phục) ── */}
            {activeDrawerTab === 'deleted' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-slate-800">
                  <span>ĐỐI TƯỢNG SÔNG & HỒ ĐÃ XÓA</span>
                  {deletedFeatures.length > 0 && (
                    <button
                      onClick={handleRestoreAllFeatures}
                      className="text-[10px] text-rose-400 hover:text-rose-300 underline font-semibold"
                    >
                      Khôi phục tất cả
                    </button>
                  )}
                </div>

                {deletedFeatures.length === 0 ? (
                  <div className="text-center py-8 text-slate-500 text-xs">
                    <p>Chưa có đối tượng nào bị xóa.</p>
                    <p className="mt-1 text-[11px]">
                      Dùng công cụ <strong className="text-rose-400">Tẩy Xóa (Eraser)</strong> để click xóa bất kỳ nhánh sông hoặc hồ nào trên sa bàn.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {deletedFeatures.map((item) => (
                      <div
                        key={item.id}
                        className="p-2 rounded-xl bg-slate-900 border border-rose-900/40 flex items-center justify-between gap-2"
                      >
                        <div className="truncate flex-1">
                          <div className="flex items-center gap-1.5">
                            {item.type === 'river' ? (
                              <Waves className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              <Layers className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            )}
                            <span className="font-semibold text-white text-xs truncate" title={item.name}>
                              {item.name}
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-500 font-mono block ml-5">
                            Loại: {item.type === 'river' ? 'Sông/Suối' : 'Hồ Chứa'} • ID: #{item.id}
                          </span>
                        </div>

                        {/* Nút Khôi Phục */}
                        <button
                          onClick={() => handleRestoreFeature(item.id)}
                          className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 transition shrink-0"
                          title="Khôi phục lại đối tượng này lên bản đồ 3D"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Khôi Phục</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── Bottom Bar: Status, Coordinates & Tooltip ── */}
      <div className="pointer-events-auto flex items-center justify-between gap-2 glass-hud-fast border border-white/10 rounded-2xl px-2.5 sm:px-4 py-1.5 sm:py-2 shadow-2xl text-[11px] sm:text-xs font-mono">
        <div className="flex items-center gap-2 min-w-0">
          {statusType === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {statusType === 'warn' && <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />}
          {statusType === 'info' && <Info className="w-4 h-4 text-sky-400 shrink-0" />}
          <span className="text-slate-300 font-sans truncate">{statusMessage}</span>
          {!import.meta.env.DEV && (
            <span
              className="hidden md:inline-flex shrink-0 px-2 py-0.5 rounded bg-amber-950/70 border border-amber-700/60 text-amber-300 text-[10px] font-sans"
              title="Đang chạy bản web tĩnh: thay đổi được lưu trong trình duyệt (localStorage), hãy dùng nút Xuất GeoJSON để lưu tệp lâu dài."
            >
              Lưu cục bộ trình duyệt
            </span>
          )}
        </div>

        <div
          ref={cursorBoxRef}
          style={{ display: 'none' }}
          className="hidden sm:flex items-center gap-4 text-slate-400 shrink-0"
        >
          <span>Kinh độ: <strong ref={cursorLonRef} className="text-slate-200">---</strong></span>
          <span>Vĩ độ: <strong ref={cursorLatRef} className="text-slate-200">---</strong></span>
          <span>Cao độ DEM: <strong ref={cursorEleRef} className="text-cyan-400">---</strong></span>
          <span
            className={`text-[10px] px-2 py-0.5 rounded font-bold ${
              activeTool === 'eraser'
                ? 'bg-rose-950 text-rose-400 border border-rose-800'
                : activeTool === 'pick_existing'
                ? 'bg-cyan-950 text-cyan-400 border border-cyan-800'
                : activeTool === 'draw_lake'
                ? 'bg-cyan-950 text-cyan-300 border border-cyan-700'
                : autoValleySnap
                ? 'bg-emerald-950 text-emerald-400'
                : 'bg-slate-800 text-slate-400'
            }`}
          >
            {activeTool === 'eraser'
              ? 'Chế Độ Tẩy Xóa'
              : activeTool === 'pick_existing'
              ? 'Chọn Sông Sửa'
              : activeTool === 'draw_lake'
              ? 'Vẽ Hồ/Mặt Nước'
              : autoValleySnap
              ? 'DEM Snapped'
              : 'Raw GPS'}
          </span>
        </div>
      </div>

      {/* Đầu cọ tẩy xóa GPU-composited (0 WebGL setData mỗi pixel) */}
      <div
        ref={eraserBrushDomRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: 36,
          height: 36,
          borderRadius: '9999px',
          border: '2px solid #f43f5e',
          background: 'rgba(239, 68, 68, 0.18)',
          pointerEvents: 'none',
          opacity: 0,
          willChange: 'transform',
          zIndex: 45,
        }}
      />

      {/* Hộp thoại Xác nhận / Nhập tên nội bộ chuẩn WCAG (không chặn luồng trình duyệt) */}
      <RiverStudioDialog
        dialog={studioDialog}
        onChangeInput={(val) =>
          setStudioDialog((prev) => (prev ? { ...prev, inputValue: val } : null))
        }
        onClose={() => setStudioDialog(null)}
      />
    </div>
  );
};

/**
 * src/map/controllers/mapHoverDispatcher.ts
 * Bộ Điều Phối Hover Tập Trung (Centralized Throttled Hover Dispatcher) cho MapLibre GL v5
 *
 * Giải quyết gốc rễ lỗi tụt FPS khi di chuột trên địa hình 3D:
 * - Thay thế >12 listener map.on('mouseenter' / 'mouseleave', layerId) rời rạc (vốn kích hoạt
 *   raycast 3D + queryRenderedFeatures không giới hạn ở mỗi pixel di chuột).
 * - Chỉ gắn DUY NHẤT 1 listener mousemove / mouseout / movestart trên mỗi MapLibreMap.
 * - Throttle cứng 65ms + lọc dịch chuyển < 3px + tự ngắt hoàn toàn khi camera đang kéo/zoom/xoay.
 * - Chỉ truyền vào queryRenderedFeatures những layer đang tồn tại, visible và khớp khoảng zoom hiện tại.
 */

import type { Map as MapLibreMap, MapGeoJSONFeature, Point } from 'maplibre-gl';

export interface HoverConsumer {
  getLayers: () => string[];
  isEnabled?: () => boolean;
  onHit: (hits: MapGeoJSONFeature[], point: Point) => void;
  onLeave: () => void;
}

interface DispatcherState {
  map: MapLibreMap;
  cursorGroups: Map<string, string[]>;
  consumers: Map<string, HoverConsumer>;
  rafId: number | null;
  pendingPoint: Point | null;
  lastCheckMs: number;
  lastCheckedX: number;
  lastCheckedY: number;
  lastCursor: string;
  consumerActive: Map<string, boolean>;
  attached: boolean;
  onMouseMove: (e: any) => void;
  onMouseOut: () => void;
  onMoveStart: () => void;
}

const THROTTLE_MS = 65;
const MIN_MOVE_PX = 3;

const dispatchers = new WeakMap<MapLibreMap, DispatcherState>();

function isLayerQueryableAtZoom(map: MapLibreMap, layerId: string, zoom: number): boolean {
  const layer = map.getLayer(layerId) as any;
  if (!layer) return false;
  try {
    if (map.getLayoutProperty(layerId, 'visibility') === 'none') return false;
  } catch {
    return false;
  }
  if (typeof layer.minzoom === 'number' && zoom < layer.minzoom) return false;
  if (typeof layer.maxzoom === 'number' && zoom > layer.maxzoom) return false;
  return true;
}

function setCanvasCursorIfChanged(state: DispatcherState, nextCursor: string): void {
  if (state.lastCursor === nextCursor) return;
  state.lastCursor = nextCursor;
  try {
    const canvas = state.map.getCanvas();
    if (canvas && canvas.style.cursor !== nextCursor) {
      canvas.style.cursor = nextCursor;
    }
  } catch {
    // Bỏ qua nếu map đã hủy
  }
}

function clearAllHoverState(state: DispatcherState): void {
  if (state.rafId !== null) {
    cancelAnimationFrame(state.rafId);
    state.rafId = null;
  }
  state.pendingPoint = null;
  state.lastCheckedX = -9999;
  state.lastCheckedY = -9999;
  setCanvasCursorIfChanged(state, '');

  state.consumers.forEach((consumer, id) => {
    if (state.consumerActive.get(id)) {
      state.consumerActive.set(id, false);
      consumer.onLeave();
    }
  });
}

function getOrCreateState(map: MapLibreMap): DispatcherState {
  const state = dispatchers.get(map);
  if (state) return state;

  const newState: DispatcherState = {
    map,
    cursorGroups: new Map(),
    consumers: new Map(),
    rafId: null,
    pendingPoint: null,
    lastCheckMs: 0,
    lastCheckedX: -9999,
    lastCheckedY: -9999,
    lastCursor: '',
    consumerActive: new Map(),
    attached: false,
    onMouseMove: () => {},
    onMouseOut: () => {},
    onMoveStart: () => {},
  };

  const runCheck = () => {
    newState.rafId = null;
    const pt = newState.pendingPoint;
    if (!pt || !newState.map || !newState.map.style) return;

    if (
      newState.map.isMoving() ||
      newState.map.isZooming() ||
      (typeof newState.map.isRotating === 'function' && newState.map.isRotating())
    ) {
      return;
    }

    const now = performance.now();
    if (now - newState.lastCheckMs < THROTTLE_MS) return;

    const dx = Math.abs(pt.x - newState.lastCheckedX);
    const dy = Math.abs(pt.y - newState.lastCheckedY);
    if (dx < MIN_MOVE_PX && dy < MIN_MOVE_PX) return;

    newState.lastCheckMs = now;
    newState.lastCheckedX = pt.x;
    newState.lastCheckedY = pt.y;

    const zoom = newState.map.getZoom();

    // Thu thập danh sách hợp nhất các layer thực sự visible & trong khoảng zoom
    const cursorLayerSet = new Set<string>();
    const queryLayerSet = new Set<string>();

    newState.cursorGroups.forEach((layers) => {
      for (let i = 0; i < layers.length; i++) {
        const lid = layers[i];
        if (isLayerQueryableAtZoom(newState.map, lid, zoom)) {
          cursorLayerSet.add(lid);
          queryLayerSet.add(lid);
        }
      }
    });

    const activeConsumerLayers = new Map<string, Set<string>>();
    newState.consumers.forEach((consumer, id) => {
      if (consumer.isEnabled && !consumer.isEnabled()) {
        if (newState.consumerActive.get(id)) {
          newState.consumerActive.set(id, false);
          consumer.onLeave();
        }
        return;
      }
      const cLayers = consumer.getLayers();
      const validSet = new Set<string>();
      for (let i = 0; i < cLayers.length; i++) {
        const lid = cLayers[i];
        if (isLayerQueryableAtZoom(newState.map, lid, zoom)) {
          validSet.add(lid);
          queryLayerSet.add(lid);
        }
      }
      if (validSet.size > 0) {
        activeConsumerLayers.set(id, validSet);
      } else if (newState.consumerActive.get(id)) {
        newState.consumerActive.set(id, false);
        consumer.onLeave();
      }
    });

    if (queryLayerSet.size === 0) {
      setCanvasCursorIfChanged(newState, '');
      return;
    }

    let hits: MapGeoJSONFeature[] = [];
    try {
      hits = newState.map.queryRenderedFeatures(pt, {
        layers: Array.from(queryLayerSet),
      });
    } catch {
      return;
    }

    let wantPointer = false;
    if (hits.length > 0 && cursorLayerSet.size > 0) {
      for (let i = 0; i < hits.length; i++) {
        const lid = hits[i]?.layer?.id;
        if (lid && cursorLayerSet.has(lid)) {
          wantPointer = true;
          break;
        }
      }
    }
    setCanvasCursorIfChanged(newState, wantPointer ? 'pointer' : '');

    // Phân phối kết quả cho các consumer đăng ký (ví dụ ContextualHoverAlertCard)
    activeConsumerLayers.forEach((validSet, id) => {
      const consumer = newState.consumers.get(id);
      if (!consumer) return;
      const matched = hits.filter((h) => h?.layer?.id && validSet.has(h.layer.id));
      if (matched.length > 0) {
        newState.consumerActive.set(id, true);
        consumer.onHit(matched, pt);
      } else if (newState.consumerActive.get(id)) {
        newState.consumerActive.set(id, false);
        consumer.onLeave();
      }
    });
  };

  newState.onMouseMove = (e: any) => {
    if (!e?.point) return;
    if (newState.cursorGroups.size === 0 && newState.consumers.size === 0) return;
    if (
      newState.map.isMoving() ||
      newState.map.isZooming() ||
      (typeof newState.map.isRotating === 'function' && newState.map.isRotating())
    ) {
      return;
    }
    newState.pendingPoint = e.point;
    if (newState.rafId === null) {
      newState.rafId = requestAnimationFrame(runCheck);
    }
  };

  newState.onMouseOut = () => {
    clearAllHoverState(newState);
  };

  newState.onMoveStart = () => {
    clearAllHoverState(newState);
  };

  dispatchers.set(map, newState);
  return newState;
}

function ensureAttached(state: DispatcherState): void {
  if (state.attached) return;
  state.attached = true;
  state.map.on('mousemove', state.onMouseMove);
  state.map.on('mouseout', state.onMouseOut);
  state.map.on('movestart', state.onMoveStart);
}

function detachIfEmpty(state: DispatcherState): void {
  if (!state.attached) return;
  if (state.cursorGroups.size > 0 || state.consumers.size > 0) return;
  clearAllHoverState(state);
  state.attached = false;
  try {
    state.map.off('mousemove', state.onMouseMove);
    state.map.off('mouseout', state.onMouseOut);
    state.map.off('movestart', state.onMoveStart);
  } catch {
    // Bỏ qua nếu map đã hủy
  }
}

export class MapHoverDispatcher {
  /**
   * Đăng ký một nhóm layer muốn đổi con trỏ sang 'pointer' khi di chuột qua.
   * Trả về hàm hủy đăng ký.
   */
  public static registerCursorLayers(
    map: MapLibreMap,
    groupId: string,
    layers: string[]
  ): () => void {
    const state = getOrCreateState(map);
    state.cursorGroups.set(groupId, layers);
    ensureAttached(state);

    return () => {
      state.cursorGroups.delete(groupId);
      detachIfEmpty(state);
    };
  }

  /**
   * Đăng ký một consumer nhận kết quả hit-test chia sẻ chung 1 lượt queryRenderedFeatures.
   */
  public static registerConsumer(
    map: MapLibreMap,
    consumerId: string,
    consumer: HoverConsumer
  ): () => void {
    const state = getOrCreateState(map);
    state.consumers.set(consumerId, consumer);
    state.consumerActive.set(consumerId, false);
    ensureAttached(state);

    return () => {
      if (state.consumerActive.get(consumerId)) {
        consumer.onLeave();
      }
      state.consumers.delete(consumerId);
      state.consumerActive.delete(consumerId);
      detachIfEmpty(state);
    };
  }

  /**
   * Dọn dẹp toàn bộ listener gắn trên một instance bản đồ (khi unmount).
   */
  public static cleanup(map: MapLibreMap): void {
    const state = dispatchers.get(map);
    if (!state) return;
    state.cursorGroups.clear();
    state.consumers.clear();
    state.consumerActive.clear();
    detachIfEmpty(state);
    dispatchers.delete(map);
  }
}

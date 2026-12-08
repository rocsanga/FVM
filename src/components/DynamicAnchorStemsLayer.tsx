/**
 * DynamicAnchorStemsLayer.tsx
 * Giai đoạn 3 - Thân Neo 3D Động (Dynamic 3D Anchor Stems)
 *
 * Vẽ đường gióng đồ họa phát sáng (Glow Stem) từ chân biểu tượng
 * cắm thẳng đứng xuống mặt địa hình 3D gồ ghề bằng WebGL custom layer
 * và CSS3D overlay markers.
 *
 * Chiến lược kỹ thuật:
 * 1. Dùng maplibregl.Marker (HTML overlay) để vẽ thân neo như một dải
 *    gradient dọc phát sáng bên trên biểu tượng circle layer.
 * 2. Tự động đồng bộ vị trí pixel mỗi frame qua map.project().
 * 3. Màu sắc thân neo đồng bộ theo alert_status.
 */

import React, { useEffect, useRef, useCallback, useMemo } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';
import { HydrologyFeature, HydrologyFeatureCollection, ALERT_COLORS } from './ElevatedSymbolsLayer';

// ── Types ──────────────────────────────────────────────────────────────────────

export interface AnchorStemConfig {
  /** Chiều cao stem tính bằng px (chiều dọc trên màn hình) */
  stemHeightPx: number;
  /** Độ dày thân neo */
  stemWidthPx: number;
  /** Bật/tắt hiệu ứng pulse animation trên stem */
  enablePulse: boolean;
}

export interface DynamicAnchorStemsLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  geojsonData: HydrologyFeatureCollection | null;
  visible?: boolean;
  stemConfig?: Partial<AnchorStemConfig>;
  regionFilter?: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  minZoomThreshold?: number;
  onFeatureClick?: (feature: HydrologyFeature) => void;
}

// ── Stem Height theo alert_status ────────────────────────────────────────────

const STEM_HEIGHTS: Record<string, number> = {
  normal: 48,
  alert1: 56,
  alert2: 64,
  alert3: 72,
};

// ── Tạo HTML element cho một thân neo ────────────────────────────────────────

function createStemElement(
  feature: HydrologyFeature,
  config: AnchorStemConfig,
  onFeatureClick?: (feature: HydrologyFeature) => void
): { container: HTMLDivElement; stem: HTMLDivElement } {
  const status = feature.properties.alert_status;
  const color = ALERT_COLORS[status] ?? ALERT_COLORS['normal'];
  const stemH = config.stemHeightPx;
  const stemW = config.stemWidthPx;

  const container = document.createElement('div');
  container.className = 'fvm-stem-container';
  container.style.cssText = `
    position: absolute;
    pointer-events: none;
    display: flex;
    flex-direction: column;
    align-items: center;
    transform: translate(-50%, -100%);
    will-change: transform;
  `;

  // Badge nhỏ trên đầu thân neo
  const badge = document.createElement('div');
  badge.setAttribute('data-fvm-badge', 'true'); // Đánh dấu để updateBadgeText tìm thấy
  badge.style.cssText = `
    background: rgba(2,8,20,0.92);
    border: 1.5px solid ${color};
    border-radius: 6px;
    padding: 2px 6px;
    font-family: 'Plus Jakarta Sans', 'Inter', sans-serif;
    font-size: 10px;
    font-weight: 700;
    color: ${color};
    white-space: nowrap;
    margin-bottom: 2px;
    box-shadow: 0 0 6px ${color}50;
    letter-spacing: 0.03em;
    line-height: 1.5;
    pointer-events: auto;
    cursor: pointer;
    transition: transform 0.15s ease;
  `;

  // Hiển thị thông tin quan trọng nhất tùy loại
  const p = feature.properties;
  let badgeText = '';
  if (p.type === 'hydrology_station') {
    const trend = p.trend === 'up' ? ' ↑' : p.trend === 'down' ? ' ↓' : ' →';
    badgeText = `H: ${p.water_level_m?.toFixed(2) ?? '?'}m${trend} (Giả lập)`;
  } else if (p.type === 'reservoir' || p.type === 'hydropower') {
    badgeText = `${p.capacity_current_pct?.toFixed(1) ?? '?'}%`;
    if (p.spillway_open) badgeText += ' 🚨XẢ';
  } else if (p.type === 'rain_station') {
    badgeText = `🌧 ${p.rainfall_1h_mm?.toFixed(1) ?? '?'}mm/h`;
  }
  badge.textContent = badgeText;
  if (onFeatureClick) {
    badge.onclick = (e) => {
      e.stopPropagation();
      onFeatureClick(feature);
    };
    badge.onmouseenter = () => {
      badge.style.transform = 'scale(1.1)';
      badge.style.boxShadow = `0 0 14px ${color}`;
    };
    badge.onmouseleave = () => {
      badge.style.transform = 'scale(1.0)';
      badge.style.boxShadow = `0 0 8px ${color}60, inset 0 0 4px ${color}20`;
    };
  }

  // Thân neo chính (gradient dọc phát sáng)
  const stem = document.createElement('div');
  stem.style.cssText = `
    width: ${stemW}px;
    height: ${stemH}px;
    border-radius: ${stemW / 2}px;
    background: linear-gradient(
      to bottom,
      ${color},
      ${color}aa 40%,
      ${color}44 75%,
      transparent 100%
    );
    box-shadow:
      0 0 4px ${color}80,
      0 0 10px ${color}50,
      0 0 20px ${color}25;
    position: relative;
    overflow: visible;
  `;

  // Hiệu ứng pulse sóng chạy dọc thân neo (chỉ khi alert >= 2)
  if (config.enablePulse && (status === 'alert2' || status === 'alert3')) {
    const pulse = document.createElement('div');
    pulse.style.cssText = `
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      border-radius: ${stemW / 2}px;
      background: linear-gradient(
        to bottom,
        transparent,
        ${color}cc 50%,
        transparent
      );
      animation: stemPulse ${status === 'alert3' ? '0.8' : '1.2'}s ease-in-out infinite;
    `;
    stem.appendChild(pulse);
  }

  // Điểm neo cuối (đáy thân)
  const anchorDot = document.createElement('div');
  anchorDot.style.cssText = `
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${color};
    box-shadow: 0 0 6px ${color};
    margin-top: -1px;
    flex-shrink: 0;
  `;

  container.appendChild(badge);
  container.appendChild(stem);
  container.appendChild(anchorDot);

  return { container, stem };
}

// ── Inject CSS animation một lần ──────────────────────────────────────────────

let cssInjected = false;
function injectStemCSS() {
  if (cssInjected) return;
  cssInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    @keyframes stemPulse {
      0%   { opacity: 0.3; transform: scaleX(1) translateY(0); }
      50%  { opacity: 1;   transform: scaleX(1.3) translateY(-4px); }
      100% { opacity: 0.3; transform: scaleX(1) translateY(0); }
    }
    .fvm-stem-container {
      z-index: 10;
      transition: opacity 0.2s ease-out;
    }
  `;
  document.head.appendChild(style);
}

// ── Cập nhật badge text của marker hiện có (không tạo mới DOM) ────────────────
function updateBadgeText(marker: maplibregl.Marker, feature: HydrologyFeature): void {
  const el = marker.getElement();
  const badge = el.querySelector('[data-fvm-badge]') as HTMLDivElement | null;
  if (!badge) return;

  const p = feature.properties;
  const status = p.alert_status;
  const color = ALERT_COLORS[status] ?? ALERT_COLORS['normal'];

  let badgeText = '';
  if (p.type === 'hydrology_station') {
    const trend = p.trend === 'up' ? ' ↑' : p.trend === 'down' ? ' ↓' : ' →';
    badgeText = `H: ${p.water_level_m?.toFixed(2) ?? '?'}m${trend} (Giả lập)`;
  } else if (p.type === 'reservoir' || p.type === 'hydropower') {
    badgeText = `${p.capacity_current_pct?.toFixed(1) ?? '?'}%`;
    if (p.spillway_open) badgeText += ' 🚨XẢ';
  } else if (p.type === 'rain_station') {
    badgeText = `🌧 ${p.rainfall_1h_mm?.toFixed(1) ?? '?'}mm/h`;
  }

  badge.textContent = badgeText;
  badge.style.borderColor = color;
  badge.style.color = color;
}

// ── Component ─────────────────────────────────────────────────────────────────

export const DynamicAnchorStemsLayer: React.FC<DynamicAnchorStemsLayerProps> = React.memo(({
  map,
  isMapLoaded,
  geojsonData,
  visible = true,
  stemConfig = {},
  regionFilter = 'all',
  minZoomThreshold = 11.2,
  onFeatureClick,
}) => {
  // Pool marker: key = feature id, value = marker instance đang dùng
  const markerPoolRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  // Giữ lại mảng cũ để tương thích với clearMarkers
  const markersRef = useRef<maplibregl.Marker[]>([]);
  // Cờ camera đang bay (in-flight transition)
  const isTransitioningRef = useRef(false);
  const onFeatureClickRef = useRef(onFeatureClick);
  onFeatureClickRef.current = onFeatureClick;

  const config: AnchorStemConfig = useMemo(
    () => ({
      stemHeightPx: stemConfig.stemHeightPx ?? 52,
      stemWidthPx: stemConfig.stemWidthPx ?? 3,
      enablePulse: false, // VÔ HIỆU HÓA HOÀN TOÀN NHẤP NHÁY / CHỚP NHÁY
    }),
    [stemConfig.stemHeightPx, stemConfig.stemWidthPx]
  );

  // ── Ẩn toàn bộ marker (giữ trong pool để tái sử dụng) ────────────────────
  const clearMarkers = useCallback(() => {
    markerPoolRef.current.forEach((marker) => {
      marker.getElement().style.display = 'none';
    });
  }, []);

  // ── Xóa hoàn toàn pool khi component unmount ──────────────────────────────
  const destroyAllMarkers = useCallback(() => {
    markerPoolRef.current.forEach((marker) => marker.remove());
    markerPoolRef.current.clear();
    markersRef.current = [];
  }, []);

  // ── Tạo/cập nhật markers dùng Object Pool & Viewport Frustum Culling ─────
  const addStemMarkers = useCallback(
    (m: MapLibreMap, features: HydrologyFeature[]) => {
      injectStemCSS();

      const currentZoom = m.getZoom();
      // LOD CULLING: Ẩn hoàn toàn khi ở góc nhìn toàn cảnh (zoom < minZoomThreshold)
      // hoặc khi camera đang chuyển động bay tốc độ cao
      if (currentZoom < minZoomThreshold || isTransitioningRef.current) {
        clearMarkers();
        return;
      }

      // VIEWPORT FRUSTUM CULLING: Chỉ giữ những điểm nằm trong viewport + 15% padding
      const bounds = m.getBounds();
      const padLng = (bounds.getEast() - bounds.getWest()) * 0.15;
      const padLat = (bounds.getNorth() - bounds.getSouth()) * 0.15;
      const west = bounds.getWest() - padLng;
      const east = bounds.getEast() + padLng;
      const south = bounds.getSouth() - padLat;
      const north = bounds.getNorth() + padLat;

      const isInViewport = (lng: number, lat: number) => {
        return lng >= west && lng <= east && lat >= south && lat <= north;
      };

      const featureIds = new Set(features.map((f) => f.properties.id));

      // Ẩn các marker không còn trong danh sách lọc
      markerPoolRef.current.forEach((marker, id) => {
        if (!featureIds.has(id)) {
          marker.getElement().style.display = 'none';
        }
      });

      // Cập nhật hoặc tạo mới marker theo viewport
      features.forEach((feature) => {
        const fid = feature.properties.id;
        const [lng, lat] = feature.geometry.coordinates;
        const status = feature.properties.alert_status;
        const inView = isInViewport(lng, lat);
        const existingMarker = markerPoolRef.current.get(fid);

        if (!inView) {
          if (existingMarker) {
            existingMarker.getElement().style.display = 'none';
          }
          return;
        }

        const zoomScale = Math.max(0.6, Math.min(1.4, (currentZoom - 10) / 4));
        const scaledConfig: AnchorStemConfig = {
          ...config,
          stemHeightPx: Math.round((STEM_HEIGHTS[status] ?? config.stemHeightPx) * zoomScale),
        };

        if (existingMarker) {
          // Tái sử dụng marker cũ: chỉ cập nhật vị trí và nội dung badge
          existingMarker.setLngLat([lng, lat]);
          existingMarker.getElement().style.display = '';
          updateBadgeText(existingMarker, feature);
        } else {
          // Lần đầu tạo marker mới cho feature này trong tầm nhìn
          const { container } = createStemElement(feature, scaledConfig, (feat) => onFeatureClickRef.current?.(feat));

          const marker = new maplibregl.Marker({
            element: container,
            anchor: 'bottom',
            offset: [0, 0],
          })
            .setLngLat([lng, lat])
            .addTo(m);

          markerPoolRef.current.set(fid, marker);
          markersRef.current.push(marker);
        }
      });
    },
    [config, minZoomThreshold, clearMarkers]
  );

  // ── Lọc features theo region ─────────────────────────────────────────────
  const getFilteredFeatures = useCallback((): HydrologyFeature[] => {
    if (!geojsonData) return [];
    return geojsonData.features.filter((f) => {
      return regionFilter === 'all' || f.properties.region === regionFilter;
    });
  }, [geojsonData, regionFilter]);

  // ── Re-render stems khi zoom / move thay đổi ──────────────────────────────
  const onMapMove = useCallback(() => {
    if (!map || !isMapLoaded || !visible) return;
    const features = getFilteredFeatures();
    if (features.length === 0) {
      clearMarkers();
      return;
    }
    const zoom = map.getZoom();
    if (zoom < minZoomThreshold || isTransitioningRef.current) {
      clearMarkers();
    } else {
      addStemMarkers(map, features);
    }
  }, [map, isMapLoaded, visible, minZoomThreshold, getFilteredFeatures, clearMarkers, addStemMarkers]);

  // ── Effect: mount / unmount ───────────────────────────────────────────────
  useEffect(() => {
    if (!map || !isMapLoaded || !geojsonData) return;

    if (!visible) {
      clearMarkers();
      return;
    }

    const features = getFilteredFeatures();
    addStemMarkers(map, features);

    let settleTimer: number | null = null;

    const onMoveStart = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      // Khi bắt đầu chuyển động camera, ẩn nhanh các thanh nổi để tối ưu hóa GPU / 60 FPS
      isTransitioningRef.current = true;
      clearMarkers();
    };

    const onMoveEnd = () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
      }
      settleTimer = window.setTimeout(() => {
        settleTimer = null;
        isTransitioningRef.current = false;
        onMapMove();
      }, 90);
    };

    // Cập nhật khi di chuyển bản đồ
    map.on('movestart', onMoveStart);
    map.on('moveend', onMoveEnd);
    map.on('pitchend', onMoveEnd);

    return () => {
      if (settleTimer !== null) {
        window.clearTimeout(settleTimer);
        settleTimer = null;
      }
      map.off('movestart', onMoveStart);
      map.off('moveend', onMoveEnd);
      map.off('pitchend', onMoveEnd);
    };
  }, [map, isMapLoaded, geojsonData, visible, regionFilter, minZoomThreshold, addStemMarkers, clearMarkers, getFilteredFeatures, onMapMove]);

  // Chỉ hủy toàn bộ pool DOM Marker khi component unmount thật sự
  useEffect(() => {
    return () => {
      destroyAllMarkers();
    };
  }, [destroyAllMarkers]);

  return null;
});

export default DynamicAnchorStemsLayer;

/**
 * DynamicAnchorStemsLayer.tsx
 * Giai đoạn 3 & Tối ưu hóa Giai đoạn 3 (Marker Object Pooling Pattern)
 *
 * Vẽ đường gióng đồ họa phát sáng (Glow Stem) từ chân biểu tượng
 * cắm thẳng đứng xuống mặt địa hình 3D gồ ghề.
 *
 * Tối ưu hóa:
 * - Áp dụng Object Pooling: Tái sử dụng Marker DOM nodes thay vì xóa/tạo mới mỗi thao tác camera.
 * - Chỉ cập nhật thuộc tính LngLat, textContent, height khi cần thiết.
 * - Ẩn/hiện bằng CSS (display: none) cho các trạm ngoài vùng nhìn hoặc zoom quá xa.
 * - Throttling sự kiện đồng bộ camera để giữ vững 60 FPS.
 */

import React, { useEffect, useRef, useCallback } from 'react';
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
  onFeatureClick?: (feature: HydrologyFeature) => void;
}

// ── Stem Height theo alert_status ────────────────────────────────────────────

const STEM_HEIGHTS: Record<string, number> = {
  normal: 48,
  alert1: 56,
  alert2: 64,
  alert3: 72,
};

interface PooledMarkerEntry {
  marker: maplibregl.Marker;
  container: HTMLDivElement;
  badge: HTMLDivElement;
  stem: HTMLDivElement;
  currentFeature: HydrologyFeature;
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
      transform: translate3d(-50%, -100%, 0);
      will-change: transform;
    }
  `;
  document.head.appendChild(style);
}

// ── Tạo HTML element cho một thân neo ────────────────────────────────────────

function buildBadgeText(p: HydrologyFeature['properties']): string {
  if (p.type === 'hydrology_station') {
    const trend = p.trend === 'up' ? ' ↑' : p.trend === 'down' ? ' ↓' : ' →';
    return `H: ${p.water_level_m?.toFixed(2) ?? '?'}m${trend}`;
  } else if (p.type === 'reservoir' || p.type === 'hydropower') {
    let t = `${p.capacity_current_pct?.toFixed(1) ?? '?'}%`;
    if (p.spillway_open) t += ' 🚨XẢ';
    return t;
  } else if (p.type === 'rain_station') {
    return `🌧 ${p.rainfall_1h_mm?.toFixed(1) ?? '?'}mm/h`;
  }
  return '';
}

function createStemElement(
  feature: HydrologyFeature,
  config: AnchorStemConfig,
  onClickRef: React.RefObject<((f: HydrologyFeature) => void) | undefined>
): { container: HTMLDivElement; badge: HTMLDivElement; stem: HTMLDivElement } {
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
  `;

  // Badge nhỏ trên đầu thân neo
  const badge = document.createElement('div');
  badge.style.cssText = `
    background: rgba(2, 8, 20, 0.92);
    border: 1.5px solid ${color};
    border-radius: 6px;
    padding: 2px 6px;
    font-family: 'Plus Jakarta Sans', system-ui, sans-serif;
    font-size: 10px;
    font-weight: 700;
    color: ${color};
    white-space: nowrap;
    margin-bottom: 2px;
    box-shadow: 0 0 6px ${color}60;
    letter-spacing: 0.03em;
    line-height: 1.5;
    pointer-events: auto;
    cursor: pointer;
    transition: transform 0.15s ease;
  `;
  badge.textContent = buildBadgeText(feature.properties);

  badge.onclick = (e) => {
    e.stopPropagation();
    onClickRef.current?.(feature);
  };
  badge.onmouseenter = () => {
    badge.style.transform = 'scale(1.08)';
  };
  badge.onmouseleave = () => {
    badge.style.transform = 'scale(1.0)';
  };

  // Thân neo chính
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
    box-shadow: 0 0 4px ${color}80;
    position: relative;
    overflow: visible;
  `;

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

  // Điểm neo cuối
  const anchorDot = document.createElement('div');
  anchorDot.style.cssText = `
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: ${color};
    box-shadow: 0 0 4px ${color};
    margin-top: -1px;
    flex-shrink: 0;
  `;

  container.appendChild(badge);
  container.appendChild(stem);
  container.appendChild(anchorDot);

  return { container, badge, stem };
}

// ── Component ─────────────────────────────────────────────────────────────────

export const DynamicAnchorStemsLayer: React.FC<DynamicAnchorStemsLayerProps> = ({
  map,
  isMapLoaded,
  geojsonData,
  visible = true,
  stemConfig = {},
  regionFilter = 'all',
  onFeatureClick,
}) => {
  // Bộ nhớ đệm đối tượng Marker (Object Pool)
  const markerPoolRef = useRef<Map<string, PooledMarkerEntry>>(new Map());
  const onClickRef = useRef(onFeatureClick);
  onClickRef.current = onFeatureClick;

  const config: AnchorStemConfig = {
    stemHeightPx: stemConfig.stemHeightPx ?? 52,
    stemWidthPx: stemConfig.stemWidthPx ?? 3,
    enablePulse: stemConfig.enablePulse ?? true,
  };

  // ── Lọc features theo region ─────────────────────────────────────────────
  const getFilteredFeatures = useCallback((): HydrologyFeature[] => {
    if (!geojsonData) return [];
    return geojsonData.features.filter((f) => {
      return regionFilter === 'all' || f.properties.region === regionFilter;
    });
  }, [geojsonData, regionFilter]);

  // ── Cập nhật markers qua Pool (Không destroy/recreate DOM) ────────────────
  const syncMarkersWithPool = useCallback(
    (m: MapLibreMap, features: HydrologyFeature[]) => {
      injectStemCSS();

      const currentZoom = m.getZoom();
      const shouldDisplay = visible && currentZoom >= 8 && features.length > 0;

      if (!shouldDisplay) {
        // Ẩn toàn bộ marker trong pool
        markerPoolRef.current.forEach((entry) => {
          entry.container.style.display = 'none';
        });
        return;
      }

      const activeIds = new Set<string>();
      const zoomScale = Math.max(0.5, Math.min(1.5, (currentZoom - 8) / 4));

      features.forEach((feature) => {
        const id = feature.properties.id;
        activeIds.add(id);

        const [lng, lat] = feature.geometry.coordinates;
        const status = feature.properties.alert_status;
        const targetH = Math.round((STEM_HEIGHTS[status] ?? config.stemHeightPx) * zoomScale);
        const newBadgeText = buildBadgeText(feature.properties);

        const existing = markerPoolRef.current.get(id);

        if (existing) {
          // Tái sử dụng marker hiện có
          existing.container.style.display = 'flex';
          existing.marker.setLngLat([lng, lat]);

          if (existing.badge.textContent !== newBadgeText) {
            existing.badge.textContent = newBadgeText;
          }

          existing.stem.style.height = `${targetH}px`;
          existing.currentFeature = feature;
        } else {
          // Tạo mới lần đầu và lưu vào pool
          const scaledConfig: AnchorStemConfig = {
            ...config,
            stemHeightPx: targetH,
          };
          const { container, badge, stem } = createStemElement(feature, scaledConfig, onClickRef);

          const marker = new maplibregl.Marker({
            element: container,
            anchor: 'bottom',
            offset: [0, 0],
          })
            .setLngLat([lng, lat])
            .addTo(m);

          markerPoolRef.current.set(id, {
            marker,
            container,
            badge,
            stem,
            currentFeature: feature,
          });
        }
      });

      // Ẩn các trạm không thuộc bộ lọc hiện tại
      markerPoolRef.current.forEach((entry, id) => {
        if (!activeIds.has(id)) {
          entry.container.style.display = 'none';
        }
      });
    },
    [visible, config]
  );

  // ── Effect: Đồng bộ khi dữ liệu hoặc camera thay đổi ───────────────────────
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const features = getFilteredFeatures();
    syncMarkersWithPool(map, features);

    let rafId: number | null = null;
    const throttledUpdate = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        if (map) {
          syncMarkersWithPool(map, getFilteredFeatures());
        }
        rafId = null;
      });
    };

    map.on('moveend', throttledUpdate);
    map.on('zoomend', throttledUpdate);
    map.on('pitchend', throttledUpdate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      map.off('moveend', throttledUpdate);
      map.off('zoomend', throttledUpdate);
      map.off('pitchend', throttledUpdate);
    };
  }, [map, isMapLoaded, geojsonData, visible, regionFilter, syncMarkersWithPool, getFilteredFeatures]);

  // ── Dọn dẹp pool khi unmount ───────────────────────────────────────────────
  useEffect(() => {
    return () => {
      markerPoolRef.current.forEach((entry) => {
        entry.marker.remove();
      });
      markerPoolRef.current.clear();
    };
  }, []);

  return null;
};

export default React.memo(DynamicAnchorStemsLayer);

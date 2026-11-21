/**
 * src/map/controllers/riverEditorController.ts
 * Điều Khiển Lớp Bản Đồ Vẽ & Chỉnh Sửa Sông Tương Tác (River Editor Map Controller)
 * Phân hệ: FVM River Editor Studio
 */

import type { Map as MapLibreMap } from 'maplibre-gl';
import type { RiverVertex } from '../../types/riverEditor.types';

export const EDITOR_SOURCES = {
  PREVIEW_LINE: 'fvm-editor-preview-line-src',
  VERTICES: 'fvm-editor-vertices-src',
  MIDPOINTS: 'fvm-editor-midpoints-src',
  SNAPPING_INDICATOR: 'fvm-editor-snap-indicator-src',
} as const;

export const EDITOR_LAYERS = {
  PREVIEW_LINE_GLOW: 'fvm-editor-preview-line-glow',
  PREVIEW_LINE: 'fvm-editor-preview-line',
  VERTICES_CIRCLES: 'fvm-editor-vertices-circles',
  VERTICES_INNER: 'fvm-editor-vertices-inner',
  VERTICES_LABELS: 'fvm-editor-vertices-labels',
  MIDPOINTS_CIRCLES: 'fvm-editor-midpoints-circles',
  SNAP_INDICATOR_RING: 'fvm-editor-snap-indicator-ring',
} as const;

export class RiverEditorController {
  /**
   * Khởi tạo các Sources & Layers phục vụ vẽ trực quan trên WebGL Map
   */
  public static setupEditorLayers(map: MapLibreMap): void {
    if (!map) return;

    // 1. Source cho đường vẽ xem trước
    if (!map.getSource(EDITOR_SOURCES.PREVIEW_LINE)) {
      map.addSource(EDITOR_SOURCES.PREVIEW_LINE, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
    }

    // 2. Source cho các đỉnh kiểm soát (Control Points)
    if (!map.getSource(EDITOR_SOURCES.VERTICES)) {
      map.addSource(EDITOR_SOURCES.VERTICES, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
    }

    // 3. Source cho các điểm giữa (Midpoints để chèn đỉnh)
    if (!map.getSource(EDITOR_SOURCES.MIDPOINTS)) {
      map.addSource(EDITOR_SOURCES.MIDPOINTS, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
    }

    // 4. Source cho vòng báo hiệu bắt dính (Snapping Indicator)
    if (!map.getSource(EDITOR_SOURCES.SNAPPING_INDICATOR)) {
      map.addSource(EDITOR_SOURCES.SNAPPING_INDICATOR, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });
    }

    // Layer: Đường phát quang viền ngoài
    if (!map.getLayer(EDITOR_LAYERS.PREVIEW_LINE_GLOW)) {
      map.addLayer({
        id: EDITOR_LAYERS.PREVIEW_LINE_GLOW,
        type: 'line',
        source: EDITOR_SOURCES.PREVIEW_LINE,
        layout: {
          'line-join': 'round',
          'line-cap': 'round'
        },
        paint: {
          'line-color': '#f59e0b', // Neon Amber/Gold
          'line-opacity': 0.5,
          'line-width': 8
        }
      });
    }

    // Layer: Đường nét vẽ chính
    if (!map.getLayer(EDITOR_LAYERS.PREVIEW_LINE)) {
      map.addLayer({
        id: EDITOR_LAYERS.PREVIEW_LINE,
        type: 'line',
        source: EDITOR_SOURCES.PREVIEW_LINE,
        layout: {
          'line-join': 'round',
          'line-cap': 'round'
        },
        paint: {
          'line-color': '#fbbf24',
          'line-width': 3.5,
          'line-dasharray': [1, 0]
        }
      });
    }

    // Layer: Các điểm giữa chèn đỉnh (Midpoints)
    if (!map.getLayer(EDITOR_LAYERS.MIDPOINTS_CIRCLES)) {
      map.addLayer({
        id: EDITOR_LAYERS.MIDPOINTS_CIRCLES,
        type: 'circle',
        source: EDITOR_SOURCES.MIDPOINTS,
        paint: {
          'circle-radius': 5,
          'circle-color': '#38bdf8',
          'circle-opacity': 0.7,
          'circle-stroke-width': 1.5,
          'circle-stroke-color': '#ffffff'
        }
      });
    }

    // Layer: Vòng tròn ngoài của các đỉnh (Control Points)
    if (!map.getLayer(EDITOR_LAYERS.VERTICES_CIRCLES)) {
      map.addLayer({
        id: EDITOR_LAYERS.VERTICES_CIRCLES,
        type: 'circle',
        source: EDITOR_SOURCES.VERTICES,
        paint: {
          'circle-radius': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            10,
            7
          ],
          'circle-color': [
            'case',
            ['boolean', ['get', 'isSelected'], false],
            '#ef4444', // Red for selected
            ['boolean', ['get', 'isEndpoint'], false],
            '#10b981', // Emerald for start/end
            '#f59e0b'  // Amber for normal
          ],
          'circle-stroke-width': 2.5,
          'circle-stroke-color': '#ffffff'
        }
      });
    }

    // Layer: Vòng bắt dính (Snapping Indicator)
    if (!map.getLayer(EDITOR_LAYERS.SNAP_INDICATOR_RING)) {
      map.addLayer({
        id: EDITOR_LAYERS.SNAP_INDICATOR_RING,
        type: 'circle',
        source: EDITOR_SOURCES.SNAPPING_INDICATOR,
        paint: {
          'circle-radius': 14,
          'circle-color': 'transparent',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#06b6d4',
          'circle-stroke-opacity': 0.85
        }
      });
    }
  }

  /**
   * Cập nhật tức thời dữ liệu hình học của tuyến đang vẽ và các đỉnh thao tác
   */
  public static updateEditorGeometries(
    map: MapLibreMap,
    vertices: RiverVertex[],
    selectedVertexIndex: number | null = null,
    snappedCoord: RiverVertex | null = null
  ): void {
    if (!map) return;

    // 1. Cập nhật LineString
    const lineSource = map.getSource(EDITOR_SOURCES.PREVIEW_LINE) as any;
    if (lineSource && typeof lineSource.setData === 'function') {
      const lineData = {
        type: 'FeatureCollection',
        features:
          vertices.length >= 2
            ? [
                {
                  type: 'Feature',
                  properties: {},
                  geometry: {
                    type: 'LineString',
                    coordinates: vertices.map((v) => [v[0], v[1]])
                  }
                }
              ]
            : []
      };
      lineSource.setData(lineData);
    }

    // 2. Cập nhật các đỉnh kiểm soát (Vertices)
    const vertSource = map.getSource(EDITOR_SOURCES.VERTICES) as any;
    if (vertSource && typeof vertSource.setData === 'function') {
      const vertFeatures = vertices.map((v, idx) => ({
        type: 'Feature',
        properties: {
          index: idx,
          elevation: v[2],
          isSelected: idx === selectedVertexIndex,
          isEndpoint: idx === 0 || idx === vertices.length - 1
        },
        geometry: {
          type: 'Point',
          coordinates: [v[0], v[1]]
        }
      }));
      vertSource.setData({
        type: 'FeatureCollection',
        features: vertFeatures
      });
    }

    // 3. Cập nhật các điểm giữa (Midpoints)
    const midSource = map.getSource(EDITOR_SOURCES.MIDPOINTS) as any;
    if (midSource && typeof midSource.setData === 'function') {
      const midFeatures: any[] = [];
      if (vertices.length >= 2) {
        for (let i = 0; i < vertices.length - 1; i++) {
          const midLon = (vertices[i][0] + vertices[i + 1][0]) / 2;
          const midLat = (vertices[i][1] + vertices[i + 1][1]) / 2;
          midFeatures.push({
            type: 'Feature',
            properties: { insertAfterIndex: i },
            geometry: {
              type: 'Point',
              coordinates: [midLon, midLat]
            }
          });
        }
      }
      midSource.setData({
        type: 'FeatureCollection',
        features: midFeatures
      });
    }

    // 4. Cập nhật vòng báo hiệu bắt dính
    const snapSource = map.getSource(EDITOR_SOURCES.SNAPPING_INDICATOR) as any;
    if (snapSource && typeof snapSource.setData === 'function') {
      const snapData = snappedCoord
        ? {
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                properties: { elevation: snappedCoord[2] },
                geometry: {
                  type: 'Point',
                  coordinates: [snappedCoord[0], snappedCoord[1]]
                }
              }
            ]
          }
        : { type: 'FeatureCollection', features: [] };
      snapSource.setData(snapData);
    }
  }

  /**
   * Xóa trắng các đối tượng hiển thị khi đóng công cụ vẽ
   */
  public static clearEditorLayers(map: MapLibreMap): void {
    if (!map) return;
    const empty = { type: 'FeatureCollection', features: [] };
    for (const srcId of Object.values(EDITOR_SOURCES)) {
      const src = map.getSource(srcId) as any;
      if (src && typeof src.setData === 'function') {
        src.setData(empty);
      }
    }
  }

  /**
   * Gỡ bỏ hoàn toàn layers và sources khi unmount
   */
  public static removeEditorLayers(map: MapLibreMap): void {
    if (!map) return;
    for (const layerId of Object.values(EDITOR_LAYERS)) {
      if (map.getLayer(layerId)) {
        map.removeLayer(layerId);
      }
    }
    for (const srcId of Object.values(EDITOR_SOURCES)) {
      if (map.getSource(srcId)) {
        map.removeSource(srcId);
      }
    }
  }
}

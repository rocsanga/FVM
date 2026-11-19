/**
 * FloodHazardLayer.tsx
 * Lớp vỏ tương thích (Facade Wrapper) kết nối tới FloodHazardController
 * Quản lý các lớp Bản đồ Phân Vùng Rủi Ro Ngập Lụt Đa Chu Kỳ (10y, 50y, 100y) FVM 3D
 */

import React, { useEffect } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { FloodScenario, FloodDepthClass, FloodZoneProperties } from '../types/flood.types';
import { FloodHazardController } from '../map/controllers/floodHazardController';

export type { FloodScenario, FloodDepthClass, FloodZoneProperties };

export interface FloodHazardLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visible: boolean;
  selectedScenario: FloodScenario;
  selectedDepthClass: FloodDepthClass;
  onSelectZone?: (zone: FloodZoneProperties) => void;
}

export const FloodHazardLayer: React.FC<FloodHazardLayerProps> = ({
  map,
  isMapLoaded,
  visible,
  selectedScenario,
  selectedDepthClass,
  onSelectZone,
}) => {
  // Khởi tạo các lớp ngập qua Controller
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    FloodHazardController.setupFloodHazardLayers(map, {
      visible,
      selectedScenario,
      selectedDepthClass,
      onSelectZone,
    });
  }, [map, isMapLoaded, visible, selectedScenario, selectedDepthClass, onSelectZone]);

  // Cập nhật trạng thái hiển thị
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    FloodHazardController.updateFloodHazardVisibility(map, visible);
  }, [map, isMapLoaded, visible]);

  // Áp dụng bộ lọc
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    FloodHazardController.applyFloodHazardFilter(map, selectedScenario, selectedDepthClass);
  }, [map, isMapLoaded, selectedScenario, selectedDepthClass]);

  return null;
};

export default FloodHazardLayer;

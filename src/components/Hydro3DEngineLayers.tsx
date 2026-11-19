/**
 * Hydro3DEngineLayers.tsx
 * Lớp vỏ tương thích (Facade Wrapper) kết nối tới RiverLayersController
 * Đảm bảo 100% tương thích ngược với các component hiện hữu
 */

import React, { useEffect } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  RiverLayersController,
  type StrahlerRiverProperties,
  type StrahlerFilterType,
  type LakeProperties,
  type FloodDepthProperties,
} from '../map/controllers/riverLayersController';

export type { StrahlerRiverProperties, StrahlerFilterType, LakeProperties, FloodDepthProperties };

export interface Hydro3DEngineLayersProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  showCenterlines?: boolean;
  showBanks?: boolean;
  showWaterSurface?: boolean;
  showBathymetry?: boolean;
  showCoastalBathymetry?: boolean;
  showFloodDepth?: boolean;
  timelineHour?: number;
  showSatelliteCompare?: boolean;
  strahlerFilter?: StrahlerFilterType;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  onSelectRiver?: (river: StrahlerRiverProperties) => void;
  onSelectLake?: (lake: LakeProperties) => void;
  onSelectStation?: (stationId: string) => void;
  onSelectFloodZone?: (zone: FloodDepthProperties) => void;
}

export const Hydro3DEngineLayers: React.FC<Hydro3DEngineLayersProps> = ({
  map,
  isMapLoaded,
  showCenterlines = true,
  showWaterSurface = true,
  showBathymetry = true,
  showCoastalBathymetry = true,
  showSatelliteCompare = false,
  timelineHour = 0,
  strahlerFilter = 'all',
  floodScenario = 'all',
  onSelectRiver,
  onSelectLake,
  onSelectStation,
}) => {
  // Khởi tạo các lớp thủy văn qua Map Controller
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const setup = () => {
      RiverLayersController.setupRiverLayers(map, {
        showCenterlines,
        showWaterSurface,
        showBathymetry,
        showCoastalBathymetry,
        strahlerFilter,
        floodScenario,
        onSelectRiver,
        onSelectLake,
        onSelectStation,
      });
    };

    setup();
    map.on('style.load', setup);

    return () => {
      map.off('style.load', setup);
    };
  }, [map, isMapLoaded, showCenterlines, showWaterSurface, showBathymetry, showCoastalBathymetry, strahlerFilter, floodScenario, onSelectRiver, onSelectLake, onSelectStation]);

  // Cập nhật trạng thái hiển thị
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    RiverLayersController.updateRiverVisibility(map, {
      showCenterlines,
      showWaterSurface,
      showBathymetry,
      showCoastalBathymetry,
      showSatelliteCompare,
    });
  }, [map, isMapLoaded, showCenterlines, showWaterSurface, showBathymetry, showCoastalBathymetry, showSatelliteCompare]);

  // Áp dụng bộ lọc cấp Strahler
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    RiverLayersController.applyStrahlerFilter(map, strahlerFilter);
  }, [map, isMapLoaded, strahlerFilter]);

  // Đồng bộ thời gian dâng/hạ mực nước theo Timeline
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    RiverLayersController.updateRiverTimeline(map, timelineHour);
  }, [map, isMapLoaded, timelineHour]);

  return null;
};

export default Hydro3DEngineLayers;

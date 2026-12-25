/**
 * Hydro3DEngineLayers.tsx
 * Lớp vỏ tương thích (Facade Wrapper) kết nối tới RiverLayersController
 * Đảm bảo 100% tương thích ngược với các component hiện hữu
 */

import React, { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  RiverLayersController,
  type StrahlerRiverProperties,
  type StrahlerFilterType,
  type LakeProperties,
  type FloodDepthProperties,
} from '../map/controllers/riverLayersController';
import { UserLocationController } from '../map/controllers/userLocationController';
import type { FloodScenarioParams } from '../services/hydroFloodSpreadEngine';
import type { BasemapMode } from '../map/controllers/basemapController';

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
  naturalWaterMode?: boolean;
  basemapMode?: BasemapMode;
  timelineHour?: number;
  showSatelliteCompare?: boolean;
  strahlerFilter?: StrahlerFilterType;
  floodScenario?: 'all' | 'RP10' | 'RP50' | 'RP100';
  scenarioParams?: FloodScenarioParams;
  onSelectRiver?: (river: StrahlerRiverProperties) => void;
  onSelectLake?: (lake: LakeProperties) => void;
  onSelectStation?: (stationId: string) => void;
  onSelectFloodZone?: (zone: FloodDepthProperties) => void;
}

export const Hydro3DEngineLayers: React.FC<Hydro3DEngineLayersProps> = React.memo(({
  map,
  isMapLoaded,
  showCenterlines = true,
  showWaterSurface = true,
  showBathymetry = false,
  showCoastalBathymetry = false,
  showSatelliteCompare = false,
  naturalWaterMode = true,
  basemapMode = 'satellite',
  timelineHour = 0,
  strahlerFilter = 'all',
  floodScenario = 'all',
  scenarioParams,
  onSelectRiver,
  onSelectLake,
  onSelectStation,
}) => {
  const latestOptsRef = useRef({
    showCenterlines,
    showWaterSurface,
    showBathymetry,
    showCoastalBathymetry,
    showSatelliteCompare,
    naturalWaterMode,
    basemapMode,
    timelineHour,
    strahlerFilter,
    floodScenario,
    scenarioParams,
    onSelectRiver,
    onSelectLake,
    onSelectStation,
  });
  latestOptsRef.current = {
    showCenterlines,
    showWaterSurface,
    showBathymetry,
    showCoastalBathymetry,
    showSatelliteCompare,
    naturalWaterMode,
    basemapMode,
    timelineHour,
    strahlerFilter,
    floodScenario,
    scenarioParams,
    onSelectRiver,
    onSelectLake,
    onSelectStation,
  };

  // Khởi tạo các lớp thủy văn qua Map Controller một lần khi map sẵn sàng
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    const setup = () => {
      const o = latestOptsRef.current;
      RiverLayersController.setupRiverLayers(map, {
        showCenterlines: o.showCenterlines,
        showWaterSurface: o.showWaterSurface,
        showBathymetry: o.showBathymetry,
        showCoastalBathymetry: o.showCoastalBathymetry,
        showSatelliteCompare: o.showSatelliteCompare,
        naturalWaterMode: o.naturalWaterMode,
        basemapMode: o.basemapMode,
        timelineHour: o.timelineHour,
        strahlerFilter: o.strahlerFilter,
        floodScenario: o.floodScenario,
        scenarioParams: { ...o.scenarioParams, floodScenario: o.floodScenario },
        onSelectRiver: o.onSelectRiver,
        onSelectLake: o.onSelectLake,
        onSelectStation: o.onSelectStation,
      }).then(() => {
        UserLocationController.ensureLayerOrdering(map);
      });
    };

    setup();
    map.on('style.load', setup);

    return () => {
      map.off('style.load', setup);
    };
  }, [map, isMapLoaded]);

  // Cập nhật trạng thái hiển thị & chế độ mặt nước chân thực
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    RiverLayersController.updateRiverVisibility(map, {
      showCenterlines,
      showWaterSurface,
      showBathymetry,
      showCoastalBathymetry,
      showSatelliteCompare,
      naturalWaterMode,
    });
  }, [map, isMapLoaded, showCenterlines, showWaterSurface, showBathymetry, showCoastalBathymetry, showSatelliteCompare, naturalWaterMode]);

  // Đồng bộ bảng màu nước theo chế độ nền
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    RiverLayersController.setWaterStyleMode(map, basemapMode);
  }, [map, isMapLoaded, basemapMode]);

  // Áp dụng bộ lọc cấp Strahler
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    RiverLayersController.applyStrahlerFilter(map, strahlerFilter);
  }, [map, isMapLoaded, strahlerFilter]);

  // Đồng bộ thời gian dâng/hạ mực nước & kịch bản What-If theo Timeline
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    RiverLayersController.updateRiverTimeline(map, timelineHour, {
      ...scenarioParams,
      floodScenario,
    });
  }, [map, isMapLoaded, timelineHour, scenarioParams, floodScenario]);

  return null;
});

export default Hydro3DEngineLayers;

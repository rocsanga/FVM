/**
 * ElevatedSymbolsLayer.tsx
 * Lớp vỏ tương thích (Facade Wrapper) kết nối tới Symbol3DController
 * Giai đoạn 3 - Phân hệ Biểu Tượng Nổi 3D & Thân Neo Địa Hình
 */

import React, { useEffect, useMemo, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import type { HydrologyFeature, HydrologyFeatureCollection } from '../types/hydrology.types';
import {
  Symbol3DController,
  ALERT_COLORS,
  ALERT_GLOW_COLORS,
  ALERT_LABELS,
  SYMBOL_LAYER_IDS as LAYER_IDS,
} from '../map/controllers/symbol3DController';

export type { HydrologyFeature, HydrologyFeatureCollection };
export { ALERT_COLORS, ALERT_GLOW_COLORS, ALERT_LABELS, LAYER_IDS };

export interface ElevatedSymbolsLayerProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  geojsonData: HydrologyFeatureCollection | null;
  onFeatureClick?: (feature: HydrologyFeature) => void;
  visible?: boolean;
  regionFilter?: 'all' | 'Khanh Hoa' | 'Ninh Thuan';
  typeFilter?: 'all' | 'hydrology_station' | 'reservoir' | 'hydropower' | 'rain_station';
}

export const ElevatedSymbolsLayer: React.FC<ElevatedSymbolsLayerProps> = React.memo(({
  map,
  isMapLoaded,
  geojsonData,
  onFeatureClick,
  visible = true,
  regionFilter = 'all',
  typeFilter = 'all',
}) => {
  // Lọc dữ liệu theo yêu cầu
  const filteredData = useMemo((): HydrologyFeatureCollection | null => {
    if (!geojsonData) return null;
    const filtered = geojsonData.features.filter((f) => {
      const regionOk = regionFilter === 'all' || f.properties.region === regionFilter;
      const typeOk = typeFilter === 'all' || f.properties.type === typeFilter;
      return regionOk && typeOk;
    });
    return { type: 'FeatureCollection', features: filtered };
  }, [geojsonData, regionFilter, typeFilter]);

  const initialOptionsRef = useRef({ filteredData, visible, onFeatureClick });
  initialOptionsRef.current = { filteredData, visible, onFeatureClick };

  // Khởi tạo các lớp biểu tượng nổi 3D qua Controller một lần
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    const { filteredData: data, visible: vis, onFeatureClick: onClick } = initialOptionsRef.current;
    Symbol3DController.setup3DSymbolLayers(map, data, {
      visible: vis,
      onFeatureClick: onClick,
    });
  }, [map, isMapLoaded]);

  // Cập nhật dữ liệu
  useEffect(() => {
    if (!map || !isMapLoaded || !filteredData) return;
    Symbol3DController.updateSymbolData(map, filteredData);
  }, [map, isMapLoaded, filteredData]);

  // Cập nhật trạng thái hiển thị
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    Symbol3DController.updateSymbolVisibility(map, visible);
  }, [map, isMapLoaded, visible]);

  // Áp dụng bộ lọc
  useEffect(() => {
    if (!map || !isMapLoaded) return;
    Symbol3DController.applySymbolFilters(map, regionFilter, typeFilter);
  }, [map, isMapLoaded, regionFilter, typeFilter]);

  return null;
});

export default ElevatedSymbolsLayer;

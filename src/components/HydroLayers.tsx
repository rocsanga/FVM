/**
 * HydroLayers.tsx
 * Quản lý các lớp bản đồ Thủy văn Chuyên sâu trên MapLibre GL JS:
 * 1. HydroRIVERS (Mạng sông phân cấp Strahler 1-6)
 * 2. HydroBASINS (Tiểu lưu vực chuẩn Pfafstetter)
 * 3. QuickOSM (Hạ tầng cầu tràn, đê kè, đập dâng)
 * 4. GEBCO Bathymetry (Độ sâu thềm lục địa & cửa sông Topobathy)
 * 5. Sentinel-1 SAR (Vết ngập lũ thực tế xuyên mây)
 * 6. GloFAS Copernicus Forecast (Mô phỏng ngập lụt tương lai theo mốc ngày)
 */

import React, { useEffect, useCallback, useRef } from 'react';
import maplibregl, { Map as MapLibreMap } from 'maplibre-gl';

export interface HydroLayerVisibility {
  showRivers: boolean;
  showBasins: boolean;
  showOsmInfra: boolean;
  showGebco: boolean;
  showSentinel1SAR: boolean;
  showGloFASForecast: boolean;
}

export interface HydroLayersProps {
  map: MapLibreMap | null;
  isMapLoaded: boolean;
  visibility: HydroLayerVisibility;
  glofasDayOffset: number; // 1 to 10
  onSelectFeature?: (title: string, info: Record<string, string | number>) => void;
  onOpenCorridorModal?: () => void;
}

export const HYDRO_LAYER_IDS = {
  // HydroBASINS
  BASINS_SOURCE: 'fvm-hydrobasins-source',
  BASINS_FILL: 'fvm-hydrobasins-fill',
  BASINS_LINE: 'fvm-hydrobasins-line',
  BASINS_LABEL: 'fvm-hydrobasins-label',

  // GEBCO Bathymetry
  GEBCO_SOURCE: 'fvm-gebco-source',
  GEBCO_FILL: 'fvm-gebco-fill',
  GEBCO_LINE: 'fvm-gebco-line',

  // HydroRIVERS
  RIVERS_SOURCE: 'fvm-hydrorivers-source',
  RIVERS_GLOW: 'fvm-hydrorivers-glow',
  RIVERS_LINE: 'fvm-hydrorivers-line',
  RIVERS_LABEL: 'fvm-hydrorivers-label',

  // QuickOSM Infrastructure
  OSM_SOURCE: 'fvm-quickosm-source',
  OSM_DYKES: 'fvm-quickosm-dykes',
  OSM_POINTS: 'fvm-quickosm-points',
  OSM_POINTS_LABEL: 'fvm-quickosm-label',

  // Sentinel-1 SAR Actual Flood
  SAR_SOURCE: 'fvm-sentinel1-source',
  SAR_FILL: 'fvm-sentinel1-fill',
  SAR_LINE: 'fvm-sentinel1-line',

  // GloFAS Forecast Flood
  GLOFAS_SOURCE: 'fvm-glofas-source',
  GLOFAS_FILL: 'fvm-glofas-fill',
  GLOFAS_LINE: 'fvm-glofas-line',
} as const;

export const HydroLayers: React.FC<HydroLayersProps> = ({
  map,
  isMapLoaded,
  visibility,
  glofasDayOffset,
  onSelectFeature,
}) => {
  const isInitializedRef = useRef(false);
  const glofasTimelineDataRef = useRef<any>(null);

  // 1. Tải và nạp tất cả các bộ dữ liệu GeoJSON lên bản đồ
  const initHydroLayers = useCallback(async (m: MapLibreMap) => {
    if (isInitializedRef.current) return;

    try {
      const [
        resRivers,
        resBasins,
        resOsm,
        resGebco,
        resSar,
        resGlofas,
      ] = await Promise.all([
        fetch('/data/hydro/hydrorivers_khanhhoa_ninhthuan.json').then((r) => r.json()),
        fetch('/data/hydro/hydrobasins_khanhhoa_ninhthuan.json').then((r) => r.json()),
        fetch('/data/hydro/quickosm_infrastructure.json').then((r) => r.json()),
        fetch('/data/hydro/gebco_bathymetry_zones.json').then((r) => r.json()),
        fetch('/data/hydro/sentinel1_flood_extent.json').then((r) => r.json()),
        fetch('/data/hydro/glofas_forecast_timeline.json').then((r) => r.json()),
      ]);

      glofasTimelineDataRef.current = resGlofas;

      // --- A. GEBCO Bathymetry (Độ sâu thềm lục địa & cửa sông) ---
      if (!m.getSource(HYDRO_LAYER_IDS.GEBCO_SOURCE)) {
        m.addSource(HYDRO_LAYER_IDS.GEBCO_SOURCE, {
          type: 'geojson',
          data: resGebco,
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.GEBCO_FILL,
          type: 'fill',
          source: HYDRO_LAYER_IDS.GEBCO_SOURCE,
          layout: { visibility: visibility.showGebco ? 'visible' : 'none' },
          paint: {
            'fill-color': [
              'interpolate',
              ['linear'],
              ['get', 'depth_min_m'],
              -65, '#030712',
              -35, '#0c4a6e',
              -15, '#0284c7',
              -5, '#38bdf8',
            ],
            'fill-opacity': 0.35,
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.GEBCO_LINE,
          type: 'line',
          source: HYDRO_LAYER_IDS.GEBCO_SOURCE,
          layout: { visibility: visibility.showGebco ? 'visible' : 'none' },
          paint: {
            'line-color': '#0284c7',
            'line-width': 1.5,
            'line-dasharray': [3, 2],
          },
        });
      }

      // --- B. HydroBASINS (Lưu vực thủy văn chuẩn Pfafstetter) ---
      if (!m.getSource(HYDRO_LAYER_IDS.BASINS_SOURCE)) {
        m.addSource(HYDRO_LAYER_IDS.BASINS_SOURCE, {
          type: 'geojson',
          data: resBasins,
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.BASINS_FILL,
          type: 'fill',
          source: HYDRO_LAYER_IDS.BASINS_SOURCE,
          layout: { visibility: visibility.showBasins ? 'visible' : 'none' },
          paint: {
            'fill-color': ['get', 'fill_color'],
            'fill-opacity': ['get', 'fill_opacity'],
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.BASINS_LINE,
          type: 'line',
          source: HYDRO_LAYER_IDS.BASINS_SOURCE,
          layout: { visibility: visibility.showBasins ? 'visible' : 'none' },
          paint: {
            'line-color': ['get', 'fill_color'],
            'line-width': 2.0,
            'line-dasharray': [4, 2],
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.BASINS_LABEL,
          type: 'symbol',
          source: HYDRO_LAYER_IDS.BASINS_SOURCE,
          minzoom: 8.5,
          layout: {
            visibility: visibility.showBasins ? 'visible' : 'none',
            'text-field': ['get', 'name'],
            'text-size': 11,
            'text-font': ['Noto Sans Regular'],
            'text-anchor': 'center',
            'text-allow-overlap': false,
          },
          paint: {
            'text-color': '#93c5fd',
            'text-halo-color': '#020617',
            'text-halo-width': 2,
          },
        });
      }

      // --- C. HydroRIVERS (Mạng sông theo cấp Strahler) ---
      if (!m.getSource(HYDRO_LAYER_IDS.RIVERS_SOURCE)) {
        m.addSource(HYDRO_LAYER_IDS.RIVERS_SOURCE, {
          type: 'geojson',
          data: resRivers,
        });

        // Lớp glow tỏa sáng
        m.addLayer({
          id: HYDRO_LAYER_IDS.RIVERS_GLOW,
          type: 'line',
          source: HYDRO_LAYER_IDS.RIVERS_SOURCE,
          layout: { visibility: visibility.showRivers ? 'visible' : 'none' },
          paint: {
            'line-color': '#38bdf8',
            'line-width': [
              'interpolate',
              ['linear'],
              ['get', 'strahler_order'],
              3, 3,
              5, 7,
              6, 11,
            ],
            'line-opacity': 0.45,
            'line-blur': 2.5,
          },
        });

        // Đường chỉ sông chính
        m.addLayer({
          id: HYDRO_LAYER_IDS.RIVERS_LINE,
          type: 'line',
          source: HYDRO_LAYER_IDS.RIVERS_SOURCE,
          layout: { visibility: visibility.showRivers ? 'visible' : 'none' },
          paint: {
            'line-color': '#0284c7',
            'line-width': [
              'interpolate',
              ['linear'],
              ['get', 'strahler_order'],
              3, 2.0,
              4, 3.0,
              5, 4.5,
              6, 6.0,
            ],
            'line-opacity': 0.95,
          },
        });

        // Tên sông
        m.addLayer({
          id: HYDRO_LAYER_IDS.RIVERS_LABEL,
          type: 'symbol',
          source: HYDRO_LAYER_IDS.RIVERS_SOURCE,
          minzoom: 9.5,
          layout: {
            visibility: visibility.showRivers ? 'visible' : 'none',
            'symbol-placement': 'line',
            'text-field': ['get', 'name'],
            'text-size': 11,
            'text-font': ['Noto Sans Regular'],
            'text-offset': [0, 0.8],
          },
          paint: {
            'text-color': '#0369a1',
            'text-halo-color': '#ffffff',
            'text-halo-width': 2.5,
          },
        });
      }

      // --- D. QuickOSM Infrastructure (Cầu, Đập dâng, Đê kè) ---
      if (!m.getSource(HYDRO_LAYER_IDS.OSM_SOURCE)) {
        m.addSource(HYDRO_LAYER_IDS.OSM_SOURCE, {
          type: 'geojson',
          data: resOsm,
        });

        // Tuyến đê kè (LineString)
        m.addLayer({
          id: HYDRO_LAYER_IDS.OSM_DYKES,
          type: 'line',
          source: HYDRO_LAYER_IDS.OSM_SOURCE,
          filter: ['==', '$type', 'LineString'],
          layout: { visibility: visibility.showOsmInfra ? 'visible' : 'none' },
          paint: {
            'line-color': '#f59e0b',
            'line-width': 3.5,
            'line-dasharray': [2, 1],
          },
        });

        // Điểm cầu & đập (Point)
        m.addLayer({
          id: HYDRO_LAYER_IDS.OSM_POINTS,
          type: 'circle',
          source: HYDRO_LAYER_IDS.OSM_SOURCE,
          filter: ['==', '$type', 'Point'],
          layout: { visibility: visibility.showOsmInfra ? 'visible' : 'none' },
          paint: {
            'circle-radius': 7,
            'circle-color': [
              'match',
              ['get', 'category'],
              'bridge', '#e11d48',
              'dam_weir', '#8b5cf6',
              '#f59e0b',
            ],
            'circle-stroke-width': 2,
            'circle-stroke-color': '#ffffff',
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.OSM_POINTS_LABEL,
          type: 'symbol',
          source: HYDRO_LAYER_IDS.OSM_SOURCE,
          filter: ['==', '$type', 'Point'],
          minzoom: 11,
          layout: {
            visibility: visibility.showOsmInfra ? 'visible' : 'none',
            'text-field': ['get', 'name'],
            'text-size': 10,
            'text-font': ['Noto Sans Regular'],
            'text-offset': [0, 1.2],
            'text-anchor': 'top',
          },
          paint: {
            'text-color': '#fde047',
            'text-halo-color': '#020617',
            'text-halo-width': 2,
          },
        });
      }

      // --- E. Sentinel-1 SAR (Vết ngập thực tế - Chuẩn xanh trong suốt Ảnh 2) ---
      if (!m.getSource(HYDRO_LAYER_IDS.SAR_SOURCE)) {
        m.addSource(HYDRO_LAYER_IDS.SAR_SOURCE, {
          type: 'geojson',
          data: resSar,
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.SAR_FILL,
          type: 'fill',
          source: HYDRO_LAYER_IDS.SAR_SOURCE,
          layout: { visibility: visibility.showSentinel1SAR ? 'visible' : 'none' },
          paint: {
            'fill-color': '#0284c7',
            'fill-opacity': 0.65,
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.SAR_LINE,
          type: 'line',
          source: HYDRO_LAYER_IDS.SAR_SOURCE,
          layout: { visibility: visibility.showSentinel1SAR ? 'visible' : 'none' },
          paint: {
            'line-color': '#0369a1',
            'line-width': 2,
          },
        });
      }

      // --- F. GloFAS Copernicus Forecast (Mô phỏng ngập tương lai - Chuẩn xanh đa tầng Ảnh 2) ---
      if (!m.getSource(HYDRO_LAYER_IDS.GLOFAS_SOURCE)) {
        // Tạo GeoJSON ban đầu theo ngày glofasDayOffset
        const dayData = resGlofas.timeline.find((t: any) => t.day === glofasDayOffset) || resGlofas.timeline[0];
        const glofasGeojson = buildGlofasGeojson(dayData);

        m.addSource(HYDRO_LAYER_IDS.GLOFAS_SOURCE, {
          type: 'geojson',
          data: glofasGeojson,
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.GLOFAS_FILL,
          type: 'fill',
          source: HYDRO_LAYER_IDS.GLOFAS_SOURCE,
          layout: { visibility: visibility.showGloFASForecast ? 'visible' : 'none' },
          paint: {
            'fill-color': '#0284c7',
            'fill-opacity': 0.72,
          },
        });

        m.addLayer({
          id: HYDRO_LAYER_IDS.GLOFAS_LINE,
          type: 'line',
          source: HYDRO_LAYER_IDS.GLOFAS_SOURCE,
          layout: { visibility: visibility.showGloFASForecast ? 'visible' : 'none' },
          paint: {
            'line-color': '#1e3a8a',
            'line-width': 2.5,
          },
        });
      }

      // --- G. Bắt sự kiện Click để xem chi tiết đối tượng ---
      const clickLayers = [
        HYDRO_LAYER_IDS.BASINS_FILL,
        HYDRO_LAYER_IDS.RIVERS_LINE,
        HYDRO_LAYER_IDS.OSM_POINTS,
        HYDRO_LAYER_IDS.SAR_FILL,
        HYDRO_LAYER_IDS.GEBCO_FILL,
      ];

      clickLayers.forEach((layerId) => {
        m.on('click', layerId, (e) => {
          if (!e.features?.length) return;
          const feat = e.features[0];
          const p = feat.properties || {};

          let title = p.name || p.zone_name || 'Đối tượng Thủy Văn';
          let info: Record<string, string | number> = {};

          if (p.strahler_order) {
            title = `Sông: ${p.name}`;
            info = {
              'Cấp Strahler': p.strahler_order,
              'Lưu lượng TB': `${p.dis_av_cms} m³/s`,
              'Chiều dài': `${p.length_km} km`,
              'Diện tích lưu vực': `${p.catchment_km2} km²`,
              'Tỉnh': p.province,
            };
          } else if (p.pfafstetter_level) {
            title = `Lưu vực: ${p.name}`;
            info = {
              'Cấp Pfafstetter': p.pfafstetter_level,
              'Diện tích': `${p.area_km2} km²`,
              'Thời gian tập trung lũ (Tc)': `${p.tc_hours} giờ`,
              'Đỉnh lũ thiết kế': `${p.peak_flood_m3s} m³/s`,
              'Sông chính': p.main_river,
            };
          } else if (p.structure_type) {
            title = `Công trình: ${p.name}`;
            info = {
              'Loại công trình': p.structure_type,
              'Sông': p.river,
              'Tĩnh không': p.clearance_height_m ? `${p.clearance_height_m} m` : '---',
              'Cao trình mặt cầu/đỉnh': p.deck_elevation_m || p.crest_elevation_m ? `${p.deck_elevation_m || p.crest_elevation_m} m` : '---',
              'Nguy cơ ngập': p.flood_risk_level === 'critical' ? '🚨 CỰC KỲ NGUY HIỂM' : p.flood_risk_level === 'high' ? '⚠️ NGUY CƠ CAO' : 'Bình thường',
              'Ghi chú': p.capacity_note,
            };
          } else if (p.depth_min_m) {
            title = `GEBCO Topobathy: ${p.name}`;
            info = {
              'Độ sâu lớn nhất': `${p.depth_min_m} m`,
              'Độ sâu trung bình': `${p.depth_mean_m} m`,
              'Độ sâu cửa sông': `${p.depth_mouth_m} m`,
              'Biên độ triều': `${p.tidal_range_m} m`,
              'Nguy cơ nước dâng bão': p.storm_surge_risk,
            };
          } else if (p.inundated_area_km2) {
            title = `Sentinel-1 SAR: ${p.zone_name}`;
            info = {
              'Diện tích ngập thực tế': `${p.inundated_area_km2} km² (${p.inundated_area_ha} ha)`,
              'Độ sâu ngập trung bình': `${p.avg_water_depth_m} m`,
              'Độ sâu ngập cực đại': `${p.max_water_depth_m} m`,
              'Dân số chịu ảnh hưởng': `${p.affected_population?.toLocaleString()} người`,
              'Cảm biến': p.sensor,
              'Độ tin cậy': `${p.confidence_pct}%`,
            };
          }

          if (onSelectFeature) {
            onSelectFeature(title, info);
          }
        });

        m.on('mouseenter', layerId, () => {
          m.getCanvas().style.cursor = 'pointer';
        });
        m.on('mouseleave', layerId, () => {
          m.getCanvas().style.cursor = '';
        });
      });

      isInitializedRef.current = true;
    } catch (err) {
      console.warn('Lỗi khi nạp các lớp thủy văn chuyên sâu:', err);
    }
  }, [visibility, glofasDayOffset, onSelectFeature]);

  // Hàm chuyển đổi data GloFAS ngày t sang GeoJSON FeatureCollection
  const buildGlofasGeojson = (dayData: any): GeoJSON.FeatureCollection => {
    if (!dayData || !dayData.zones) {
      return { type: 'FeatureCollection', features: [] };
    }
    const features: GeoJSON.Feature[] = dayData.zones.map((z: any) => ({
      type: 'Feature',
      properties: {
        name: z.name,
        predicted_area_km2: z.predicted_area_km2,
        alert_level: dayData.alert_level,
        return_period: dayData.return_period_exceedance,
        lead_time: dayData.lead_time,
        date: dayData.date,
      },
      geometry: {
        type: 'Polygon',
        coordinates: z.coordinates,
      },
    }));
    return { type: 'FeatureCollection', features };
  };

  // 2. Đồng bộ hiển thị Visibility khi người dùng bật/tắt trên UI
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current) return;

    const setVis = (layerIds: string[], visible: boolean) => {
      const val = visible ? 'visible' : 'none';
      layerIds.forEach((id) => {
        if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', val);
      });
    };

    setVis([HYDRO_LAYER_IDS.RIVERS_GLOW, HYDRO_LAYER_IDS.RIVERS_LINE, HYDRO_LAYER_IDS.RIVERS_LABEL], visibility.showRivers);
    setVis([HYDRO_LAYER_IDS.BASINS_FILL, HYDRO_LAYER_IDS.BASINS_LINE, HYDRO_LAYER_IDS.BASINS_LABEL], visibility.showBasins);
    setVis([HYDRO_LAYER_IDS.OSM_DYKES, HYDRO_LAYER_IDS.OSM_POINTS, HYDRO_LAYER_IDS.OSM_POINTS_LABEL], visibility.showOsmInfra);
    setVis([HYDRO_LAYER_IDS.GEBCO_FILL, HYDRO_LAYER_IDS.GEBCO_LINE], visibility.showGebco);
    setVis([HYDRO_LAYER_IDS.SAR_FILL, HYDRO_LAYER_IDS.SAR_LINE], visibility.showSentinel1SAR);
    setVis([HYDRO_LAYER_IDS.GLOFAS_FILL, HYDRO_LAYER_IDS.GLOFAS_LINE], visibility.showGloFASForecast);
  }, [map, isMapLoaded, visibility]);

  // 3. Đồng bộ mô phỏng GloFAS khi trượt Time-slider T+1 đến T+10
  useEffect(() => {
    if (!map || !isMapLoaded || !isInitializedRef.current || !glofasTimelineDataRef.current) return;

    const source = map.getSource(HYDRO_LAYER_IDS.GLOFAS_SOURCE) as maplibregl.GeoJSONSource | undefined;
    if (source) {
      const dayData =
        glofasTimelineDataRef.current.timeline.find((t: any) => t.day === glofasDayOffset) ||
        glofasTimelineDataRef.current.timeline[0];
      const updatedGeojson = buildGlofasGeojson(dayData);
      source.setData(updatedGeojson);
    }
  }, [map, isMapLoaded, glofasDayOffset]);

  // 4. Khởi tạo khi map sẵn sàng
  useEffect(() => {
    if (!map || !isMapLoaded) return;

    if (map.isStyleLoaded()) {
      initHydroLayers(map);
    } else {
      map.once('style.load', () => initHydroLayers(map));
    }
  }, [map, isMapLoaded, initHydroLayers]);

  return null;
};


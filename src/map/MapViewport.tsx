/**
 * src/map/MapViewport.tsx
 * Tầng Hiển Thị 3D - Khởi Tạo MapLibre GL JS & WebGL Terrain 3D (< 200 dòng)
 * Tách biệt hoàn toàn khỏi logic nghiệp vụ, tích hợp các Map Controllers thuần túy
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import maplibregl, { Map as MapLibreMap, StyleSpecification } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useMapElevationHUD } from './hooks/useMapElevationHUD';
import { useMapNavigation, DEFAULT_CAMERA } from './hooks/useMapNavigation';
import { ElevationHUD } from '../components/map-hud/ElevationHUD';
import { CameraCluster } from '../components/map-hud/CameraCluster';
import { RiverLayersController } from './controllers/riverLayersController';
import { Symbol3DController } from './controllers/symbol3DController';
import { FloodHazardController } from './controllers/floodHazardController';
import { MAPLIBRE_SMOOTH_PERF_OPTIONS } from './controllers/basemapController';

export interface MapViewportProps {
  children?: React.ReactNode;
  targetCoordinates?: { coords: [number, number]; name?: string } | null;
  onMapReady?: (map: MapLibreMap) => void;
}

export const MapViewport: React.FC<MapViewportProps> = ({
  children,
  targetCoordinates,
  onMapReady,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const [isMapLoaded, setIsMapLoaded] = useState(false);

  const { is3DMode, currentPitch, currentBearing, currentZoom, flyTo, resetNorth, toggle2D3D, zoomIn, zoomOut } =
    useMapNavigation(mapRef.current, isMapLoaded);

  const { cursorCoords, cursorElevation, fps, showElevationHUD, setShowElevationHUD } =
    useMapElevationHUD(mapRef.current, isMapLoaded);

  // Tạo Map Style Vệ Tinh ESRI kết hợp DEM Terrarium 3D
  const createMapStyle = useCallback((): StyleSpecification => ({
    version: 8,
    glyphs: 'https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf',
    sources: {
      'basemap-source': {
        type: 'raster',
        tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
        tileSize: 256,
        maxzoom: 19,
        attribution: '© Esri, Maxar',
      },
      'terrain-source': {
        type: 'raster-dem',
        tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'],
        tileSize: 256,
        maxzoom: 15,
        encoding: 'terrarium',
      },
    },
    layers: [
      {
        id: 'basemap-layer',
        type: 'raster',
        source: 'basemap-source',
        minzoom: 0,
        maxzoom: 20,
        paint: {
          'raster-saturation': 0.28,
          'raster-contrast': 0.12,
        },
      },
    ],
    terrain: { source: 'terrain-source', exaggeration: 1.5 },
  }), []);

  // Khởi tạo MapLibre một lần duy nhất
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: createMapStyle(),
      center: DEFAULT_CAMERA.CENTER,
      zoom: DEFAULT_CAMERA.ZOOM,
      pitch: DEFAULT_CAMERA.PITCH,
      bearing: DEFAULT_CAMERA.BEARING,
      ...MAPLIBRE_SMOOTH_PERF_OPTIONS,
      pixelRatio: typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1,
      canvasContextAttributes: { antialias: true, preserveDrawingBuffer: true },
    });

    mapRef.current = map;

    map.once('load', async () => {
      setIsMapLoaded(true);
      onMapReady?.(map);

      // Khởi tạo các Map Controllers thuần túy
      await RiverLayersController.setupRiverLayers(map);
      await Symbol3DController.setup3DSymbolLayers(map, null);
      await FloodHazardController.setupFloodHazardLayers(map);
    });

    return () => {
      RiverLayersController.cleanupRiverLayers(map);
      Symbol3DController.cleanup3DSymbolLayers(map);
      FloodHazardController.cleanupFloodHazardLayers(map);
      map.remove();
      mapRef.current = null;
    };
  }, [createMapStyle, onMapReady]);

  // Phản ứng khi targetCoordinates từ ngoài truyền vào (bay 3D)
  useEffect(() => {
    if (targetCoordinates && mapRef.current) {
      flyTo(targetCoordinates.coords, 12.8, 70, -25);
    }
  }, [targetCoordinates, flyTo]);

  return (
    <div className="relative w-full h-full overflow-hidden select-none bg-slate-950">
      {/* Container WebGL Canvas */}
      <div ref={containerRef} id="map-container" className="w-full h-full" />

      {/* Cụm Điều Khiển Camera Tác Chiến */}
      <CameraCluster
        currentBearing={currentBearing}
        currentPitch={currentPitch}
        currentZoom={currentZoom}
        is3DMode={is3DMode}
        onResetNorth={resetNorth}
        onToggle2D3D={toggle2D3D}
        onPitchChange={(p) => mapRef.current?.easeTo({ pitch: p, duration: 600 })}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
      />

      {/* Thanh HUD Cao Độ DEM & Tọa Độ */}
      <ElevationHUD
        cursorCoords={cursorCoords}
        cursorElevation={cursorElevation}
        fps={fps}
        currentZoom={currentZoom}
        currentPitch={currentPitch}
        showHUD={showElevationHUD}
        onToggleHUD={setShowElevationHUD}
      />

      {/* Lớp phủ phụ trợ (Modals, Panels, Toolbars) */}
      {children}
    </div>
  );
};

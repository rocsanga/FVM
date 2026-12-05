/**
 * src/store/useAppStore.ts
 * Bộ Quản Lý Trạng Thái Tập Trung (State Store) FVM 3D
 * Cầu nối dữ liệu một chiều giữa Tầng Dữ Liệu, Tầng Mô Hình và Tầng Giao Diện
 */

import { useState, useEffect } from 'react';
import type { ElevationLookupResult } from '../data/repositories/DemRepository';
import type { ReservoirTelemetry } from '../data/repositories/HydrologyRepository';
import type { BasemapMode } from '../map/controllers/basemapController';
import type {
  InspectionRadiusMeters,
  NearbyFloodSummary,
  PointWeatherWindSummary,
  UserLocationConsent,
  UserLocationPoint,
  UserLocationStatus,
} from '../types/location.types';

export interface AppState {
  // Navigation & Tabs
  activeTab: 'map3d' | 'hydrology';
  
  // Camera & 3D Viewport State
  cameraCenter: [number, number];
  cameraZoom: number;
  cameraPitch: number;
  cameraBearing: number;
  is3DMode: boolean;
  terrainExaggeration: number;
  basemapMode: BasemapMode;
  naturalWaterMode: boolean;
  
  // Tool & Layer Toggles
  activeTool: string | null;
  showElevationHUD: boolean;
  showSymbolsLayer: boolean;
  showAnchorStems: boolean;
  showFloodHazardLayer: boolean;
  showSatelliteCompare: boolean;
  showStreamflowVectors: boolean;
  showRainfallGrid: boolean;
  showCriticalInfra: boolean;
  
  // Selections
  selectedStationId: string | null;
  selectedReservoirId: string | null;
  selectedReservoir: ReservoirTelemetry | null;
  
  // Simulation & Timeline
  timelineHour: number;
  isTimelinePlaying: boolean;
  timelineSpeed: 1 | 2 | 5;
  floodScenario: 'all' | 'RP10' | 'RP50' | 'RP100';
  isSimulatingFlood: boolean;
  whatIfScenario: {
    rainfallMultiplier: number;
    reservoirAdjustments: Record<string, number>;
    externalBias_m: number;
    hasFlood?: boolean;
  };
  
  // Modals
  activeModal: string | null;
  
  // Live Cursor & Performance HUD State
  cursorCoords: { lon: number; lat: number } | null;
  cursorElevation: ElevationLookupResult | null;
  fps: number;

  // User Location, Consent, Proximity Flood & Point Weather State
  userLocationConsent: UserLocationConsent;
  userLocation: UserLocationPoint | null;
  userLocationStatus: UserLocationStatus;
  userLocationError: string | null;
  userInspectionRadiusM: InspectionRadiusMeters;
  userFloodSummary: NearbyFloodSummary | null;
  userPointWeather: PointWeatherWindSummary | null;
  showUserLocationDot: boolean;
  isPinningUserLocation: boolean;
}

const initialState: AppState = {
  activeTab: 'map3d',
  cameraCenter: [108.99, 12.00],
  cameraZoom: 8.6,
  cameraPitch: 62,
  cameraBearing: -15,
  is3DMode: true,
  terrainExaggeration: 1.5,
  basemapMode: 'satellite',
  naturalWaterMode: true,
  activeTool: null,
  showElevationHUD: true,
  showSymbolsLayer: true,
  showAnchorStems: true,
  showFloodHazardLayer: false,
  showSatelliteCompare: false,
  showStreamflowVectors: true,
  showRainfallGrid: false,
  showCriticalInfra: true,
  selectedStationId: null,
  selectedReservoirId: null,
  selectedReservoir: null,
  timelineHour: 0,
  isTimelinePlaying: false,
  timelineSpeed: 1,
  floodScenario: 'all',
  isSimulatingFlood: false,
  whatIfScenario: {
    rainfallMultiplier: 1.0,
    reservoirAdjustments: {},
    externalBias_m: 0.0,
    hasFlood: false,
  },
  activeModal: null,
  cursorCoords: null,
  cursorElevation: null,
  fps: 60,
  userLocationConsent: 'pending',
  userLocation: null,
  userLocationStatus: 'idle',
  userLocationError: null,
  userInspectionRadiusM: 1000,
  userFloodSummary: null,
  userPointWeather: null,
  showUserLocationDot: true,
  isPinningUserLocation: false,
};

let globalState = { ...initialState };
const listeners = new Set<(state: AppState) => void>();

export const appStore = {
  getState: (): AppState => globalState,
  
  setState: (partial: Partial<AppState>): void => {
    globalState = { ...globalState, ...partial };
    listeners.forEach((listener) => listener(globalState));
  },
  
  reset: (): void => {
    globalState = { ...initialState };
    listeners.forEach((listener) => listener(globalState));
  },
  
  subscribe: (listener: (state: AppState) => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  
  // Action Helpers
  setActiveTab: (tab: 'map3d' | 'hydrology') => appStore.setState({ activeTab: tab }),
  setActiveTool: (tool: string | null) => appStore.setState({ activeTool: tool }),
  setTimelineHour: (hour: number) => appStore.setState({ timelineHour: hour }),
  setTimelinePlaying: (playing: boolean) => appStore.setState({ isTimelinePlaying: playing }),
  setTimelineSpeed: (speed: 1 | 2 | 5) => appStore.setState({ timelineSpeed: speed }),
  setFloodScenario: (scenario: 'all' | 'RP10' | 'RP50' | 'RP100') => appStore.setState({ floodScenario: scenario }),
  setWhatIfScenario: (whatIfScenario: AppState['whatIfScenario']) => appStore.setState({ whatIfScenario }),
  setTerrainExaggeration: (exaggeration: number) => appStore.setState({ terrainExaggeration: exaggeration }),
  setBasemapMode: (basemapMode: BasemapMode) => appStore.setState({ basemapMode }),
  setNaturalWaterMode: (naturalWaterMode: boolean) => appStore.setState({ naturalWaterMode }),
  set3DMode: (is3D: boolean) => appStore.setState({ is3DMode: is3D }),
  setShowElevationHUD: (show: boolean) => appStore.setState({ showElevationHUD: show }),
  setCursorData: (coords: { lon: number; lat: number } | null, elevation: ElevationLookupResult | null) => {
    appStore.setState({ cursorCoords: coords, cursorElevation: elevation });
  },
  setFps: (fps: number) => appStore.setState({ fps }),
  setSelectedReservoir: (reservoir: ReservoirTelemetry | null) => {
    appStore.setState({
      selectedReservoir: reservoir,
      selectedReservoirId: reservoir?.id || null,
    });
  },
  setUserLocationConsent: (userLocationConsent: UserLocationConsent) => {
    appStore.setState({ userLocationConsent });
  },
  setUserLocation: (userLocation: UserLocationPoint | null, status: UserLocationStatus = userLocation ? 'ready' : 'idle', error: string | null = null) => {
    appStore.setState({ userLocation, userLocationStatus: status, userLocationError: error });
  },
  setUserLocationStatus: (userLocationStatus: UserLocationStatus, userLocationError: string | null = null) => {
    appStore.setState({ userLocationStatus, userLocationError });
  },
  setUserInspectionRadiusM: (userInspectionRadiusM: InspectionRadiusMeters) => {
    appStore.setState({ userInspectionRadiusM });
  },
  setUserFloodSummary: (userFloodSummary: NearbyFloodSummary | null) => {
    appStore.setState({ userFloodSummary });
  },
  setUserPointWeather: (userPointWeather: PointWeatherWindSummary | null) => {
    appStore.setState({ userPointWeather });
  },
  setShowUserLocationDot: (showUserLocationDot: boolean) => {
    appStore.setState({ showUserLocationDot });
  },
  setPinningUserLocation: (isPinningUserLocation: boolean) => {
    appStore.setState({ isPinningUserLocation });
  },
};

export function useAppStore<T = AppState>(selector?: (state: AppState) => T): T {
  const [state, setState] = useState(() => (selector ? selector(globalState) : (globalState as unknown as T)));

  useEffect(() => {
    const unsubscribe = appStore.subscribe((newState) => {
      const nextValue = selector ? selector(newState) : (newState as unknown as T);
      setState(nextValue);
    });
    return unsubscribe;
  }, [selector]);

  return state;
}

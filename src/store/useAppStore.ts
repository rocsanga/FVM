/**
 * src/store/useAppStore.ts
 * Bộ Quản Lý Trạng Thái Tập Trung (State Store) FVM 3D
 * Cầu nối dữ liệu một chiều chuẩn React 19 `useSyncExternalStore` giữa Tầng Dữ Liệu, Tầng Mô Hình và Tầng Giao Diện
 */

import { useRef, useSyncExternalStore } from 'react';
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

export type AppNavigationTab = 'map3d' | 'hydrology' | 'river_studio' | 'urban_flood_3d';

export interface LiveWarningSnapshot {
  overall_level: number;
  overall_label: string;
  overall_color: string;
  updated_at_utc?: string;
  updated_at_vn: string;
  cadence_hours?: number;
  is_stale?: boolean;
  stale_reason?: string | null;
  ml3_engine?: string;
}

export interface AppState {
  // Navigation & Tabs
  activeTab: AppNavigationTab;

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
  planarHandOverlayVisible: boolean;

  // Selections
  selectedStationId: string | null;
  selectedReservoirId: string | null;
  selectedReservoir: ReservoirTelemetry | null;

  // Live Warnings & Cross-Module Sync Signals (thay thế window CustomEvent)
  liveWarning: LiveWarningSnapshot | null;
  openLiveWarningsSeq: number;
  riverSyncSeq: number;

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
  cameraCenter: [108.99, 12.0],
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
  planarHandOverlayVisible: false,
  selectedStationId: null,
  selectedReservoirId: null,
  selectedReservoir: null,
  liveWarning: null,
  openLiveWarningsSeq: 0,
  riverSyncSeq: 0,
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

let globalState: AppState = { ...initialState };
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
  setActiveTab: (tab: AppNavigationTab) => appStore.setState({ activeTab: tab }),
  setActiveTool: (tool: string | null) => appStore.setState({ activeTool: tool }),
  setTimelineHour: (hour: number) => appStore.setState({ timelineHour: hour }),
  setTimelinePlaying: (playing: boolean) => appStore.setState({ isTimelinePlaying: playing }),
  setTimelineSpeed: (speed: 1 | 2 | 5) => appStore.setState({ timelineSpeed: speed }),
  setFloodScenario: (scenario: 'all' | 'RP10' | 'RP50' | 'RP100') =>
    appStore.setState({ floodScenario: scenario }),
  setWhatIfScenario: (whatIfScenario: AppState['whatIfScenario']) =>
    appStore.setState({ whatIfScenario }),
  setTerrainExaggeration: (exaggeration: number) =>
    appStore.setState({ terrainExaggeration: exaggeration }),
  setBasemapMode: (basemapMode: BasemapMode) => appStore.setState({ basemapMode }),
  setNaturalWaterMode: (naturalWaterMode: boolean) => appStore.setState({ naturalWaterMode }),
  set3DMode: (is3D: boolean) => appStore.setState({ is3DMode: is3D }),
  setShowElevationHUD: (show: boolean) => appStore.setState({ showElevationHUD: show }),
  setPlanarHandOverlayVisible: (visible: boolean) =>
    appStore.setState({ planarHandOverlayVisible: visible }),
  setLiveWarning: (liveWarning: LiveWarningSnapshot | null) =>
    appStore.setState({ liveWarning }),
  requestOpenLiveWarnings: () =>
    appStore.setState({
      activeTab: 'map3d',
      openLiveWarningsSeq: globalState.openLiveWarningsSeq + 1,
    }),
  notifyRiverDataChanged: () =>
    appStore.setState({ riverSyncSeq: globalState.riverSyncSeq + 1 }),
  setCursorData: (
    coords: { lon: number; lat: number } | null,
    elevation: ElevationLookupResult | null
  ) => {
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
  setUserLocation: (
    userLocation: UserLocationPoint | null,
    status: UserLocationStatus = userLocation ? 'ready' : 'idle',
    error: string | null = null
  ) => {
    appStore.setState({ userLocation, userLocationStatus: status, userLocationError: error });
  },
  setUserLocationStatus: (
    userLocationStatus: UserLocationStatus,
    userLocationError: string | null = null
  ) => {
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
  const selectorRef = useRef(selector);
  selectorRef.current = selector;

  return useSyncExternalStore(
    appStore.subscribe,
    () => (selectorRef.current ? selectorRef.current(globalState) : (globalState as unknown as T)),
    () => (selectorRef.current ? selectorRef.current(initialState) : (initialState as unknown as T))
  );
}

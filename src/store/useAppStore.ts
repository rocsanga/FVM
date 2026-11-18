/**
 * src/store/useAppStore.ts
 * Bộ Quản Lý Trạng Thái Tập Trung (State Store) FVM 3D
 * Cầu nối dữ liệu một chiều giữa Tầng Dữ Liệu, Tầng Mô Hình và Tầng Giao Diện
 */

import { useState, useEffect } from 'react';

export interface AppState {
  activeTab: 'map' | 'dashboard';
  cameraCenter: [number, number];
  cameraZoom: number;
  cameraPitch: number;
  cameraBearing: number;
  selectedStationId: string | null;
  selectedReservoirId: string | null;
  timelineHour: number;
  floodScenario: 'base' | 'alarm3' | 'rp10' | 'rp50' | 'rp100';
  isSimulatingFlood: boolean;
  activeModal: string | null;
}

const initialState: AppState = {
  activeTab: 'map',
  cameraCenter: [109.05, 12.25],
  cameraZoom: 10.5,
  cameraPitch: 60,
  cameraBearing: -15,
  selectedStationId: null,
  selectedReservoirId: null,
  timelineHour: 0,
  floodScenario: 'rp50',
  isSimulatingFlood: false,
  activeModal: null,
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

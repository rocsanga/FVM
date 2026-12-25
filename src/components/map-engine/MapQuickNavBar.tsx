/**
 * src/components/map-engine/MapQuickNavBar.tsx
 * Thanh tìm kiếm thông minh & chip điều hướng nhanh khu vực trọng điểm Khánh Hòa
 */

import React from 'react';
import { SmartSearchBar } from '../SmartSearchBar';
import { DEFAULT_CAMERA } from '../../map/hooks/useMapNavigation';
import { ENABLE_USER_LOCATION_FEATURE, type UserLocationConsent } from '../../types/location.types';

export interface MapQuickNavBarProps {
  hiddenOnMobile: boolean;
  userLocationConsent: UserLocationConsent;
  isUserInspectorOpen: boolean;
  onLocateUser: () => void;
  onSelectSearchLocation: (coords: [number, number], zoom?: number, pitch?: number) => void;
  onSearchOpenChange: (open: boolean) => void;
  onFlyTo: (coords: [number, number], zoom: number, pitch: number, bearing: number) => void;
}

const REGION_CHIPS: ReadonlyArray<{
  label: string;
  coords: [number, number];
  zoom: number;
  pitch: number;
}> = [
  { label: '🌐 Toàn cảnh', coords: DEFAULT_CAMERA.CENTER, zoom: DEFAULT_CAMERA.ZOOM, pitch: DEFAULT_CAMERA.PITCH },
  { label: 'Nha Trang', coords: [109.1967, 12.2388], zoom: 12.8, pitch: 58 },
  { label: 'Ninh Hòa', coords: [109.1306, 12.4961], zoom: 12.5, pitch: 55 },
  { label: 'Diên Khánh', coords: [109.0944, 12.2611], zoom: 12.5, pitch: 60 },
  { label: 'Cam Ranh', coords: [109.1417, 11.9167], zoom: 12.8, pitch: 55 },
  { label: 'Phan Rang', coords: [108.995, 11.565], zoom: 13.0, pitch: 56 },
];

export const MapQuickNavBar: React.FC<MapQuickNavBarProps> = React.memo(({
  hiddenOnMobile,
  userLocationConsent,
  isUserInspectorOpen,
  onLocateUser,
  onSelectSearchLocation,
  onSearchOpenChange,
  onFlyTo,
}) => (
  <div
    className={`absolute top-3 sm:top-4 left-2.5 right-14 sm:left-4 sm:right-24 z-20 items-center gap-2 pointer-events-none ${
      hiddenOnMobile ? 'hidden sm:flex' : 'flex'
    }`}
  >
    <div className="pointer-events-auto w-full sm:w-auto">
      <SmartSearchBar
        onSelectLocation={onSelectSearchLocation}
        onOpenChange={onSearchOpenChange}
      />
    </div>

    <nav
      aria-label="Chuyển nhanh camera tới khu vực trọng điểm"
      className="hidden lg:flex items-center gap-1.5 overflow-x-auto py-0.5 pointer-events-auto"
    >
      {ENABLE_USER_LOCATION_FEATURE && userLocationConsent === 'accepted' && (
        <button
          type="button"
          onClick={onLocateUser}
          aria-pressed={isUserInspectorOpen}
          className={`px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-semibold transition shadow-sm whitespace-nowrap border ${
            isUserInspectorOpen
              ? 'bg-sky-600/80 text-white border-sky-400/60'
              : 'text-sky-300 border-sky-500/30 hover:text-white hover:border-sky-400/60 hover:bg-sky-900/60'
          }`}
          title="Bay tới gần vị trí của bạn & xem ngập lụt - mưa - gió"
        >
          📍 Vị trí của tôi
        </button>
      )}
      {REGION_CHIPS.map((chip) => (
        <button
          key={chip.label}
          type="button"
          onClick={() => onFlyTo(chip.coords, chip.zoom, chip.pitch, 0)}
          className="px-2.5 py-1.5 rounded-xl glass-panel text-[11px] font-medium text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 hover:bg-slate-900/90 transition shadow-sm whitespace-nowrap"
        >
          {chip.label}
        </button>
      ))}
    </nav>
  </div>
));

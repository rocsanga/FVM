import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { evaluateWarningStaleness, formatAgeVi } from '../utils/warningStaleness';
import { ModalDialog } from '../components/ui/ModalDialog';
import { RightToolstripDock } from '../components/RightToolstripDock';
import { SymbolsFilterPanel } from '../components/map-engine/SymbolsFilterPanel';
import { appStore, useAppStore } from '../store/useAppStore';
import { SATELLITE_PROVIDERS, getLocalGlyphsUrl } from '../map/controllers/basemapController';
import { UrbanZoneSelectorHub } from '../components/urban-flood/UrbanZoneSelectorHub';
import { HouseFloodInspectorCard } from '../components/urban-flood/HouseFloodInspectorCard';
import { UrbanWaterLevelPanel } from '../components/urban-flood/UrbanWaterLevelPanel';
import { UrbanBuildingsLoader } from '../data/loaders/urbanBuildingsLoader';
import {
  evaluateBuildingFlood,
  findNearestBuildingToPoint,
  findNearestEvacuationShelters,
  searchBuildingsInZone,
  summarizeZoneFloodImpact,
} from '../services/urbanBuildingFloodService';
import type { EvacuationShelterOption, UrbanZoneMetadata } from '../types/urbanFlood.types';

describe('Warning Staleness Detection (Client-Side Freshness)', () => {
  it('marks recent warning within 2x cadence as fresh', () => {
    const now = Date.parse('2026-12-25T10:00:00Z');
    const res = evaluateWarningStaleness(
      {
        updated_at_utc: '2026-12-25T08:00:00Z',
        cadence_hours: 3,
        is_stale: false,
      },
      now
    );
    expect(res.isStale).toBe(false);
    expect(res.isClientStale).toBe(false);
    expect(res.ageHours).toBeCloseTo(2, 2);
  });

  it('detects stale warning when timestamp exceeds 2x cadence even if backend flag is false', () => {
    const now = Date.parse('2026-12-25T10:00:00Z');
    const res = evaluateWarningStaleness(
      {
        updated_at_utc: '2026-12-21T13:33:38Z',
        cadence_hours: 3,
        is_stale: false,
      },
      now
    );
    expect(res.isStale).toBe(true);
    expect(res.isClientStale).toBe(true);
    expect(res.ageLabelVi).toContain('ngày');
    expect(res.reasonVi).toContain('vượt quá ngưỡng 6 giờ');
  });

  it('formats Vietnamese elapsed age clearly', () => {
    expect(formatAgeVi(0.5)).toBe('30 phút trước');
    expect(formatAgeVi(5)).toBe('5 giờ trước');
    expect(formatAgeVi(50)).toBe('2 ngày 2 giờ trước');
  });
});

describe('ModalDialog Accessibility (WCAG 2.1 AA)', () => {
  it('renders with role="dialog", aria-modal="true" and closes on Escape', () => {
    const onClose = vi.fn();
    render(
      <ModalDialog isOpen={true} onClose={onClose} ariaLabel="Hộp thoại kiểm thử">
        <button type="button">Nút bên trong</button>
      </ModalDialog>
    );

    const dialog = screen.getByRole('dialog', { name: 'Hộp thoại kiểm thử' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('does not render when closed', () => {
    render(
      <ModalDialog isOpen={false} onClose={() => {}} ariaLabel="Hộp thoại đóng">
        <span>Nội dung</span>
      </ModalDialog>
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('RightToolstripDock UX & Accessibility', () => {
  it('provides accessible aria-labels on all tool buttons and removes internal dev jargon badges', () => {
    const onToggleTool = vi.fn();
    const { container } = render(
      <RightToolstripDock
        activeTool={null}
        onToggleTool={onToggleTool}
        showHUD={true}
        onToggleHUD={() => {}}
        basemapType="satellite"
        onChangeBasemap={() => {}}
      />
    );

    const buttons = screen.getAllByRole('button');
    expect(buttons.length).toBeGreaterThanOrEqual(8);
    for (const btn of buttons) {
      expect(btn.getAttribute('aria-label')).toBeTruthy();
    }
    expect(container.textContent).not.toContain('GĐ E');
    expect(container.textContent).not.toContain('Lũ LS');

    const geoAiBtn = screen.getByRole('button', { name: /GeoAI/i });
    fireEvent.click(geoAiBtn);
    expect(onToggleTool).toHaveBeenCalledWith('geoai');
  });
});

describe('SymbolsFilterPanel Accessible Switches', () => {
  it('exposes role="switch" and toggles aria-checked state', () => {
    const onToggleSymbols = vi.fn();
    const onToggleStems = vi.fn();
    const onRegionChange = vi.fn();
    render(
      <SymbolsFilterPanel
        showSymbolsLayer={true}
        onToggleSymbolsLayer={onToggleSymbols}
        showAnchorStems={false}
        onToggleAnchorStems={onToggleStems}
        symbolRegionFilter="all"
        onChangeRegionFilter={onRegionChange}
        hydroGeojson={null}
        onClose={() => {}}
      />
    );

    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(2);
    expect(switches[0]).toHaveAttribute('aria-checked', 'true');
    expect(switches[1]).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(switches[0]);
    expect(onToggleSymbols).toHaveBeenCalledTimes(1);
  });
});

describe('Centralized useAppStore Reactivity', () => {
  beforeEach(() => {
    appStore.reset();
  });

  it('reactively updates components subscribed via useAppStore', () => {
    function StoreConsumer() {
      const tab = useAppStore((s) => s.activeTab);
      const planarVisible = useAppStore((s) => s.planarHandOverlayVisible);
      const warningSeq = useAppStore((s) => s.openLiveWarningsSeq);
      return (
        <div>
          <span data-testid="tab">{tab}</span>
          <span data-testid="planar">{String(planarVisible)}</span>
          <span data-testid="seq">{warningSeq}</span>
        </div>
      );
    }

    render(<StoreConsumer />);
    expect(screen.getByTestId('tab').textContent).toBe('map3d');
    expect(screen.getByTestId('planar').textContent).toBe('false');

    act(() => {
      appStore.setActiveTab('hydrology');
      appStore.setPlanarHandOverlayVisible(true);
      appStore.requestOpenLiveWarnings();
    });

    expect(screen.getByTestId('tab').textContent).toBe('map3d');
    expect(screen.getByTestId('planar').textContent).toBe('true');
    expect(screen.getByTestId('seq').textContent).toBe('1');
  });
});

describe('Basemap TOS Compliance & Self-Hosted Glyphs', () => {
  it('excludes non-compliant mt*.google.com endpoints and uses self-hosted local font glyphs', () => {
    expect(SATELLITE_PROVIDERS.length).toBeGreaterThanOrEqual(4);
    for (const provider of SATELLITE_PROVIDERS) {
      expect(provider.tileUrl).not.toMatch(/mt\d\.google\.com/i);
    }
    expect(getLocalGlyphsUrl()).toContain('/fonts/{fontstack}/{range}.pbf');
    expect(getLocalGlyphsUrl()).not.toContain('demotiles.maplibre.org');
  });
});

describe('Urban Building 3D Flood Viewer (Standalone Feature - Phases 1-3)', () => {
  const sampleZones: UrbanZoneMetadata[] = [
    {
      id: 'nha_trang',
      name: 'Nha Trang',
      subtitle: 'Hạ lưu Sông Cái',
      provinceArea: 'Khánh Hòa',
      wardsSummary: 'Phường Nha Trang, Tây Nha Trang',
      riverSystem: 'Sông Cái Nha Trang',
      floodProfileVi: 'Ngập hạ lưu ven sông.',
      center: [109.1805, 12.2445],
      bounds: [109.152, 12.22, 109.205, 12.268],
      defaultZoom: 16,
      defaultPitch: 60,
      defaultBearing: -20,
      baseElevationM: 1,
      minGroundElevM: 0.3,
      maxGroundElevM: 20,
      maxSliderWaterElevM: 10,
      buildingCount: 1501,
      dataFile: '/data/urban_buildings/nha_trang.buildings.geojson.gz',
      fileSizeKb: 74,
      status: 'ready',
      dataSource: 'OpenStreetMap + FABDEM',
      scenarios: [],
    },
    {
      id: 'ninh_hoa',
      name: 'Ninh Hòa',
      subtitle: 'Hạ lưu Sông Dinh',
      provinceArea: 'Khánh Hòa',
      wardsSummary: 'Phường Ninh Hòa',
      riverSystem: 'Sông Dinh',
      floodProfileVi: 'Ngập dọc hai bờ sông Dinh.',
      center: [109.129, 12.4955],
      bounds: [109.098, 12.468, 109.162, 12.522],
      defaultZoom: 15.8,
      defaultPitch: 60,
      defaultBearing: -12,
      baseElevationM: 4,
      minGroundElevM: 2,
      maxGroundElevM: 22,
      maxSliderWaterElevM: 11,
      buildingCount: 146,
      dataFile: '/data/urban_buildings/ninh_hoa.buildings.geojson.gz',
      fileSizeKb: 7.8,
      status: 'ready',
      dataSource: 'OpenStreetMap + FABDEM',
      scenarios: [],
    },
  ];

  beforeEach(() => {
    appStore.reset();
  });

  it('supports switching to standalone urban_flood_3d tab in appStore', () => {
    appStore.setActiveTab('urban_flood_3d');
    expect(appStore.getState().activeTab).toBe('urban_flood_3d');
  });

  it('renders UrbanZoneSelectorHub and triggers onSelectZone when user picks a zone', () => {
    const onSelect = vi.fn();
    render(
      <UrbanZoneSelectorHub
        zones={sampleZones}
        loadingManifest={false}
        manifestError={null}
        onSelectZone={onSelect}
        onRetryLoadManifest={() => {}}
      />
    );

    expect(screen.getByText('Nha Trang')).toBeInTheDocument();
    expect(screen.getByText('Ninh Hòa')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Ninh Hòa/i }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(sampleZones[1]);
  });

  it('finds nearest ready zone correctly by coordinates', () => {
    const nearNinhHoa = UrbanBuildingsLoader.findNearestReadyZone(109.13, 12.5, sampleZones);
    expect(nearNinhHoa?.id).toBe('ninh_hoa');
    const nearNhaTrang = UrbanBuildingsLoader.findNearestReadyZone(109.19, 12.24, sampleZones);
    expect(nearNhaTrang?.id).toBe('nha_trang');
  });

  it('evaluates building flood depth and zone summary accurately', () => {
    const evalRes = evaluateBuildingFlood(
      {
        id: 'b1',
        name: 'Nhà mẫu',
        category: 'house',
        levels: 2,
        height_m: 7.5,
        ground_elev_m: 2.0,
        hand_m: 1.0,
        area_m2: 90,
      },
      3.5,
      { floorRaiseCm: 30 }
    );

    expect(evalRes.depthOutsideM).toBeCloseTo(1.5, 2);
    expect(evalRes.depthInsideHouseM).toBeCloseTo(1.2, 2);
    expect(evalRes.severity).toBe('ground_floor');

    const summary = summarizeZoneFloodImpact(
      {
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            properties: {
              id: 'b1',
              category: 'house',
              levels: 1,
              height_m: 4.2,
              ground_elev_m: 2.0,
              hand_m: 1,
              area_m2: 60,
            },
            geometry: { type: 'Polygon', coordinates: [[[0, 0], [0, 1], [1, 1], [0, 0]]] },
          },
          {
            type: 'Feature',
            properties: {
              id: 'b2',
              category: 'house',
              levels: 2,
              height_m: 7.5,
              ground_elev_m: 6.0,
              hand_m: 4,
              area_m2: 80,
            },
            geometry: { type: 'Polygon', coordinates: [[[0, 0], [0, 1], [1, 1], [0, 0]]] },
          },
        ],
      },
      3.5
    );
    expect(summary.totalBuildings).toBe(2);
    expect(summary.safeCount).toBe(1);
    expect(summary.deepFirstFloorCount).toBe(1);
    expect(summary.floodedCount).toBe(1);
  });

  it('searches buildings accent-insensitively and finds nearest building & evacuation shelters', () => {
    const fc = {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {
            id: 'nt_1',
            name: 'Trường Tiểu Học Vĩnh Ngọc',
            category: 'school' as const,
            levels: 3,
            height_m: 11,
            ground_elev_m: 2.2,
            hand_m: 0.9,
            area_m2: 420,
          },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [[[109.165, 12.26], [109.166, 12.26], [109.166, 12.261], [109.165, 12.26]]],
          },
        },
        {
          type: 'Feature' as const,
          properties: {
            id: 'nt_2',
            name: 'Bệnh viện Đa khoa Khánh Hòa',
            category: 'hospital' as const,
            levels: 5,
            height_m: 18,
            ground_elev_m: 4.5,
            hand_m: 3.0,
            area_m2: 1200,
          },
          geometry: {
            type: 'Polygon' as const,
            coordinates: [[[109.192, 12.248], [109.193, 12.248], [109.193, 12.249], [109.192, 12.248]]],
          },
        },
      ],
    };

    const hits = searchBuildingsInZone(fc, 'vinh ngoc');
    expect(hits).toHaveLength(1);
    expect(hits[0].feature.properties.id).toBe('nt_1');

    const nearestBld = findNearestBuildingToPoint(fc, 109.1652, 12.2602, 300);
    expect(nearestBld?.feature.properties.id).toBe('nt_1');

    const shelters: EvacuationShelterOption[] = [
      {
        id: 's1',
        name: 'ĐH Nha Trang',
        address: 'Nguyễn Đình Chiểu',
        district: 'Nha Trang',
        safeElevationM: 42,
        capacityPeople: 4500,
        coords: [109.2008, 12.2682],
      },
      {
        id: 's2',
        name: 'UBND Diên Khánh',
        address: 'TT Diên Khánh',
        district: 'Diên Khánh',
        safeElevationM: 24.5,
        capacityPeople: 2200,
        coords: [109.0952, 12.2584],
      },
    ];
    const nearestShelters = findNearestEvacuationShelters(109.19, 12.25, shelters, 2);
    expect(nearestShelters[0].id).toBe('s1');
    expect((nearestShelters[0].distanceMeters ?? 999999) < (nearestShelters[1].distanceMeters ?? 0)).toBe(true);
  });

  it('renders HouseFloodInspectorCard with SVG cross-section and interactive floor calibration', () => {
    const onChangeAdj = vi.fn();
    const onFlyShelter = vi.fn();
    const bld = {
      id: 'h1',
      name: 'Nhà anh Minh',
      category: 'house' as const,
      levels: 2,
      height_m: 7.5,
      ground_elev_m: 2.0,
      hand_m: 0.8,
      area_m2: 85,
    };
    const evalRes = evaluateBuildingFlood(bld, 3.1, { floorRaiseCm: 30 });

    render(
      <HouseFloodInspectorCard
        building={bld}
        evaluation={evalRes}
        adjustment={{ floorRaiseCm: 30 }}
        onChangeAdjustment={onChangeAdj}
        onResetAdjustment={() => {}}
        nearestShelters={[
          {
            id: 's1',
            name: 'ĐH Nha Trang',
            address: '02 Nguyễn Đình Chiểu',
            district: 'Nha Trang',
            safeElevationM: 42,
            capacityPeople: 4500,
            coords: [109.2008, 12.2682],
            distanceMeters: 1850,
          },
        ]}
        onFlyToShelter={onFlyShelter}
        onClose={() => {}}
      />
    );

    expect(screen.getByText('Nhà anh Minh')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /Mặt cắt nhà 2 tầng/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Tăng số tầng nhà/i }));
    expect(onChangeAdj).toHaveBeenCalledWith({ floorRaiseCm: 30, customLevels: 3 });

    fireEvent.click(screen.getByRole('button', { name: /Xem/i }));
    expect(onFlyShelter).toHaveBeenCalledTimes(1);
  });

  it('renders UrbanWaterLevelPanel with Play/Pause toggle and reset action', () => {
    const onTogglePlay = vi.fn();
    const onResetDry = vi.fn();
    render(
      <UrbanWaterLevelPanel
        zone={sampleZones[0]}
        waterElevationM={3.5}
        onChangeWaterElevation={() => {}}
        isPlaying={false}
        onTogglePlay={onTogglePlay}
        onResetDry={onResetDry}
        summary={{
          totalBuildings: 100,
          safeCount: 60,
          yardCount: 15,
          groundFloorCount: 15,
          deepFirstFloorCount: 7,
          roofCriticalCount: 3,
          floodedCount: 40,
          maxDepthM: 2.9,
        }}
        hydroSyncWseM={4.1}
        onApplyHydroSync={() => {}}
        collapsedOnMobile={false}
        onToggleCollapsedOnMobile={() => {}}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Chạy mô phỏng nước dâng dần/i }));
    expect(onTogglePlay).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Đặt lại mực nước về mức khô ráo/i }));
    expect(onResetDry).toHaveBeenCalledTimes(1);
  });
});

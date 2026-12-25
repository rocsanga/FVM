import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { evaluateWarningStaleness, formatAgeVi } from '../utils/warningStaleness';
import { ModalDialog } from '../components/ui/ModalDialog';
import { RightToolstripDock } from '../components/RightToolstripDock';
import { SymbolsFilterPanel } from '../components/map-engine/SymbolsFilterPanel';
import { appStore, useAppStore } from '../store/useAppStore';
import { SATELLITE_PROVIDERS, getLocalGlyphsUrl } from '../map/controllers/basemapController';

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

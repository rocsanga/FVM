import React, { useEffect, useMemo, useState } from 'react';
import {
  CloudRainWind,
  Compass,
  Droplets,
  Eye,
  History,
  MapPin,
  Pause,
  Play,
  RotateCcw,
  Waves,
  X,
} from 'lucide-react';
import {
  HistoricalReplayEngine,
  type HistoricalFloodArea,
  type HistoricalFloodEvent,
} from '../models/simulation/historicalReplayEngine';
import {
  hydroFloodSpreadEngine,
  type FloodScenarioParams,
} from '../services/hydroFloodSpreadEngine';

export type HistoricalReplaySpeed = 0.5 | 1 | 2;

export interface HistoricalFloodReplayPanelProps {
  selectedEventId: string | null;
  timelineHour: number;
  isPlaying: boolean;
  playbackSpeed: HistoricalReplaySpeed;
  distinguishPluvialColor: boolean;
  onSelectEvent: (event: HistoricalFloodEvent) => void;
  onChangeHour: (hour: number) => void;
  onTogglePlay: () => void;
  onRestartEvent: () => void;
  onChangeSpeed: (speed: HistoricalReplaySpeed) => void;
  onToggleDistinguishColor: () => void;
  onFlyToArea: (area: HistoricalFloodArea) => void;
  onFlyOverview: () => void;
  onResetBaseline: () => void;
  onClose: () => void;
}

const MECHANISM_BADGE: Record<
  HistoricalFloodArea['mechanism'],
  { label: string; className: string }
> = {
  pluvial: {
    label: 'Mưa đọng trũng kín',
    className: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
  },
  river: {
    label: 'Tràn bờ sông',
    className: 'bg-cyan-500/20 text-cyan-200 border-cyan-400/40',
  },
  combined: {
    label: 'Tràn sông + Mưa đọng',
    className: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/40',
  },
};

export const HistoricalFloodReplayPanel: React.FC<HistoricalFloodReplayPanelProps> = ({
  selectedEventId,
  timelineHour,
  isPlaying,
  playbackSpeed,
  distinguishPluvialColor,
  onSelectEvent,
  onChangeHour,
  onTogglePlay,
  onRestartEvent,
  onChangeSpeed,
  onToggleDistinguishColor,
  onFlyToArea,
  onFlyOverview,
  onResetBaseline,
  onClose,
}) => {
  const [events, setEvents] = useState<HistoricalFloodEvent[]>(() => {
    const engine = HistoricalReplayEngine.getInstance();
    engine.initEmbeddedEvent();
    return engine.getAllEvents();
  });
  const [selectedAreaId, setSelectedAreaId] = useState<string | null>(null);
  const [rasterReady, setRasterReady] = useState<boolean>(() => hydroFloodSpreadEngine.isLoaded());

  useEffect(() => {
    let mounted = true;
    if (!hydroFloodSpreadEngine.isLoaded()) {
      hydroFloodSpreadEngine
        .ensureLoaded()
        .then(() => {
          if (mounted) setRasterReady(true);
        })
        .catch(() => {});
    }
    HistoricalReplayEngine.getInstance()
      .loadEvents()
      .then(() => {
        if (!mounted) return;
        const loaded = HistoricalReplayEngine.getInstance().getAllEvents();
        if (loaded.length > 0) setEvents(loaded);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const orderedEvents = useMemo(() => {
    const priority: Record<string, number> = {
      damrey_2017: 1,
      toraji_2018: 2,
      flood_2025: 3,
    };
    return [...events].sort((a, b) => (priority[a.id] ?? 99) - (priority[b.id] ?? 99));
  }, [events]);

  const activeEvent = useMemo(
    () => orderedEvents.find((e) => e.id === selectedEventId) ?? null,
    [orderedEvents, selectedEventId]
  );

  const curveState = useMemo(() => {
    if (!activeEvent) return null;
    return HistoricalReplayEngine.getInstance().getHydrologyCurvesAtHour(timelineHour, activeEvent.id);
  }, [activeEvent, timelineHour]);

  const activeScenario: FloodScenarioParams | null = useMemo(() => {
    if (!activeEvent) return null;
    return {
      hasFlood: true,
      pluvialPonding: true,
      historicalEventId: activeEvent.id,
      distinguishPluvialColor,
      rainfallMultiplier: 1.0,
    };
  }, [activeEvent, distinguishPluvialColor]);

  const liveStats = useMemo(() => {
    if (!activeScenario || !rasterReady || !hydroFloodSpreadEngine.isLoaded()) return null;
    return hydroFloodSpreadEngine.computeFieldStatsOnly(timelineHour, activeScenario);
  }, [activeScenario, rasterReady, timelineHour]);

  const areaMetrics = useMemo(() => {
    if (!activeEvent?.affectedAreas || !activeScenario || !rasterReady || !hydroFloodSpreadEngine.isLoaded()) {
      return new Map<string, { maxDepthM: number; floodedHa: number }>();
    }
    const map = new Map<string, { maxDepthM: number; floodedHa: number }>();
    for (const area of activeEvent.affectedAreas) {
      const scan = hydroFloodSpreadEngine.scanFloodAroundPoint(
        area.coordinates[0],
        area.coordinates[1],
        1000,
        timelineHour,
        activeScenario
      );
      map.set(area.id, {
        maxDepthM: scan.around.maxDepthM,
        floodedHa: scan.around.floodedAreaHa,
      });
    }
    return map;
  }, [activeEvent, activeScenario, timelineHour]);

  const phaseMeta = useMemo(() => {
    if (!curveState) {
      return {
        label: 'Chưa phát',
        badgeClass: 'bg-slate-800 text-slate-300 border-slate-700',
      };
    }
    switch (curveState.phase) {
      case 'rising':
        return {
          label: 'Mưa dồn • Lũ đang dâng chậm',
          badgeClass: 'bg-amber-500/20 text-amber-200 border-amber-400/50',
        };
      case 'peak':
        return {
          label: 'ĐẠT ĐỈNH LŨ LỊCH SỬ',
          badgeClass: 'bg-rose-500/25 text-rose-200 border-rose-400/60',
        };
      case 'receding':
        return {
          label: 'Ngừng mưa • Nước đang co rút',
          badgeClass: 'bg-sky-500/20 text-sky-200 border-sky-400/50',
        };
      default:
        return {
          label: timelineHour >= 72 ? 'Đã rút cạn hoàn toàn' : 'Trước mưa (Mực nước nền)',
          badgeClass: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40',
        };
    }
  }, [curveState, timelineHour]);

  const durationHours = activeEvent?.durationHours ?? 72;
  const peakHour = activeEvent?.peakHour ?? 30;
  const peakPct = Math.round((peakHour / durationHours) * 100);
  const currentPct = Math.min(100, Math.max(0, (timelineHour / durationHours) * 100));

  return (
    <div
      className="pointer-events-auto glass-panel p-3.5 rounded-2xl border border-cyan-500/35 space-y-3 w-full max-w-[22rem] sm:w-[21.5rem] max-h-[calc(100dvh-7.5rem)] overflow-y-auto shadow-2xl shadow-slate-950/80"
      style={{ background: 'rgba(6, 14, 28, 0.94)', backdropFilter: 'blur(18px)' }}
    >
      {/* Tiêu đề */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/90">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-cyan-950/90 border border-cyan-700/60">
            <History className="w-4 h-4 text-cyan-300" />
          </div>
          <div>
            <div className="text-xs font-bold text-white">Tái Hiện Lũ Lịch Sử 3D</div>
            <div className="text-[10px] text-slate-400">Tràn sông + Mưa đọng trũng kín</div>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          title="Đóng"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Bộ chọn 3 trận lũ lịch sử */}
      <div className="space-y-1.5">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Chọn Trận Lũ Lịch Sử
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {orderedEvents.map((ev) => {
            const isSelected = activeEvent?.id === ev.id;
            const yearLabel = ev.year ?? (ev.id.includes('2017') ? 2017 : ev.id.includes('2018') ? 2018 : 2025);
            const tag =
              ev.id === 'damrey_2017'
                ? 'Damrey'
                : ev.id === 'toraji_2018'
                  ? 'Đô thị NT'
                  : 'Kỷ lục';
            return (
              <button
                key={ev.id}
                onClick={() => {
                  setSelectedAreaId(null);
                  onSelectEvent(ev);
                }}
                className={`px-2 py-2 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-gradient-to-br from-cyan-600/35 to-blue-700/35 border-cyan-400 text-white shadow-md shadow-cyan-950/60'
                    : 'bg-slate-900/80 border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold leading-tight">Lũ {yearLabel}</div>
                <div className={`text-[10px] mt-0.5 truncate ${isSelected ? 'text-cyan-200' : 'text-slate-400'}`}>
                  {tag}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {!activeEvent ? (
        <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
          Nhấn chọn <span className="font-semibold text-cyan-300">Lũ 2017</span>,{' '}
          <span className="font-semibold text-rose-300">Lũ 2018</span> hoặc{' '}
          <span className="font-semibold text-amber-300">Lũ 2025</span> để xem nước lũ dâng chậm từ lòng sông và vùng trũng kín lên đỉnh rồi co rút lại sau mưa.
        </div>
      ) : (
        <>
          {/* Trạng thái diễn biến & Điều khiển Playback */}
          <div className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${phaseMeta.badgeClass}`}>
                {phaseMeta.label}
              </span>
              <span className="font-mono text-xs font-bold text-cyan-300">
                T+{timelineHour.toFixed(1)}h / {durationHours}h
              </span>
            </div>

            {/* Thanh tiến độ 3 pha có đánh dấu đỉnh lũ */}
            <div className="space-y-1">
              <div className="relative h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 via-rose-400 to-sky-400 transition-[width] duration-100"
                  style={{ width: `${currentPct}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-amber-300"
                  style={{ left: `${peakPct}%` }}
                  title={`Đỉnh lũ T+${peakHour}h`}
                />
              </div>
              <input
                type="range"
                min={0}
                max={durationHours}
                step={0.5}
                value={timelineHour}
                onChange={(e) => onChangeHour(parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5"
                aria-label="Thanh thời gian diễn biến lũ lịch sử"
              />
              <div className="flex justify-between text-[9px] text-slate-400 font-mono">
                <span>0h (Lên chậm)</span>
                <span className="text-amber-300">Đỉnh +{peakHour}h</span>
                <span>{durationHours}h (Rút cạn)</span>
              </div>
            </div>

            {/* Nút Play / Pause / Restart & Tốc độ chậm */}
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onTogglePlay}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition ${
                    isPlaying
                      ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50 hover:bg-amber-500/30'
                      : 'bg-cyan-600 text-white hover:bg-cyan-500 shadow-sm shadow-cyan-600/30'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Tạm dừng' : timelineHour >= durationHours ? 'Phát lại' : 'Phát tiếp'}</span>
                </button>
                <button
                  onClick={onRestartEvent}
                  className="p-1.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700 transition"
                  title="Phát lại từ 0h"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-[10px]">
                {([0.5, 1, 2] as const).map((spd) => (
                  <button
                    key={spd}
                    onClick={() => onChangeSpeed(spd)}
                    className={`px-1.5 py-0.5 rounded font-mono transition ${
                      playbackSpeed === spd
                        ? 'bg-cyan-600 text-white font-bold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                    title={spd === 0.5 ? 'Tốc độ chậm dễ quan sát' : `Tốc độ ${spd}x`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>

            {/* Thông số tức thời */}
            <div className="grid grid-cols-3 gap-1.5 pt-1 border-t border-slate-800/80 text-center">
              <div className="p-1.5 rounded-lg bg-slate-950/70 border border-slate-800/70">
                <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
                  <Waves className="w-2.5 h-2.5 text-cyan-400" />
                  Diện tích
                </div>
                <div className="text-[11px] font-bold font-mono text-cyan-200 mt-0.5">
                  {liveStats ? `${liveStats.floodedAreaHa.toLocaleString('vi-VN')} ha` : '---'}
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-slate-950/70 border border-slate-800/70">
                <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
                  <Droplets className="w-2.5 h-2.5 text-rose-400" />
                  Sâu tối đa
                </div>
                <div className="text-[11px] font-bold font-mono text-rose-200 mt-0.5">
                  {liveStats ? `${liveStats.maxDepth_m.toFixed(1)} m` : '---'}
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-slate-950/70 border border-slate-800/70">
                <div className="text-[9px] text-slate-400 flex items-center justify-center gap-1">
                  <CloudRainWind className="w-2.5 h-2.5 text-amber-400" />
                  Mưa NT
                </div>
                <div className="text-[11px] font-bold font-mono text-amber-200 mt-0.5">
                  {curveState ? `${curveState.nhaTrangRainMmh.toFixed(0)} mm/h` : '---'}
                </div>
              </div>
            </div>

            {curveState?.stepDescription && (
              <div className="text-[10px] text-slate-300 leading-snug bg-slate-950/60 px-2 py-1.5 rounded-lg border border-slate-800/70">
                {curveState.stepDescription}
              </div>
            )}
          </div>

          {/* Tùy chọn màu 2 cơ chế */}
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-slate-900/70 border border-slate-800/90">
            <div className="text-[10px] text-slate-300 space-y-0.5">
              <div className="font-semibold">Tách màu Trũng kín mưa đọng</div>
              <div className="flex items-center gap-2 text-[9px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" /> Tràn sông
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-400" /> Trũng mưa đọng
                </span>
              </div>
            </div>
            <button
              onClick={onToggleDistinguishColor}
              className={`relative w-9 h-5 rounded-full transition-colors shrink-0 ${
                distinguishPluvialColor ? 'bg-rose-500' : 'bg-slate-700'
              }`}
              title="Bật/tắt màu hồng-đỏ phân biệt vùng trũng kín mưa đọng"
            >
              <div
                className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  distinguishPluvialColor ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Danh sách khu vực ngập & Bay tới khoảng cao quan sát */}
          {activeEvent.affectedAreas && activeEvent.affectedAreas.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                  <Eye className="w-3 h-3 text-cyan-400" />
                  <span>Chọn Khu Vực Ngập Để Bay Quan Sát</span>
                </div>
                <button
                  onClick={() => {
                    setSelectedAreaId(null);
                    onFlyOverview();
                  }}
                  className="px-2 py-0.5 rounded-md bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 border border-slate-700 flex items-center gap-1 transition"
                  title="Bay ra toàn cảnh tỉnh Khánh Hòa"
                >
                  <Compass className="w-2.5 h-2.5" />
                  <span>Toàn tỉnh</span>
                </button>
              </div>

              <div className="space-y-1.5">
                {activeEvent.affectedAreas.map((area) => {
                  const badge = MECHANISM_BADGE[area.mechanism];
                  const metrics = areaMetrics.get(area.id);
                  const isFocused = selectedAreaId === area.id;
                  return (
                    <button
                      key={area.id}
                      onClick={() => {
                        setSelectedAreaId(area.id);
                        onFlyToArea(area);
                      }}
                      className={`w-full p-2 rounded-xl border text-left transition-all group ${
                        isFocused
                          ? 'bg-cyan-950/60 border-cyan-400/70 shadow-sm'
                          : 'bg-slate-900/75 border-slate-800 hover:border-cyan-500/50 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold text-slate-100 group-hover:text-cyan-200 flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-rose-400 shrink-0" />
                            <span className="truncate">{area.name}</span>
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
                            <span>{area.district}</span>
                            <span className={`px-1.5 py-0.2 rounded border text-[9px] ${badge.className}`}>
                              {badge.label}
                            </span>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-[11px] font-bold font-mono text-cyan-300">
                            {metrics && metrics.maxDepthM > 0 ? `${metrics.maxDepthM.toFixed(1)} m` : '0.0 m'}
                          </div>
                          <div className="text-[9px] text-slate-400 font-mono">
                            {metrics ? `${metrics.floodedHa.toFixed(0)} ha` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="text-[9px] text-slate-400 mt-1 leading-tight">
                        {area.observedPeakDepthNote}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {activeEvent.dataSourceNote && (
            <div className="text-[9px] text-slate-400 leading-relaxed pt-1 border-t border-slate-800/80">
              <span className="font-semibold text-slate-300">Nguồn dữ liệu: </span>
              {activeEvent.dataSourceNote}
            </div>
          )}

          <button
            onClick={() => {
              setSelectedAreaId(null);
              onResetBaseline();
            }}
            className="w-full py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-[11px] font-medium text-slate-300 hover:text-white border border-slate-700 transition"
          >
            Tắt tái hiện lũ (Về mực nước bình thường T0)
          </button>
        </>
      )}
    </div>
  );
};

export default HistoricalFloodReplayPanel;

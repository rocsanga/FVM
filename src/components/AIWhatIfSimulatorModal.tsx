/**
 * src/components/AIWhatIfSimulatorModal.tsx
 * Modal Giả Lập Kịch Bản Thiên Tai & Xả Lũ Thời Gian Thực "What-If" FVM 3D
 * Phân hệ Sa Bàn AI 4D (Giai đoạn 2)
 *
 * Tính năng chính:
 * 1. Thanh trượt Mưa giả định (50% .. 250%).
 * 2. Thanh trượt xả lũ 3 hồ chứa trọng yếu (Đá Bàn, Suối Dầu, Đa Nhim).
 * 3. Thanh trượt triều cường dâng cửa biển (0m .. 2.0m).
 * 4. Suy luận tức thời với aiFloodInferenceService (< 5ms).
 * 5. Bộ nút chọn nhanh kịch bản thiên tai định sẵn (Damrey 2017, Lũ 2010, Xả lũ khẩn cấp).
 */

import React, { useState, useMemo } from 'react';
import { ModalDialog } from './ui/ModalDialog';
import {
  X,
  Sparkles,
  CloudRain,
  Waves,
  Gauge,
  RotateCcw,
  Check,
  Zap,
} from 'lucide-react';
import { aiTemporalFloodEngine, TemporalInundationGrid } from '../services/aiTemporalFloodEngine';

export interface AIWhatIfSimulatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApplyScenario?: (params: {
    rainfallMultiplier: number;
    reservoirAdjustments: Record<string, number>;
    externalBias_m: number;
  }) => void;
}

export const AIWhatIfSimulatorModal: React.FC<AIWhatIfSimulatorModalProps> = React.memo(({
  isOpen,
  onClose,
  onApplyScenario,
}) => {
  // Trạng thái thanh trượt What-If
  const [rainMultiplier, setRainMultiplier] = useState<number>(1.0);
  const [daBanDischarge, setDaBanDischarge] = useState<number>(0);
  const [suoiDauDischarge, setSuoiDauDischarge] = useState<number>(0);
  const [daNhimDischarge, setDaNhimDischarge] = useState<number>(0);
  const [seaSurgeBias, setSeaSurgeBias] = useState<number>(0.0);
  const [activePreset, setActivePreset] = useState<string>('default');

  // Tính toán kịch bản tức thời bằng AITemporalFloodEngine
  const grid: TemporalInundationGrid = useMemo(() => {
    return aiTemporalFloodEngine.generateTemporalGrid(
      rainMultiplier,
      {
        'KH-HO-01': daBanDischarge,
        'KH-HO-02': suoiDauDischarge,
        'NT-HO-01': daNhimDischarge,
      },
      seaSurgeBias
    );
  }, [rainMultiplier, daBanDischarge, suoiDauDischarge, daNhimDischarge, seaSurgeBias]);

  if (!isOpen) return null;

  // Đỉnh lũ tại mốc +24h
  const peakStage = grid.stageSummaries[24];
  const peakLevels = grid.stationWaterLevelsByHorizon[24] || {};

  // Đếm số POI bị đe dọa
  let poiDangerCount = 0;
  for (const poiList of Object.values(grid.poiImpacts)) {
    const p24 = poiList.find((p) => p.horizonHours === 24);
    if (p24 && p24.alertLevel === 'danger') poiDangerCount++;
  }

  // Nạp kịch bản mẫu
  const applyPreset = (presetKey: string) => {
    setActivePreset(presetKey);
    if (presetKey === 'damrey2017') {
      setRainMultiplier(2.0);
      setDaBanDischarge(450);
      setSuoiDauDischarge(200);
      setDaNhimDischarge(400);
      setSeaSurgeBias(1.2);
    } else if (presetKey === 'flood2010') {
      setRainMultiplier(1.8);
      setDaBanDischarge(320);
      setSuoiDauDischarge(180);
      setDaNhimDischarge(300);
      setSeaSurgeBias(0.8);
    } else if (presetKey === 'daban_emergency') {
      setRainMultiplier(1.2);
      setDaBanDischarge(420);
      setSuoiDauDischarge(0);
      setDaNhimDischarge(0);
      setSeaSurgeBias(0.2);
    } else if (presetKey === 'dry_season') {
      setRainMultiplier(0.5);
      setDaBanDischarge(0);
      setSuoiDauDischarge(0);
      setDaNhimDischarge(0);
      setSeaSurgeBias(0.0);
    } else {
      // Default
      setRainMultiplier(1.0);
      setDaBanDischarge(0);
      setSuoiDauDischarge(0);
      setDaNhimDischarge(0);
      setSeaSurgeBias(0.0);
    }
  };

  const handleApply = () => {
    if (onApplyScenario) {
      onApplyScenario({
        rainfallMultiplier: rainMultiplier,
        reservoirAdjustments: {
          'KH-HO-01': daBanDischarge,
          'KH-HO-02': suoiDauDischarge,
          'NT-HO-01': daNhimDischarge,
        },
        externalBias_m: seaSurgeBias,
      });
    }
    onClose();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy="whatif-modal-title"
      className="w-full max-w-3xl max-h-[92dvh] rounded-3xl border border-indigo-500/40 shadow-2xl overflow-hidden flex flex-col text-white"
    >
      <div
        className="w-full h-full flex flex-col overflow-hidden"
        style={{
          background: 'rgba(8, 15, 32, 0.97)',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.8), 0 0 50px rgba(99, 102, 241, 0.25)',
        }}
      >
        {/* Header Modal */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-indigo-900/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-indigo-950/80 border border-indigo-500/40 text-indigo-400" aria-hidden="true">
              <Sparkles className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="whatif-modal-title" className="font-bold text-base text-indigo-100 tracking-wide uppercase">
                  Sa Bàn AI What-If • Giả Lập Kịch Bản Bão Lũ
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  Thời Gian Thực
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Mô hình AI 1D Đa Trạm &amp; Thủy Lực Vi Phân HAND 2D • Tốc độ suy luận: &lt; 5ms
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Nội dung Modal */}
        <div className="p-4 sm:p-6 space-y-5 sm:space-y-6 overflow-y-auto flex-1">
          {/* Hàng nút kịch bản định sẵn (Presets) */}
          <div>
            <label className="text-xs font-semibold text-slate-300 mb-2 block">
              Chọn nhanh kịch bản thiên tai mẫu:
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {[
                { key: 'default', label: 'Chuẩn (100%)', desc: 'Bình thường' },
                { key: 'damrey2017', label: 'Bão Damrey 2017', desc: 'Mưa x2.0, Xả 450m³/s' },
                { key: 'flood2010', label: 'Lũ Lịch Sử 2010', desc: 'Mưa x1.8, Xả 320m³/s' },
                { key: 'daban_emergency', label: 'Xả Hồ Đá Bàn', desc: 'Khẩn cấp 420m³/s' },
                { key: 'dry_season', label: 'Mùa Kiệt Khô', desc: 'Mưa 50%, Giảm dòng' },
              ].map((p) => (
                <button
                  key={p.key}
                  onClick={() => applyPreset(p.key)}
                  className={`p-2.5 rounded-xl border text-left transition flex flex-col justify-between ${
                    activePreset === p.key
                      ? 'bg-indigo-600/30 border-indigo-400 text-white ring-2 ring-indigo-500/40 shadow-lg'
                      : 'bg-slate-900/70 border-slate-700/80 text-slate-300 hover:bg-slate-800/80'
                  }`}
                >
                  <span className="font-bold text-xs">{p.label}</span>
                  <span className="text-[10px] text-slate-400 mt-0.5">{p.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Các Thanh Trượt Điều Chỉnh (Sliders) */}
          <div className="space-y-4 bg-slate-900/60 p-4 rounded-2xl border border-slate-800">
            {/* Slider 1: Cường độ mưa tổng thể */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <CloudRain className="w-4 h-4 text-sky-400" />
                  Cường Độ Mưa Diện Rộng Toàn Tỉnh:
                </span>
                <span className="font-mono font-bold text-sky-300 text-sm">
                  {Math.round(rainMultiplier * 100)}%
                  <span className="text-[10px] text-slate-400 ml-1 font-normal">
                    ({rainMultiplier >= 1.5 ? 'Mưa rất to đến đặc biệt to' : rainMultiplier >= 1.0 ? 'Mưa vừa đến to' : 'Mưa nhỏ / Kiệt'})
                  </span>
                </span>
              </div>
              <input
                type="range"
                min="0.5"
                max="2.5"
                step="0.05"
                value={rainMultiplier}
                onChange={(e) => {
                  setRainMultiplier(parseFloat(e.target.value));
                  setActivePreset('custom');
                }}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-400"
              />
            </div>

            {/* Slider 2: Xả lũ Hồ Đá Bàn (Sông Dinh Ninh Hòa) */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Waves className="w-4 h-4 text-emerald-400" />
                  Xả Tràn Hồ Đá Bàn (Sông Dinh):
                </span>
                <span className="font-mono font-bold text-emerald-300 text-sm">
                  +{daBanDischarge} m³/s
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="500"
                step="25"
                value={daBanDischarge}
                onChange={(e) => {
                  setDaBanDischarge(parseInt(e.target.value, 10));
                  setActivePreset('custom');
                }}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400"
              />
            </div>

            {/* Slider 3: Xả lũ Hồ Suối Dầu (Sông Cái Nha Trang) */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Waves className="w-4 h-4 text-cyan-400" />
                  Xả Tràn Hồ Suối Dầu (Sông Cái):
                </span>
                <span className="font-mono font-bold text-cyan-300 text-sm">
                  +{suoiDauDischarge} m³/s
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="300"
                step="20"
                value={suoiDauDischarge}
                onChange={(e) => {
                  setSuoiDauDischarge(parseInt(e.target.value, 10));
                  setActivePreset('custom');
                }}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
              />
            </div>

            {/* Slider 4: Triều cường dâng cửa biển */}
            <div>
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                  <Gauge className="w-4 h-4 text-purple-400" />
                  Triều Cường Dâng Cửa Biển (Nha Trang / Phan Rang):
                </span>
                <span className="font-mono font-bold text-purple-300 text-sm">
                  +{seaSurgeBias.toFixed(1)}m
                </span>
              </div>
              <input
                type="range"
                min="0.0"
                max="2.0"
                step="0.1"
                value={seaSurgeBias}
                onChange={(e) => {
                  setSeaSurgeBias(parseFloat(e.target.value));
                  setActivePreset('custom');
                }}
                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-purple-400"
              />
            </div>
          </div>

          {/* Bảng Chỉ Số Dự Báo Tức Thời Của Kịch Bản */}
          <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 space-y-3">
            <div className="flex items-center justify-between text-xs text-indigo-200">
              <span className="flex items-center gap-1.5 font-bold uppercase tracking-wider">
                <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                Kết Quả Dự Báo Đỉnh Lũ T+24h Sau Suy Luận:
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                ⚡ Tốc độ tính toán: {grid.generationDurationMs}ms
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-400 text-[11px] block">Nước Dâng Đỉnh:</span>
                <span className="text-base font-extrabold font-mono text-red-400 mt-0.5 block">
                  +{peakStage.waterRise_m}m
                </span>
                <span className="text-[10px] text-slate-500">Toàn lưu vực</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-400 text-[11px] block">Diện Tích Ngập:</span>
                <span className="text-base font-extrabold font-mono text-amber-300 mt-0.5 block">
                  {peakStage.inundatedArea_ha.toLocaleString()} ha
                </span>
                <span className="text-[10px] text-slate-500">Vượt đê bãi bồi</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-400 text-[11px] block">Trạm Ninh Hòa:</span>
                <span className="text-base font-extrabold font-mono text-cyan-300 mt-0.5 block">
                  {peakLevels['KH-TV-02'] ? `${peakLevels['KH-TV-02'].toFixed(2)}m` : '---'}
                </span>
                <span className="text-[10px] text-slate-500">Hạ lưu Sông Dinh</span>
              </div>

              <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800">
                <span className="text-slate-400 text-[11px] block">POI Báo Động Đỏ:</span>
                <span className="text-base font-extrabold font-mono text-rose-400 mt-0.5 block">
                  {poiDangerCount} / 20 Điểm
                </span>
                <span className="text-[10px] text-slate-500">Nguy hiểm tính mạng</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-indigo-950 flex flex-wrap items-center justify-between gap-2 text-xs">
          <button
            onClick={() => applyPreset('default')}
            className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Đặt lại mặc định</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-600 to-sky-600 hover:from-indigo-500 hover:to-sky-500 font-bold text-white shadow-lg shadow-indigo-600/40 transition flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>Áp Dụng Vào Sa Bàn 3D</span>
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
});

export default AIWhatIfSimulatorModal;

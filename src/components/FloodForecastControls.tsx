import React, { useState, useEffect } from 'react';
import {
  CloudRain,
  Satellite,
  Play,
  Pause,
  TrendingUp,
  Waves,
  Info,
  Maximize2,
  SplitSquareVertical,
  AlertTriangle
} from 'lucide-react';
import { HydroLayerVisibility } from './HydroLayers';

interface FloodForecastControlsProps {
  currentDayOffset: number;
  onDayChange: (day: number) => void;
  visibility: HydroLayerVisibility;
  onToggleLayer: (key: keyof HydroLayerVisibility) => void;
  onOpenCorridorModal: () => void;
  selectedFeatureInfo: { title: string; info: Record<string, string | number> } | null;
  onCloseFeatureInfo: () => void;
  onOpenComparison?: () => void;
  isComparisonOpen?: boolean;
}

export const FloodForecastControls: React.FC<FloodForecastControlsProps> = ({
  currentDayOffset,
  onDayChange,
  visibility,
  onToggleLayer,
  onOpenCorridorModal,
  selectedFeatureInfo,
  onCloseFeatureInfo,
  onOpenComparison,
  isComparisonOpen = false,
}) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [showDetailedStats, setShowDetailedStats] = useState(false);

  // Vòng lặp animation phát triển thời gian từ T+1 đến T+10
  useEffect(() => {
    let timer: number | null = null;
    if (isPlaying) {
      timer = window.setInterval(() => {
        onDayChange(currentDayOffset >= 10 ? 1 : currentDayOffset + 1);
      }, 1600);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, currentDayOffset, onDayChange]);

  // Thông số tính toán theo ngày offset
  const getDayInfo = (day: number) => {
    const dates = [
      '29/10/2026', '30/10/2026', '31/10/2026', '01/11/2026', '02/11/2026',
      '03/11/2026', '04/11/2026', '05/11/2026', '06/11/2026', '07/11/2026'
    ];
    const isPeak = day === 3;
    const isHigh = day >= 2 && day <= 4;
    return {
      date: dates[day - 1] || '---',
      leadTime: `+${day * 24}h`,
      severity: isPeak ? 'Đỉnh Lũ Cực Đại (BĐ3)' : isHigh ? 'Báo Động 3' : day <= 6 ? 'Báo Động 2' : 'Bình Thường',
      returnPeriod: isHigh ? 'Chu kỳ >20 năm (RP20)' : day <= 6 ? 'Chu kỳ 5 năm (RP5)' : 'Chu kỳ 2 năm (RP2)',
      totalAreaKm2: isPeak ? 107.1 : isHigh ? 98.5 : Math.round(82.4 * (1.1 - day * 0.07) * 10) / 10,
      spillwayAlert: isHigh ? '4/4 Hồ Mở Cửa Xả Khẩn Cấp' : 'Vận hành hồ bình thường',
      isHighAlert: isHigh
    };
  };

  const currentInfo = getDayInfo(currentDayOffset);

  return (
    <>
      {/* ── BẢNG THÔNG TIN CHI TIẾT KHI CLICK CHỌN ĐỐI TƯỢNG (INSPECTOR CARD) ── */}
      {selectedFeatureInfo && (
        <div className="absolute top-20 right-4 z-30 max-w-sm w-full bg-slate-900/95 backdrop-blur-md border border-cyan-500/40 rounded-2xl p-4 shadow-2xl text-slate-100 space-y-3 animate-in fade-in slide-in-from-right duration-200">
          <div className="flex items-center justify-between pb-2 border-b border-slate-700">
            <div className="flex items-center gap-2">
              <Info className="w-4 h-4 text-cyan-400" />
              <h4 className="text-xs font-bold text-cyan-300 truncate">{selectedFeatureInfo.title}</h4>
            </div>
            <button
              onClick={onCloseFeatureInfo}
              className="text-slate-400 hover:text-white text-xs px-2 py-0.5 rounded-lg bg-slate-800"
            >
              ✕
            </button>
          </div>

          <div className="space-y-1.5 text-xs">
            {Object.entries(selectedFeatureInfo.info).map(([k, v]) => (
              <div key={k} className="flex justify-between items-start gap-2 py-0.5 border-b border-slate-800/60">
                <span className="text-slate-400 font-medium">{k}:</span>
                <span className="font-semibold text-slate-200 text-right">{v}</span>
              </div>
            ))}
          </div>

          <div className="pt-1 flex gap-2">
            <button
              onClick={onOpenCorridorModal}
              className="flex-1 py-1.5 px-3 rounded-xl bg-cyan-600/30 hover:bg-cyan-600/50 border border-cyan-500/50 text-[11px] font-semibold text-cyan-300 flex items-center justify-center gap-1.5 transition"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>Xem Mặt Cắt 3D Sông</span>
            </button>
          </div>
        </div>
      )}

      {/* ── BẢNG ĐIỀU KHIỂN DỰ BÁO LŨ TƯƠNG LAI GLOFAS & SENTINEL-1 SAR (BOTTOM FLOATING) ── */}
      <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-4xl bg-slate-950/92 backdrop-blur-md border border-cyan-500/30 rounded-3xl p-4 shadow-2xl text-slate-100 space-y-3">
        
        {/* Banner Tự Động Kích Hoạt Xả Lũ Khẩn Cấp Khi Dự Báo Vượt Ngưỡng (Dam Alert Auto-trigger) */}
        {currentInfo.isHighAlert && (
          <div className="bg-gradient-to-r from-red-950/90 via-red-900/80 to-amber-950/90 border border-red-500/70 rounded-2xl px-3.5 py-2 text-red-200 text-xs flex items-center justify-between gap-2 shadow-lg shadow-red-950 animate-pulse">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              <div>
                <span className="font-bold text-red-300">CẢNH BÁO LƯU LƯỢNG VỀ HỒ VƯỢT NGƯỠNG: </span>
                <span>Hồ Sông Than (95.8%), Sông Sắt (96.2%), Đá Bàn (89.4%) đã tự động kích hoạt chế độ mở cửa xả lũ khẩn cấp trên bản đồ 3D!</span>
              </div>
            </div>
            <span className="hidden sm:inline-block px-2 py-0.5 rounded-full bg-red-600 text-white font-mono text-[10px] font-bold uppercase shrink-0">
              Auto-Triggered
            </span>
          </div>
        )}

        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-2.5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-gradient-to-br from-cyan-500/30 to-blue-600/30 rounded-xl border border-cyan-400/30">
              <CloudRain className="w-4 h-4 text-cyan-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-bold text-white tracking-wide uppercase">
                  Dự Báo Lũ Tương Lai GloFAS & Viễn Thám SAR
                </h3>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-cyan-950 text-cyan-300 border border-cyan-700/60 font-semibold">
                  Copernicus CDS
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Mô phỏng ngập lụt thủy văn liên vùng T+1 đến T+10
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {/* Nút mở So Sánh Đối Soát Kép */}
            {onOpenComparison && (
              <button
                onClick={onOpenComparison}
                className={`py-1 px-2.5 rounded-xl border text-[11px] font-semibold flex items-center gap-1.5 transition ${
                  isComparisonOpen
                    ? 'bg-cyan-600 border-cyan-400 text-white shadow-md shadow-cyan-950'
                    : 'bg-slate-900/90 border-cyan-500/40 text-cyan-300 hover:bg-slate-800'
                }`}
                title="Bật tính năng So sánh Đối soát Kép giữa Sentinel-1 SAR và GloFAS"
              >
                <SplitSquareVertical className="w-3.5 h-3.5 text-cyan-400" />
                <span>So Sánh Đối Soát</span>
              </button>
            )}

            <button
              onClick={() => setShowDetailedStats(!showDetailedStats)}
              className="py-1 px-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 text-[11px] text-slate-300 flex items-center gap-1.5 transition"
            >
              <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
              <span>{showDetailedStats ? 'Thu gọn' : 'Lưu lượng đỉnh'}</span>
            </button>
            <button
              onClick={onOpenCorridorModal}
              className="py-1 px-2.5 rounded-xl bg-cyan-600/20 hover:bg-cyan-600/40 border border-cyan-500/40 text-[11px] text-cyan-300 font-semibold flex items-center gap-1.5 transition"
            >
              <Waves className="w-3.5 h-3.5" />
              <span>Mặt Cắt 3D Lòng Sông</span>
            </button>
          </div>
        </div>

        {/* 6 Data Pillars Switchers */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5">
          {/* 1. HydroRIVERS */}
          <button
            onClick={() => onToggleLayer('showRivers')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showRivers
                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-cyan-400" />
            <span>HydroRIVERS</span>
          </button>

          {/* 2. HydroBASINS */}
          <button
            onClick={() => onToggleLayer('showBasins')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showBasins
                ? 'bg-blue-500/20 border-blue-400 text-blue-200'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-blue-400" />
            <span>HydroBASINS</span>
          </button>

          {/* 3. QuickOSM Cầu Đập */}
          <button
            onClick={() => onToggleLayer('showOsmInfra')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showOsmInfra
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>QuickOSM Cầu/Đập</span>
          </button>

          {/* 4. GEBCO Bathymetry */}
          <button
            onClick={() => onToggleLayer('showGebco')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showGebco
                ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-indigo-400" />
            <span>GEBCO Đáy Biển</span>
          </button>

          {/* 5. Sentinel-1 SAR (Thực tế) */}
          <button
            onClick={() => onToggleLayer('showSentinel1SAR')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showSentinel1SAR
                ? 'bg-cyan-400/30 border-cyan-300 text-cyan-200 shadow-lg shadow-cyan-950 font-bold'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <Satellite className="w-3 h-3 text-cyan-400" />
            <span>Sentinel-1 SAR</span>
          </button>

          {/* 6. GloFAS Forecast (Dự báo) */}
          <button
            onClick={() => onToggleLayer('showGloFASForecast')}
            className={`py-1.5 px-2 rounded-xl text-[11px] font-semibold border flex items-center justify-center gap-1.5 transition ${
              visibility.showGloFASForecast
                ? 'bg-red-500/25 border-red-400 text-red-200 shadow-lg shadow-red-950 font-bold'
                : 'bg-slate-900 border-slate-800 text-slate-500 hover:border-slate-700'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
            <span>GloFAS (CDS)</span>
          </button>
        </div>

        {/* Detailed Discharge Row (Toggleable) */}
        {showDetailedStats && (
          <div className="p-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs font-mono">
            <div>
              <span className="text-[10px] text-slate-400 block">Sông Cái (Đồng Trăng)</span>
              <span className="text-cyan-300 font-bold">1.840 m³/s</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Cầu Diên Khánh</span>
              <span className="text-amber-300 font-bold">2.150 m³/s</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Sông Dinh Ninh Hòa</span>
              <span className="text-cyan-300 font-bold">1.120 m³/s</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Phan Rang (Cầu Đạo Long)</span>
              <span className="text-red-400 font-bold">3.620 m³/s</span>
            </div>
            <div>
              <span className="text-[10px] text-slate-400 block">Thủy văn Tân Mỹ</span>
              <span className="text-orange-300 font-bold">2.450 m³/s</span>
            </div>
          </div>
        )}

        {/* Time-Slider Controls (T+1 to T+10) */}
        <div className="space-y-1.5 pt-1">
          <div className="flex flex-wrap items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className={`p-1.5 rounded-xl border flex items-center justify-center transition ${
                  isPlaying
                    ? 'bg-amber-600 border-amber-400 text-white'
                    : 'bg-cyan-600 hover:bg-cyan-500 border-cyan-400 text-white'
                }`}
                title={isPlaying ? 'Tạm dừng chạy chu kỳ dự báo' : 'Tự động phát chu kỳ 10 ngày'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>

              <span className="font-mono text-cyan-300 font-bold text-sm">
                Ngày T+{currentDayOffset} ({currentInfo.date})
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                Lead Time: {currentInfo.leadTime}
              </span>
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              <span className="text-slate-400">Diện tích ngập dự kiến:</span>
              <span className="font-mono font-bold text-red-400">{currentInfo.totalAreaKm2} km²</span>
              <span className="text-slate-600">|</span>
              <span className={`font-semibold ${currentDayOffset >= 2 && currentDayOffset <= 4 ? 'text-red-400' : 'text-amber-400'}`}>
                {currentInfo.severity}
              </span>
            </div>
          </div>

          <div className="relative flex items-center">
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={currentDayOffset}
              onChange={(e) => onDayChange(parseInt(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer h-2 bg-slate-800 rounded-lg"
            />
          </div>

          <div className="flex justify-between text-[10px] font-mono text-slate-500 px-1">
            <span>T+1 (24h)</span>
            <span>T+2 (48h)</span>
            <span className="text-red-400 font-bold">T+3 (72h ĐỈNH LŨ)</span>
            <span>T+4 (96h)</span>
            <span>T+5 (120h)</span>
            <span>T+7 (168h)</span>
            <span>T+10 (240h)</span>
          </div>
        </div>
      </div>
    </>
  );
};

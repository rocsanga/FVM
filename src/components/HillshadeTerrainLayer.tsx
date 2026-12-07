import React from 'react';
import { Sun, Eye, EyeOff, Sparkles, X } from 'lucide-react';

export interface HillshadeSettings {
  enabled: boolean;
  exaggeration: number;
  illuminationDirection: number;
  shadowColor: string;
  highlightColor: string;
}

interface HillshadeTerrainLayerProps {
  settings: HillshadeSettings;
  onSettingsChange: (newSettings: HillshadeSettings) => void;
  onClose?: () => void;
}

export const HillshadeTerrainLayer: React.FC<HillshadeTerrainLayerProps> = ({
  settings,
  onSettingsChange,
  onClose
}) => {
  const toggleEnabled = () => {
    onSettingsChange({
      ...settings,
      enabled: !settings.enabled
    });
  };

  const handleExaggerationChange = (val: number) => {
    onSettingsChange({
      ...settings,
      exaggeration: val
    });
  };

  const handleDirectionChange = (val: number) => {
    onSettingsChange({
      ...settings,
      illuminationDirection: val
    });
  };

  return (
    <div className="glass-panel p-3.5 rounded-2xl border-white/10 space-y-3 w-full max-w-[20rem] sm:w-72 max-h-[calc(100dvh-10rem)] overflow-y-auto shadow-2xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sun className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-bold text-white uppercase tracking-wider">
            Đổ Bóng Sườn Núi (Hillshade)
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={toggleEnabled}
            className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border transition ${
              settings.enabled
                ? 'bg-emerald-950 text-emerald-300 border-emerald-800'
                : 'bg-slate-900 text-slate-500 border-slate-800'
            }`}
          >
            {settings.enabled ? (
              <>
                <Eye className="w-3 h-3 text-emerald-400" />
                <span>BẬT</span>
              </>
            ) : (
              <>
                <EyeOff className="w-3 h-3 text-slate-500" />
                <span>TẮT</span>
              </>
            )}
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
              title="Đóng bảng đổ bóng"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {settings.enabled && (
        <div className="space-y-3 pt-1">
          {/* Exaggeration Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Độ đậm khối nổi:</span>
              <span className="font-mono text-amber-400 font-semibold">
                {Math.round(settings.exaggeration * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1.0}
              step={0.05}
              value={settings.exaggeration}
              onChange={(e) => handleExaggerationChange(parseFloat(e.target.value))}
              className="w-full accent-amber-400 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
            />
          </div>

          {/* Sun Illumination Direction */}
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] text-slate-400">
              <span>Góc chiếu sáng mặt trời:</span>
              <span className="font-mono text-amber-400 font-semibold">
                {settings.illuminationDirection}° (Tây Bắc)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={360}
              step={15}
              value={settings.illuminationDirection}
              onChange={(e) => handleDirectionChange(parseInt(e.target.value))}
              className="w-full accent-amber-400 bg-slate-800 h-1.5 rounded-lg cursor-pointer"
            />
          </div>

          <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800/80 text-[10px] text-slate-400">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Mô phỏng nguồn sáng tự nhiên làm nổi bật các thung lũng sông Cái & dốc đèo Ngoạn Mục.</span>
          </div>
        </div>
      )}
    </div>
  );
};

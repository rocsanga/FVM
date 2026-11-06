import React from 'react';
import {
  Mountain,
  Sun,
  Radio,
  CloudRain,
  SplitSquareVertical,
  ShieldAlert,
  Brain,
  Palette,
  Layers,
  Activity,
  Satellite,
  Compass,
  TrendingDown,
  FileText,
  Waves,
  Clock
} from 'lucide-react';

export type ActiveToolType =
  | null
  | 'terrain'
  | 'hillshade'
  | 'symbols'
  | 'forecast'
  | 'comparison'
  | 'hazard'
  | 'geoai'
  | 'basemap'
  | 'cross_section'
  | 'sitrep';

interface RightToolstripDockProps {
  activeTool: ActiveToolType;
  onToggleTool: (tool: ActiveToolType) => void;
  // Trạng thái độc lập
  showHypsometric: boolean;
  onToggleHypsometric: () => void;
  showHUD: boolean;
  onToggleHUD: () => void;
  showParticleFlow: boolean;
  onToggleParticleFlow: () => void;
  realtimeSolar: boolean;
  onToggleRealtimeSolar: () => void;
  basemapType: 'light' | 'satellite' | 'streets';
  onChangeBasemap: (type: 'light' | 'satellite' | 'streets') => void;
  is3DMode: boolean;
  onToggle3DMode: () => void;
  onResetNorth: () => void;
}

export const RightToolstripDock: React.FC<RightToolstripDockProps> = ({
  activeTool,
  onToggleTool,
  showHypsometric,
  onToggleHypsometric,
  showHUD,
  onToggleHUD,
  showParticleFlow,
  onToggleParticleFlow,
  realtimeSolar,
  onToggleRealtimeSolar,
  basemapType,
  onChangeBasemap,
  is3DMode,
  onToggle3DMode,
  onResetNorth
}) => {
  const [showBasemapSubmenu, setShowBasemapSubmenu] = React.useState(false);

  const tools = [
    {
      id: 'terrain' as const,
      icon: Mountain,
      label: 'Phóng Đại Địa Hình 3D',
      shortcut: '1.0x - 3.0x',
      badge: '3D'
    },
    {
      id: 'hillshade' as const,
      icon: Sun,
      label: 'Đổ Bóng & Ánh Sáng Địa Hình',
      shortcut: 'Hillshade'
    },
    {
      id: 'symbols' as const,
      icon: Radio,
      label: 'Trạm Thủy Văn & Hồ Chứa',
      shortcut: 'Telemetry'
    },
    {
      id: 'forecast' as const,
      icon: CloudRain,
      label: 'Dự Báo Lũ GloFAS & SAR',
      shortcut: 'T+1..T+10',
      badge: 'Copernicus'
    },
    {
      id: 'comparison' as const,
      icon: SplitSquareVertical,
      label: 'So Sánh Đối Soát SAR vs GloFAS',
      shortcut: 'Dual View'
    },
    {
      id: 'hazard' as const,
      icon: ShieldAlert,
      label: 'Phân Vùng Ngập & Tuyến Sơ Tán',
      shortcut: 'RP10/50/100y',
      badge: 'GĐ6'
    },
    {
      id: 'geoai' as const,
      icon: Brain,
      label: 'Trí Tuệ Nhân Tạo GeoAI (500 Cây)',
      shortcut: 'Random Forest',
      badge: 'AI'
    },
    {
      id: 'cross_section' as const,
      icon: TrendingDown,
      label: 'Mặt Cắt Địa Hình 3D & Mực Lũ',
      shortcut: 'Cross Section',
      badge: 'GĐ E'
    },
    {
      id: 'sitrep' as const,
      icon: FileText,
      label: 'Báo Cáo Tình Huống SitRep',
      shortcut: 'SitRep Export',
      badge: 'GĐ E'
    }
  ];

  return (
    <div className="absolute top-20 right-4 z-30 flex flex-col items-end gap-2 pointer-events-none select-none">
      {/* ── Submenu Đổi Nền Bản Đồ (Flyout từ bên trái Dock) ── */}
      {showBasemapSubmenu && (
        <div className="pointer-events-auto mr-1 mb-1 p-2 bg-slate-900/95 backdrop-blur-xl border border-sky-500/40 rounded-2xl shadow-2xl flex flex-col gap-1.5 animate-in fade-in slide-in-from-right-3 duration-200 w-44">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 pt-1 pb-0.5 border-b border-slate-800">
            Bản Đồ Nền
          </div>
          <button
            onClick={() => {
              onChangeBasemap('light');
              setShowBasemapSubmenu(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
              basemapType === 'light'
                ? 'bg-sky-600 text-white font-bold shadow-md shadow-sky-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Bản Đồ Sáng (Light)</span>
            {basemapType === 'light' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>
          <button
            onClick={() => {
              onChangeBasemap('satellite');
              setShowBasemapSubmenu(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
              basemapType === 'satellite'
                ? 'bg-emerald-600 text-white font-bold shadow-md shadow-emerald-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Satellite className="w-3.5 h-3.5" />
              <span>Vệ Tinh 3D</span>
            </div>
            {basemapType === 'satellite' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>
          <button
            onClick={() => {
              onChangeBasemap('streets');
              setShowBasemapSubmenu(false);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center justify-between transition ${
              basemapType === 'streets'
                ? 'bg-indigo-600 text-white font-bold shadow-md shadow-indigo-600/30'
                : 'text-slate-300 hover:text-white hover:bg-slate-800'
            }`}
          >
            <span>Đường Phố (OSM)</span>
            {basemapType === 'streets' && <span className="w-1.5 h-1.5 rounded-full bg-white" />}
          </button>
        </div>
      )}

      {/* ── Dock Cạnh Phải Chứa Các Icon ── */}
      <div className="pointer-events-auto glass-panel p-1.5 rounded-2xl border-white/10 shadow-2xl backdrop-blur-xl bg-slate-950/85 flex flex-col items-center gap-1.5">
        {/* Nút Đổi Bản Đồ Nền */}
        <div className="relative group">
          <button
            onClick={() => setShowBasemapSubmenu(!showBasemapSubmenu)}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              showBasemapSubmenu
                ? 'bg-sky-600 text-white shadow-lg shadow-sky-600/40 ring-2 ring-sky-400'
                : 'text-slate-300 hover:text-white hover:bg-slate-800/90'
            }`}
            title="Đổi Bản Đồ Nền (Sáng / Vệ Tinh / Đường Phố)"
          >
            <Layers className="w-4 h-4" />
          </button>
          {/* Tooltip */}
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-white whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Bản Đồ Nền: <span className="text-sky-400 font-bold capitalize">{basemapType}</span>
          </div>
        </div>

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* Danh sách các Công Cụ Chính (Single-Active Accordion) */}
        {tools.map((t) => {
          const isActive = activeTool === t.id;
          const Icon = t.icon;
          return (
            <div key={t.id} className="relative group">
              <button
                onClick={() => onToggleTool(isActive ? null : t.id)}
                className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
                  isActive
                    ? 'bg-gradient-to-br from-cyan-500 to-blue-600 text-white font-bold shadow-lg shadow-cyan-500/30 ring-2 ring-cyan-400 scale-105'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>

              {/* Tooltip Hover tinh tế */}
              <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1.5 rounded-xl bg-slate-900/95 border border-slate-700/80 text-xs text-slate-100 whitespace-nowrap shadow-2xl opacity-0 pointer-events-none group-hover:opacity-100 transition-all z-40 flex items-center gap-2">
                <span>{t.label}</span>
                {t.badge && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-cyan-950 text-cyan-300 border border-cyan-800 font-mono font-semibold">
                    {t.badge}
                  </span>
                )}
              </div>
            </div>
          );
        })}

        <div className="w-6 h-px bg-slate-800/80 my-0.5" />

        {/* Nút Dòng Chảy Hạt Thủy Lực 3D (Giai đoạn E) */}
        <div className="relative group">
          <button
            onClick={onToggleParticleFlow}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              showParticleFlow
                ? 'bg-cyan-500 text-white shadow-lg shadow-cyan-500/40 ring-2 ring-cyan-300'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80'
            }`}
            title="Dòng chảy hạt thủy lực 3D (Giai đoạn E)"
          >
            <Waves className="w-4 h-4" />
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Dòng Hạt Thủy Lực: <span className={showParticleFlow ? 'text-cyan-300 font-bold' : 'text-slate-400'}>{showParticleFlow ? 'Bật' : 'Tắt'}</span>
          </div>
        </div>

        {/* Nút Chu Kỳ Ánh Sáng Mặt Trời Theo Giờ Thực (Giai đoạn F) */}
        <div className="relative group">
          <button
            onClick={onToggleRealtimeSolar}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              realtimeSolar
                ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/40 ring-2 ring-amber-300'
                : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800/80'
            }`}
            title="Chiếu sáng mặt trời thời gian thực (Giai đoạn F)"
          >
            <Clock className="w-4 h-4" />
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Ánh Sáng Mặt Trời Giờ Thực: <span className={realtimeSolar ? 'text-amber-300 font-bold' : 'text-slate-400'}>{realtimeSolar ? 'Bật' : 'Tắt'}</span>
          </div>
        </div>

        {/* Nút Màu Núi 3D (Ảnh 1) */}
        <div className="relative group">
          <button
            onClick={onToggleHypsometric}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              showHypsometric
                ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30 ring-2 ring-amber-400'
                : 'text-slate-400 hover:text-amber-300 hover:bg-slate-800/80'
            }`}
            title="Màu Núi 3D Hypsometric (Ảnh 1)"
          >
            <Palette className="w-4 h-4" />
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Màu Núi 3D (Ảnh 1): <span className={showHypsometric ? 'text-amber-300 font-bold' : 'text-slate-400'}>{showHypsometric ? 'Bật' : 'Tắt'}</span>
          </div>
        </div>

        {/* Nút Bật/Tắt Thanh HUD */}
        <div className="relative group">
          <button
            onClick={onToggleHUD}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              showHUD
                ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30'
                : 'text-slate-400 hover:text-cyan-300 hover:bg-slate-800/80'
            }`}
            title="Bật/Tắt Thanh HUD Cao Độ & Tọa Độ"
          >
            <Activity className="w-4 h-4" />
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Thanh HUD Cao Độ: <span className={showHUD ? 'text-cyan-300 font-bold' : 'text-slate-400'}>{showHUD ? 'Bật' : 'Tắt'}</span>
          </div>
        </div>

        {/* Nút Chuyển 2D / 3D */}
        <div className="relative group">
          <button
            onClick={onToggle3DMode}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${
              is3DMode
                ? 'bg-cyan-950/90 text-cyan-300 border border-cyan-700/60 font-bold'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/80 font-medium'
            }`}
            title="Chuyển đổi góc nhìn 2D (thẳng) / 3D (nghiêng)"
          >
            <span className="text-[11px] font-extrabold font-mono">{is3DMode ? '3D' : '2D'}</span>
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Góc nhìn: <span className="text-cyan-300 font-bold">{is3DMode ? '3D Nghiêng' : '2D Mặt Phẳng'}</span>
          </div>
        </div>

        {/* Nút Reset Hướng Bắc */}
        <div className="relative group">
          <button
            onClick={onResetNorth}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            title="Đặt lại hướng Bắc (0°)"
          >
            <Compass className="w-4 h-4 text-cyan-400" />
          </button>
          <div className="absolute right-12 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-100 whitespace-nowrap shadow-xl opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-40">
            Đặt Lại Hướng Bắc
          </div>
        </div>
      </div>
    </div>
  );
};

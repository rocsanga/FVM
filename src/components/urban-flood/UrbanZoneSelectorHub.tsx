/**
 * src/components/urban-flood/UrbanZoneSelectorHub.tsx
 * Màn hình chọn khu vực đô thị khi mở phân hệ độc lập: Mô Hình Nhà 3D Ngập Lụt
 * Cho phép người dân chọn Ninh Hòa, Diên Khánh, Nha Trang, Phan Rang... hoặc tự chọn khu vực gần GPS nhất.
 */

import React, { useState } from 'react';
import {
  Building2,
  MapPin,
  Navigation,
  Waves,
  ArrowRight,
  Clock,
  Info,
  Loader2,
  ShieldAlert,
} from 'lucide-react';
import type { UrbanZoneMetadata } from '../../types/urbanFlood.types';
import { requestBrowserGeolocation } from '../../data/loaders/userLocationLoader';
import { UrbanBuildingsLoader } from '../../data/loaders/urbanBuildingsLoader';

interface UrbanZoneSelectorHubProps {
  zones: UrbanZoneMetadata[];
  loadingManifest: boolean;
  manifestError: string | null;
  onSelectZone: (zone: UrbanZoneMetadata) => void;
  onRetryLoadManifest: () => void;
}

export const UrbanZoneSelectorHub: React.FC<UrbanZoneSelectorHubProps> = ({
  zones,
  loadingManifest,
  manifestError,
  onSelectZone,
  onRetryLoadManifest,
}) => {
  const [locating, setLocating] = useState(false);
  const [locateMessage, setLocateMessage] = useState<string | null>(null);

  const readyZones = zones.filter((z) => z.status === 'ready');
  const upcomingZones = zones.filter((z) => z.status !== 'ready');

  const handleLocateNearestZone = async () => {
    if (locating || readyZones.length === 0) return;
    setLocating(true);
    setLocateMessage(null);
    try {
      const pos = await requestBrowserGeolocation(12000);
      const nearest = UrbanBuildingsLoader.findNearestReadyZone(pos.lon, pos.lat, readyZones);
      if (nearest) {
        setLocateMessage(`Khu vực gần bạn nhất: ${nearest.name}. Đang mở mô hình 3D...`);
        onSelectZone(nearest);
      }
    } catch (err: unknown) {
      const msg =
        err && typeof err === 'object' && 'message' in err && typeof (err as { message: unknown }).message === 'string'
          ? (err as { message: string }).message
          : 'Không lấy được vị trí GPS. Bạn hãy chọn trực tiếp khu vực bên dưới.';
      setLocateMessage(msg);
    } finally {
      setLocating(false);
    }
  };

  if (loadingManifest) {
    return (
      <div className="flex-1 flex items-center justify-center p-6" role="status">
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="w-10 h-10 border-4 border-amber-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm font-medium text-amber-200">
            Đang tải danh mục các khu vực Mô Hình Nhà 3D...
          </p>
        </div>
      </div>
    );
  }

  if (manifestError) {
    return (
      <div className="flex-1 flex items-center justify-center p-6" role="alert">
        <div className="max-w-md glass-panel p-6 rounded-2xl border border-rose-500/40 text-center space-y-3">
          <ShieldAlert className="w-8 h-8 text-rose-400 mx-auto" />
          <h2 className="text-base font-bold text-white">Không tải được danh mục khu vực</h2>
          <p className="text-xs text-slate-300">{manifestError}</p>
          <button
            type="button"
            onClick={onRetryLoadManifest}
            className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold transition"
          >
            Thử Lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8 bg-gradient-to-b from-slate-950 via-slate-950 to-slate-900">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Hero Banner — Xác định rõ đây là tính năng độc lập với bản đồ chính */}
        <section className="rounded-3xl bg-slate-900/80 border border-amber-500/25 p-5 sm:p-7 shadow-2xl relative overflow-hidden">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-950/80 border border-amber-500/40 text-amber-300 text-[11px] font-bold">
                <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tính Năng Độc Lập • Tách Biệt Với Bản Đồ Thủy Văn Toàn Tỉnh</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                Chọn Khu Vực Để Xem Mô Hình Nhà 3D &amp; Mực Nước Dâng
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                Khác với bản đồ địa hình toàn tỉnh, phân hệ này phóng cận cảnh vào từng khu đô thị và
                dựng khối <strong className="text-white">3D từng ngôi nhà, tòa nhà</strong> theo cao độ
                nền đất thực tế (FABDEM 30m) để người dân trực tiếp nhìn thấy{' '}
                <strong className="text-amber-300">nước dâng tới mặt đường, tầng 1 hay mái nhà</strong>.
              </p>
            </div>

            <div className="flex flex-col items-stretch sm:items-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleLocateNearestZone}
                disabled={locating || readyZones.length === 0}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-600/25 transition cursor-pointer"
              >
                {locating ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Navigation className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{locating ? 'Đang dò vị trí GPS...' : 'Chọn Khu Vực Gần Tôi Nhất'}</span>
              </button>
              {locateMessage && (
                <p className="text-[11px] text-amber-300 max-w-xs text-right">{locateMessage}</p>
              )}
              <span className="text-[11px] text-slate-400">
                Chỉ tải dữ liệu khu vực bạn chọn — không làm nặng bản đồ chính
              </span>
            </div>
          </div>
        </section>

        {/* Ready Urban Zones Grid */}
        <section aria-labelledby="heading-ready-zones" className="space-y-3">
          <div className="flex items-center justify-between">
            <h3
              id="heading-ready-zones"
              className="text-sm sm:text-base font-bold text-white flex items-center gap-2"
            >
              <MapPin className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Khu Vực Đã Sẵn Sàng ({readyZones.length} đô thị trọng điểm)</span>
            </h3>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Nhấn vào khu vực bất kỳ để mở khung nhìn 3D nhà cửa
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {readyZones.map((zone) => (
              <button
                key={zone.id}
                type="button"
                onClick={() => onSelectZone(zone)}
                className="group text-left rounded-2xl bg-slate-900/90 hover:bg-slate-800/95 border border-slate-800 hover:border-amber-500/60 p-5 transition-all shadow-lg hover:shadow-amber-500/10 flex flex-col justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-base sm:text-lg font-extrabold text-white group-hover:text-amber-300 transition">
                          {zone.name}
                        </h4>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-700/60">
                          Sẵn sàng
                        </span>
                      </div>
                      <p className="text-xs text-cyan-300 font-medium mt-0.5">{zone.subtitle}</p>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-950/50 border border-amber-700/40 text-amber-400 group-hover:bg-amber-500 group-hover:text-white transition shrink-0">
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </div>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">{zone.floodProfileVi}</p>

                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 pt-1">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800 text-slate-200">
                      <Building2 className="w-3 h-3 text-amber-400" aria-hidden="true" />
                      {zone.buildingCount.toLocaleString('vi-VN')} công trình 3D
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800 text-sky-300">
                      <Waves className="w-3 h-3" aria-hidden="true" />
                      {zone.riverSystem}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800 font-mono text-slate-400">
                      ~{zone.fileSizeKb} KB
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400 truncate pr-3" title={zone.wardsSummary}>
                    {zone.wardsSummary}
                  </span>
                  <span className="font-bold text-amber-400 group-hover:translate-x-0.5 transition shrink-0">
                    Mở 3D →
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Upcoming Phase 2 Zones */}
        {upcomingZones.length > 0 && (
          <section aria-labelledby="heading-upcoming-zones" className="space-y-3 pt-2">
            <h3
              id="heading-upcoming-zones"
              className="text-xs sm:text-sm font-bold text-slate-400 flex items-center gap-2"
            >
              <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Khu Vực Mở Rộng Tiếp Theo (Giai Đoạn Sau)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {upcomingZones.map((zone) => (
                <div
                  key={zone.id}
                  className="rounded-xl bg-slate-900/45 border border-slate-800/70 p-3.5 opacity-75 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-300">{zone.name}</span>
                    <span className="px-1.5 py-0.5 rounded-md text-[9.5px] font-semibold bg-slate-800 text-slate-400">
                      Sắp có
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{zone.subtitle}</p>
                  <p className="text-[10px] text-slate-500 truncate">{zone.riverSystem}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Footnote disclaimer */}
        <div className="rounded-2xl bg-slate-900/60 border border-slate-800 px-4 py-3 flex items-start gap-2.5 text-[11px] text-slate-400">
          <Info className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            Dữ liệu hình khối nhà hợp nhất nguồn mở OpenStreetMap (ODbL) và Microsoft Global ML
            Building Footprints (2026) kết hợp cao độ địa hình FABDEM v1.2 (30m) nhằm trực quan hóa
            mức độ ngập cho cộng đồng. Cao độ nền thực tế từng hộ dân có thể chênh lệch nếu nhà đã
            tôn nền — luôn tuân theo hướng dẫn sơ tán của chính quyền địa phương.
          </p>
        </div>
      </div>
    </div>
  );
};

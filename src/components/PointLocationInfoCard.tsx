/**
 * src/components/PointLocationInfoCard.tsx
 * Khung Thông Tin Vị Trí Khi Người Dùng Nhấn Đúp Chuột Trên Bản Đồ 3D
 * Hiển thị: Khu vực hành chính, Nhiệt độ, Lượng mưa & Tình trạng đang ngập hay không.
 */

import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Thermometer,
  CloudRain,
  Waves,
  AlertTriangle,
  CheckCircle2,
  Navigation,
  RefreshCw,
  X,
  Droplets,
  Mountain,
  ShieldCheck,
} from 'lucide-react';
import type {
  PointInspectionData,
  PointFloodStatusCode,
  PointTerrainZoneType,
} from '../services/pointLocationInspectorService';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';
import { DataStatusBadge } from './DataStatusBadge';

export interface PointLocationInfoCardProps {
  data: PointInspectionData | null;
  onClose: () => void;
  onFlyToPoint: (coords: [number, number]) => void;
  onRefreshWeather: () => void;
}

const FLOOD_BANNER_STYLES: Record<
  PointFloodStatusCode,
  { container: string; dot: string; titleColor: string; badgeBg: string; badgeText: string }
> = {
  flooded: {
    container: 'bg-red-950/55 border-red-500/60',
    dot: 'bg-red-500 animate-pulse',
    titleColor: 'text-red-200',
    badgeBg: 'bg-red-600 text-white',
    badgeText: 'NGẬP',
  },
  dry: {
    container: 'bg-emerald-950/40 border-emerald-600/45',
    dot: 'bg-emerald-400',
    titleColor: 'text-emerald-200',
    badgeBg: 'bg-emerald-700/90 text-white',
    badgeText: 'KHÔNG NGẬP',
  },
  unfloodable: {
    container: 'bg-indigo-950/45 border-indigo-500/50',
    dot: 'bg-indigo-400',
    titleColor: 'text-indigo-200',
    badgeBg: 'bg-indigo-600/90 text-white',
    badgeText: 'KHÔNG THỂ NGẬP',
  },
  river: {
    container: 'bg-sky-950/50 border-sky-500/50',
    dot: 'bg-sky-400',
    titleColor: 'text-sky-200',
    badgeBg: 'bg-sky-600/90 text-white',
    badgeText: 'VÙNG NƯỚC',
  },
  lake: {
    container: 'bg-cyan-950/50 border-cyan-500/50',
    dot: 'bg-cyan-400',
    titleColor: 'text-cyan-200',
    badgeBg: 'bg-cyan-600/90 text-white',
    badgeText: 'VÙNG NƯỚC',
  },
  ocean: {
    container: 'bg-blue-950/50 border-blue-500/50',
    dot: 'bg-blue-400',
    titleColor: 'text-blue-200',
    badgeBg: 'bg-blue-600/90 text-white',
    badgeText: 'VÙNG NƯỚC',
  },
  outside: {
    container: 'bg-violet-950/45 border-violet-500/45',
    dot: 'bg-violet-400',
    titleColor: 'text-violet-200',
    badgeBg: 'bg-violet-600/80 text-white',
    badgeText: 'NGOÀI VÙNG MÔ PHỎNG',
  },
};

const ZONE_CHIP_STYLES: Record<PointTerrainZoneType, string> = {
  mountain: 'bg-indigo-950/80 text-indigo-200 border-indigo-500/45',
  river: 'bg-sky-950/80 text-sky-200 border-sky-500/45',
  ocean: 'bg-blue-950/80 text-blue-200 border-blue-500/45',
  lake: 'bg-cyan-950/80 text-cyan-200 border-cyan-500/45',
  land: 'bg-emerald-950/75 text-emerald-200 border-emerald-500/40',
};

interface OsmFacilityItem {
  name: string;
  category: 'hospital' | 'clinic' | 'school';
  lon: number;
  lat: number;
  elevationM: number | null;
}

let cachedOsmFacilitiesPromise: Promise<OsmFacilityItem[]> | null = null;
function loadOsmFacilitiesOnce(): Promise<OsmFacilityItem[]> {
  if (!cachedOsmFacilitiesPromise) {
    cachedOsmFacilitiesPromise = fetch('/data/osm_schools_hospitals_khanhhoa.geojson')
      .then((r) => (r.ok ? r.json() : null))
      .then((gj) => {
        const feats = Array.isArray(gj?.features) ? gj.features : [];
        return feats
          .filter((f: any) => f?.geometry?.type === 'Point' && Array.isArray(f.geometry.coordinates))
          .map((f: any) => ({
            name: String(f.properties?.name || 'Công trình OSM'),
            category: (f.properties?.category || 'school') as 'hospital' | 'clinic' | 'school',
            lon: Number(f.geometry.coordinates[0]),
            lat: Number(f.geometry.coordinates[1]),
            elevationM: typeof f.properties?.elevation_m === 'number' ? f.properties.elevation_m : null,
          }));
      })
      .catch(() => []);
  }
  return cachedOsmFacilitiesPromise;
}

function haversineMeters(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export const PointLocationInfoCard: React.FC<PointLocationInfoCardProps> = React.memo(({
  data,
  onClose,
  onFlyToPoint,
  onRefreshWeather,
}) => {
  const [nearestFacilities, setNearestFacilities] = useState<Array<OsmFacilityItem & { distanceM: number }>>([]);

  const pointLon = data?.lon;
  const pointLat = data?.lat;
  const isInsideKhanhHoa = data?.area.isInsideKhanhHoa ?? false;

  useEffect(() => {
    if (pointLon === undefined || pointLat === undefined || !isInsideKhanhHoa) {
      setNearestFacilities([]);
      return;
    }
    let cancelled = false;
    loadOsmFacilitiesOnce().then((items) => {
      if (cancelled || items.length === 0) return;
      const ranked = items
        .map((it) => ({ ...it, distanceM: Math.round(haversineMeters(pointLon, pointLat, it.lon, it.lat)) }))
        .filter((it) => it.distanceM <= 5000)
        .sort((a, b) => a.distanceM - b.distanceM)
        .slice(0, 3);
      setNearestFacilities(ranked);
    });
    return () => {
      cancelled = true;
    };
  }, [pointLon, pointLat, isInsideKhanhHoa]);

  if (!data) return null;

  const { lon, lat, elevationM, area, flood, weather, weatherLoading } = data;
  const style = FLOOD_BANNER_STYLES[flood.status] ?? FLOOD_BANNER_STYLES.dry;
  const hasNearbyFloodWarning =
    flood.status === 'dry' &&
    flood.nearestFloodDistanceM !== null &&
    flood.nearestFloodDistanceM <= 1000;

  return (
    <div
      className="w-full sm:w-[370px] glass-panel rounded-2xl border border-white/15 bg-slate-950/92 shadow-2xl text-slate-100 overflow-hidden pointer-events-auto select-none animate-in fade-in slide-in-from-left-2 duration-200"
      role="dialog"
      aria-label="Thông tin vị trí đã chọn trên bản đồ"
    >
      {/* Header */}
      <div className="px-3.5 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-slate-900/60">
        <div className="flex items-center gap-2 min-w-0">
          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${style.dot}`} />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              Thông Tin Vị Trí Đã Chọn
            </div>
            <div className="text-[10px] font-mono text-slate-400 flex items-center gap-2">
              <span>{lat.toFixed(4)}°N, {lon.toFixed(4)}°E</span>
              {elevationM !== null && (
                <span className="inline-flex items-center gap-0.5 text-cyan-300" title="Cao độ nội suy từ lưới FABDEM hạ mẫu ~247 m (làm tròn mét, sai số ±1–9 m theo địa hình)">
                  <Mountain className="w-2.5 h-2.5" />
                  ~{Math.round(elevationM)} m (±)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onFlyToPoint([lon, lat])}
            className="p-1.5 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800 transition"
            title="Bay camera tới sát vị trí này"
          >
            <Navigation className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRefreshWeather}
            disabled={weatherLoading}
            className="p-1.5 rounded-lg text-slate-300 hover:text-cyan-300 hover:bg-slate-800 transition disabled:opacity-40"
            title="Làm mới dữ liệu nhiệt độ & lượng mưa"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
            title="Đóng khung thông tin (Esc hoặc nhấn đúp bản đồ)"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3.5 space-y-2.5 max-h-[64vh] overflow-y-auto">
        {/* 1. Thuộc khu vực nào & Phân loại địa hình (Núi / Sông / Biển / Hồ / Đất) */}
        <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/8 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-cyan-400">
              <MapPin className="w-3 h-3 shrink-0" />
              <span>Khu vực</span>
            </div>
            <span
              className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                ZONE_CHIP_STYLES[flood.zoneType] ?? ZONE_CHIP_STYLES.land
              }`}
            >
              {flood.zoneLabel}
            </span>
          </div>
          <div className="text-xs font-bold text-white leading-snug">
            {area.displayAreaText}
          </div>
          {flood.waterBodyName && (
            <div className="text-[10px] text-sky-300 leading-snug">
              Đối tượng thủy văn: <span className="font-semibold">{flood.waterBodyName}</span>
            </div>
          )}
          {area.formerUnits && area.isInsideKhanhHoa && (
            <div className="text-[10px] text-slate-400 leading-snug">
              Địa bàn trước sáp nhập: <span className="text-slate-300">{area.formerUnits}</span>
            </div>
          )}
          <div className="text-[10px] text-slate-400 flex items-center justify-between gap-2 pt-0.5">
            <span className="truncate">
              Vùng: <span className="text-slate-200 font-medium">{area.subRegionName}</span>
            </span>
            {area.relatedRiver && (
              <span className="truncate text-sky-300/90" title={area.relatedRiver}>
                {area.relatedRiver.split('(')[0].trim()}
              </span>
            )}
          </div>
        </div>

        {/* 2. Nhiệt độ & Lượng mưa */}
        <div className="grid grid-cols-2 gap-2">
          {/* Nhiệt độ */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/8 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-amber-400">
              <Thermometer className="w-3 h-3 shrink-0" />
              <span>Nhiệt độ</span>
            </div>
            {weatherLoading && !weather ? (
              <div className="text-xs text-slate-400 animate-pulse py-1">Đang tải...</div>
            ) : weather ? (
              <>
                <div className="text-lg font-extrabold font-mono text-white leading-tight">
                  {weather.temperatureC.toFixed(1)}°C
                </div>
                <div className="text-[10px] text-slate-400 leading-snug">
                  Cảm giác <span className="text-slate-200 font-mono">{weather.apparentTemperatureC.toFixed(1)}°C</span>
                  {' · '}Ẩm <span className="text-slate-200 font-mono">{weather.humidityPct}%</span>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">Chưa có dữ liệu</div>
            )}
          </div>

          {/* Lượng mưa */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-white/8 space-y-1">
            <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider font-semibold text-sky-400">
              <CloudRain className="w-3 h-3 shrink-0" />
              <span>Lượng mưa</span>
            </div>
            {weatherLoading && !weather ? (
              <div className="text-xs text-slate-400 animate-pulse py-1">Đang tải...</div>
            ) : weather ? (
              <>
                <div className="text-lg font-extrabold font-mono text-cyan-300 leading-tight">
                  {weather.precipitation1hMm.toFixed(1)} <span className="text-xs font-normal text-slate-300">mm/1h</span>
                </div>
                <div className="text-[10px] text-slate-400 leading-snug">
                  24h: <span className="text-sky-200 font-mono">{weather.accumulated24hMm.toFixed(1)}mm</span>
                  {' · '}6h tới: <span className="text-indigo-300 font-mono">{weather.forecast6hMm.toFixed(1)}mm</span>
                </div>
              </>
            ) : (
              <div className="text-xs text-slate-400">Chưa có dữ liệu</div>
            )}
          </div>
        </div>

        {/* Mô tả thời tiết hiện tại */}
        {weather && (
          <div className="px-2.5 py-1.5 rounded-xl bg-slate-900/55 border border-white/5 flex items-center justify-between gap-2 text-[10px]">
            <span className="text-slate-300 truncate flex items-center gap-1.5">
              <Droplets className="w-3 h-3 text-cyan-400 shrink-0" />
              <span>{weather.rainStatusText} · {weather.weatherDescription}</span>
            </span>
            <span className="shrink-0 flex items-center gap-1.5">
              <DataStatusBadge
                status={weather.isLive ? 'model_forecast' : 'simulated'}
                customLabel={weather.isLive ? `Dự báo mô hình (${weather.fetchedAt})` : 'Mô phỏng giả lập'}
              />
            </span>
          </div>
        )}

        {/* 3. Đang ngập hay không */}
        <div
          className={`p-2.5 rounded-xl border space-y-1.5 ${
            hasNearbyFloodWarning
              ? 'bg-amber-950/40 border-amber-500/50'
              : style.container
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {flood.status === 'flooded' ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              ) : flood.status === 'unfloodable' ? (
                <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
              ) : flood.status === 'dry' ? (
                <CheckCircle2
                  className={`w-4 h-4 shrink-0 ${
                    hasNearbyFloodWarning ? 'text-amber-400' : 'text-emerald-400'
                  }`}
                />
              ) : (
                <Waves className="w-4 h-4 text-sky-400 shrink-0" />
              )}
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-300">
                Tình trạng ngập
              </span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              <DataStatusBadge status="simulated" />
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${style.badgeBg}`}>
                {style.badgeText}
              </span>
            </div>
          </div>

          <div className={`text-sm font-bold ${style.titleColor}`}>
            {flood.statusLabel}
          </div>

          <p className="text-[11px] text-slate-300 leading-relaxed">
            {flood.detailText}
          </p>

          {/* Đối chứng đúng/sai: Dâng phẳng (Chính) vs HAND (Đối chứng) */}
          {flood.planarHandCrossCheck && (
            <div className="p-2 rounded-lg bg-slate-950/75 border border-white/10 space-y-1">
              <div className="flex items-center justify-between gap-1.5 text-[10px]">
                <span className="font-semibold text-slate-300">
                  Dâng phẳng (Chính) ↔ Đối chứng HAND
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded font-bold ${
                    flood.planarHandCrossCheck.agreementStatus === 'agree_flooded'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : flood.planarHandCrossCheck.agreementStatus === 'agree_dry'
                        ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                        : flood.planarHandCrossCheck.agreementStatus === 'planar_only_fp_risk'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          : 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                  }`}
                >
                  {flood.planarHandCrossCheck.agreementLabelVi}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                <span>
                  Dâng phẳng: <strong className="text-cyan-300">{flood.planarHandCrossCheck.planarDepthM.toFixed(2)} m</strong> (WSE {flood.planarHandCrossCheck.planarWseM.toFixed(1)} m)
                </span>
                <span>
                  HAND: <strong className="text-purple-300">{flood.planarHandCrossCheck.handM.toFixed(1)} m</strong>
                </span>
              </div>
              <p className="text-[10px] text-slate-400 leading-snug">
                {flood.planarHandCrossCheck.explanationVi}
              </p>
              {/* Giải thích yếu tố chi phối theo Exact TreeSHAP (ML-2) */}
              <div className="pt-1 border-t border-white/5 text-[10px] text-indigo-200/90 leading-snug">
                <span className="font-semibold text-indigo-300">SHAP giải thích: </span>
                {flood.planarHandCrossCheck.planarFlooded
                  ? `Cao độ thấp (${flood.demElevationM.toFixed(1)} m, trọng số 58,1%) nằm dưới mực dâng phẳng ${flood.planarHandCrossCheck.planarWseM.toFixed(1)} m${flood.planarHandCrossCheck.handFlooded ? ` + khớp HAND thấp (${flood.planarHandCrossCheck.handM.toFixed(1)} m, 14,4%)` : ' (HAND cao hơn ngưỡng — cần kiểm tra đê bao)'}.`
                  : flood.planarHandCrossCheck.handFlooded
                    ? `HAND thấp (${flood.planarHandCrossCheck.handM.toFixed(1)} m, 14,4%) ven suối dốc làm tăng rủi ro cục bộ dù cao độ (${flood.demElevationM.toFixed(1)} m) trên mực dâng phẳng.`
                    : `Cao độ (${flood.demElevationM.toFixed(1)} m, trọng số 58,1%) và HAND (${flood.planarHandCrossCheck.handM.toFixed(1)} m, 14,4%) đều cao hơn ngưỡng tràn — giảm mạnh nguy cơ ngập.`}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 border-t border-white/10">
            <span>
              Mốc kiểm tra:{' '}
              <strong className="text-cyan-300 font-mono">
                {flood.isSimulationActive
                  ? `+${flood.timelineHour}h (Mô phỏng lũ)`
                  : 'Hiện tại (T0)'}
              </strong>
            </span>
            {flood.floodedNearbyPct > 0 && (
              <span>
                Ngập quanh 1km: <strong className="text-amber-300 font-mono">{flood.floodedNearbyPct}%</strong>
              </span>
            )}
          </div>

          <SimulationSafetyDisclaimer variant="compact" />
          {/* Công trình Trường học / Bệnh viện OSM gần vị trí kiểm tra nhất */}
          {nearestFacilities.length > 0 && (
            <div className="p-2 rounded-lg bg-slate-950/70 border border-white/10 space-y-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-300">
                Trường học / Y tế gần nhất (OSM, bán kính 5 km)
              </div>
              <div className="space-y-1">
                {nearestFacilities.map((fac, idx) => (
                  <div key={`${fac.name}-${idx}`} className="flex items-center justify-between gap-2 text-[10px] text-slate-300">
                    <span className="truncate">
                      {fac.category === 'hospital' ? '🏥' : fac.category === 'clinic' ? '🩺' : '🏫'} {fac.name}
                    </span>
                    <span className="font-mono text-cyan-300 shrink-0">
                      {fac.distanceM < 1000 ? `${fac.distanceM} m` : `${(fac.distanceM / 1000).toFixed(1)} km`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="text-[10px] text-slate-400/90 text-right pt-0.5">
            Nhấn chuột 2 lần vào bản đồ hoặc <span className="font-mono text-slate-300">Esc</span> để tắt khung
          </div>
        </div>
      </div>
    </div>
  );
});

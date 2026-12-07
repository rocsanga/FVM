/**
 * src/components/UserLocationConsentPrompt.tsx
 * Hộp thoại hỏi người dùng khi mở trang web: Có bật định vị GPS chính xác hay không.
 * Nếu chọn "Không", ẩn toàn bộ HUD vị trí; nếu chọn "Có", hiển thị chấm trên bản đồ
 * và chỉ mở bảng chi tiết khi người dùng chủ động bấm chọn xem.
 */

import React from 'react';
import { LocateFixed, X, Crosshair, RefreshCw } from 'lucide-react';
import {
  ENABLE_USER_LOCATION_FEATURE,
  type UserLocationConsent,
  type UserLocationPoint,
  type UserLocationStatus,
} from '../types/location.types';

export interface UserLocationConsentPromptProps {
  consent: UserLocationConsent;
  status: UserLocationStatus;
  userLocation: UserLocationPoint | null;
  errorMessage: string | null;
  isTimelineExpanded: boolean;
  isPinningMode: boolean;
  onAcceptLocation: () => void;
  onDeclineLocation: () => void;
  onTogglePinMode: () => void;
}

export const UserLocationConsentPrompt: React.FC<UserLocationConsentPromptProps> = React.memo(({
  consent,
  status,
  userLocation,
  errorMessage,
  isTimelineExpanded,
  isPinningMode,
  onAcceptLocation,
  onDeclineLocation,
  onTogglePinMode,
}) => {
  // Tạm thời ẩn tính năng định vị theo yêu cầu: không hiển thị hỏi vị trí khi mở trang web
  if (!ENABLE_USER_LOCATION_FEATURE) return null;

  // Đã từ chối -> ẩn hoàn toàn
  if (consent === 'declined') return null;

  const positionClass = isTimelineExpanded
    ? 'top-20 left-1/2 -translate-x-1/2'
    : 'bottom-4 left-1/2 -translate-x-1/2';

  // Đang ở chế độ ghim điểm khi chưa có location -> hiện gợi ý nhỏ
  if (consent === 'accepted' && isPinningMode && !userLocation) {
    return (
      <div className={`absolute ${positionClass} z-40 w-[calc(100%-1.5rem)] max-w-md pointer-events-auto select-none animate-in fade-in duration-200`}>
        <div className="glass-panel px-3.5 py-2 rounded-2xl border border-amber-500/45 bg-slate-950/92 shadow-2xl flex items-center gap-3 text-xs text-amber-200">
          <Crosshair className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Nhấp chuột vào vị trí bạn muốn kiểm tra trên bản đồ 3D</span>
          <button
            onClick={onTogglePinMode}
            className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-semibold transition"
          >
            Hủy
          </button>
        </div>
      </div>
    );
  }

  // Đã đồng ý và đã có tọa độ -> ẩn prompt để người dùng chủ động chọn xem
  if (consent === 'accepted' && (userLocation !== null || isPinningMode)) return null;

  // Trạng thái đang lấy GPS hoặc GPS lỗi sau khi người dùng chọn "Có"
  if (consent === 'accepted') {
    return (
      <div className={`absolute ${positionClass} z-40 w-[calc(100%-1.5rem)] max-w-md pointer-events-auto select-none animate-in fade-in duration-200`}>
        <div className="glass-panel px-3.5 py-2.5 rounded-2xl border border-white/15 bg-slate-950/92 shadow-2xl flex items-center gap-3 max-w-md">
          {status === 'locating' ? (
            <>
              <RefreshCw className="w-4 h-4 text-cyan-400 animate-spin shrink-0" />
              <span className="text-xs text-slate-200 font-medium">
                Đang xác định tọa độ GPS chính xác từ thiết bị...
              </span>
            </>
          ) : (
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs text-rose-200 leading-relaxed">
                  {errorMessage || 'Không thu được tọa độ GPS từ trình duyệt.'}
                </p>
                <button
                  onClick={onDeclineLocation}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
                  title="Ẩn toàn bộ HUD vị trí"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={onAcceptLocation}
                  className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-[11px] font-semibold transition flex items-center gap-1"
                >
                  <LocateFixed className="w-3 h-3" />
                  <span>Thử Lại GPS</span>
                </button>
                <button
                  onClick={onTogglePinMode}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-semibold transition flex items-center gap-1"
                >
                  <Crosshair className="w-3 h-3" />
                  <span>Ghim Điểm Trên Bản Đồ</span>
                </button>
                <button
                  onClick={onDeclineLocation}
                  className="px-2.5 py-1 rounded-lg text-slate-400 hover:text-white text-[11px] font-medium transition"
                >
                  Ẩn Vị Trí
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Trạng thái 'pending' lúc mới mở trang web: Cho người dùng chọn Có bật vị trí hay Không
  return (
    <div className={`absolute ${positionClass} z-40 w-[calc(100%-1.5rem)] max-w-lg pointer-events-auto select-none animate-in fade-in slide-in-from-bottom-2 duration-200`}>
      <div className="glass-panel px-4 py-3 rounded-2xl border border-cyan-500/35 bg-slate-950/92 shadow-2xl flex flex-col sm:flex-row sm:items-center gap-3 max-w-lg">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-xl bg-cyan-950/90 border border-cyan-600/50 text-cyan-400 shrink-0 mt-0.5">
            <LocateFixed className="w-4 h-4" />
          </div>
          <div className="space-y-0.5">
            <div className="text-xs font-bold text-white">
              Bạn có muốn bật định vị chính xác (GPS) trên bản đồ 3D?
            </div>
            <p className="text-[11px] text-slate-400 leading-snug">
              Gắn chấm vị trí thực tế để tra cứu ngập lụt xung quanh, mưa và gió tại chỗ. Tọa độ GPS chỉ xử lý cục bộ trên trình duyệt, không lưu trữ trên máy chủ.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 justify-end">
          <button
            onClick={onDeclineLocation}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold transition"
          >
            Không
          </button>
          <button
            onClick={onAcceptLocation}
            className="px-3.5 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-md shadow-cyan-600/30 whitespace-nowrap"
          >
            Bật Vị Trí
          </button>
        </div>
      </div>
    </div>
  );
});

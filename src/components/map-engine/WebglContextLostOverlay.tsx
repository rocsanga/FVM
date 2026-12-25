/**
 * src/components/map-engine/WebglContextLostOverlay.tsx
 * Thông báo khôi phục nhanh khi trình duyệt thu hồi WebGL Context (0 backdrop-blur)
 */

import React from 'react';

export const WebglContextLostOverlay: React.FC = React.memo(() => (
  <div
    role="alertdialog"
    aria-modal="true"
    aria-label="Thông báo khôi phục ngữ cảnh đồ họa 3D WebGL"
    className="absolute inset-0 z-50 flex items-center justify-center bg-slate-950/92 p-4"
  >
    <div className="glass-panel max-w-md w-full p-6 rounded-2xl border border-amber-500/40 text-center space-y-3 shadow-2xl">
      <div className="text-sm font-bold text-amber-300">
        Ngữ cảnh đồ họa 3D (WebGL) tạm bị trình duyệt thu hồi
      </div>
      <p className="text-xs text-slate-300 leading-relaxed">
        Thường xảy ra khi chuyển tab lâu trên điện thoại hoặc GPU thiết bị tự làm mới. Nhấn nút dưới để khôi phục sa bàn 3D ngay lập tức.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition shadow-lg"
      >
        Khôi phục Bản đồ 3D
      </button>
    </div>
  </div>
));

import React from 'react';
import {
  X,
  FileText,
  Printer,
  Download,
  ShieldAlert,
  AlertTriangle,
  PhoneCall,
  CheckCircle2,
  Calendar,
  Layers
} from 'lucide-react';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';

interface EmergencySitRepModalProps {
  isOpen: boolean;
  onClose: () => void;
  mapCanvasSnapshot: string | null;
  floodScenario: string | number;
  glofasDayOffset: number;
}

export const EmergencySitRepModal: React.FC<EmergencySitRepModalProps> = ({
  isOpen,
  onClose,
  mapCanvasSnapshot,
  floodScenario,
  glofasDayOffset
}) => {
  if (!isOpen) return null;

  const currentDate = new Date().toLocaleDateString('vi-VN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadSnapshot = () => {
    if (!mapCanvasSnapshot) return;
    const a = document.createElement('a');
    a.href = mapCanvasSnapshot;
    a.download = `FVM_SitRep_BanDoNgap_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="glass-panel w-full max-w-4xl rounded-3xl border-rose-500/30 bg-slate-950/95 p-3.5 sm:p-6 shadow-2xl space-y-4 sm:space-y-6 text-white max-h-[92dvh] overflow-y-auto custom-scrollbar print:bg-white print:text-black print:max-h-none print:shadow-none print:border-none">
        
        {/* Header Báo Cáo */}
        <div className="flex items-start justify-between gap-2 pb-3 sm:pb-4 border-b border-slate-800 print:border-black">
          <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="p-2 sm:p-3 rounded-2xl bg-rose-950 border border-rose-700/60 text-rose-400 print:bg-red-100 print:text-red-700 shrink-0">
              <ShieldAlert className="w-5 h-5 sm:w-6 sm:h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-[10px] sm:text-[11px] font-mono uppercase text-amber-400 tracking-wider font-semibold print:text-amber-700">
                BẢN TRÍCH XUẤT MÔ PHỎNG NGHIÊN CỨU — KHÔNG PHẢI BẢN TIN CẢNH BÁO CHÍNH THỨC
              </div>
              <h2 className="text-sm sm:text-lg font-bold text-slate-100 print:text-black">
                BÁO CÁO MÔ PHỎNG TÌNH HUỐNG LŨ LỤT &amp; HỒ CHỨA (THAM KHẢO)
              </h2>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-slate-400 print:text-gray-600 mt-0.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>Thời điểm trích xuất: {currentDate}</span>
                <span>•</span>
                <span>Khu vực: Tỉnh Khánh Hòa</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 print:hidden shrink-0">
            <button
              onClick={handlePrint}
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              title="In báo cáo hoặc lưu file PDF"
            >
              <Printer className="w-4 h-4 text-cyan-400" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Cảnh báo không sử dụng kết quả mô phỏng như kết luận an toàn cộng đồng */}
        <SimulationSafetyDisclaimer variant="banner" />

        {/* Snapshot Bản Đồ 3D Tình Huống */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-300 font-semibold print:text-black">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-cyan-400 print:text-blue-600" />
              Không Gian Bản Đồ 3D Thời Gian Thực (Chụp từ WebGL MapLibre Canvas):
            </span>
            {mapCanvasSnapshot && (
              <button
                onClick={handleDownloadSnapshot}
                className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 print:hidden"
              >
                <Download className="w-3 h-3" /> Tải ảnh PNG
              </button>
            )}
          </div>
          <div className="relative rounded-2xl overflow-hidden border border-slate-800 bg-slate-900/60 aspect-[16/8] flex items-center justify-center print:border-gray-400">
            {mapCanvasSnapshot ? (
              <img
                src={mapCanvasSnapshot}
                alt="Map Snapshot"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="text-center p-6 text-slate-400 text-xs">
                <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto mb-2" />
                Chưa chụp được khung hình Canvas WebGL (Hãy phóng to bản đồ và thử lại)
              </div>
            )}
          </div>
        </div>

        {/* Bảng tổng hợp số liệu trọng yếu */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 print:border-gray-300 print:bg-gray-50 space-y-2">
            <div className="text-xs font-bold text-slate-300 print:text-black flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              Tình Trạng Xả Lũ Hồ Chứa
            </div>
            <div className="text-xs space-y-1.5 text-slate-300 print:text-gray-800">
              <div className="flex justify-between">
                <span>Hồ Đá Bàn (Xã Bắc Ninh Hòa):</span>
                <span className="font-bold text-rose-400 font-mono">145 m³/s (Xả tràn)</span>
              </div>
              <div className="flex justify-between">
                <span>Hồ Hoa Sơn (Xã Tu Bông):</span>
                <span className="font-bold text-amber-400 font-mono">60 m³/s (Điều tiết)</span>
              </div>
              <div className="flex justify-between">
                <span>Hồ Sông Sắt (Xã Bác Ái Đông):</span>
                <span className="font-bold text-rose-400 font-mono">120 m³/s (Xả lũ)</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 print:border-gray-300 print:bg-gray-50 space-y-2">
            <div className="text-xs font-bold text-slate-300 print:text-black flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              Kịch Bản Dự Báo GloFAS
            </div>
            <div className="text-xs space-y-1.5 text-slate-300 print:text-gray-800">
              <div className="flex justify-between">
                <span>Kịch bản hiện tại:</span>
                <span className="font-bold text-cyan-400 capitalize">{floodScenario}</span>
              </div>
              <div className="flex justify-between">
                <span>Độ dời dự báo:</span>
                <span className="font-bold text-emerald-400 font-mono">+{glofasDayOffset} Ngày (Đỉnh lũ)</span>
              </div>
              <div className="flex justify-between">
                <span>Vùng nguy cơ cực hạn:</span>
                <span className="font-bold text-rose-400">Xã Diên Khánh & Phường Nha Trang</span>
              </div>
            </div>
          </div>

          <div className="p-3.5 rounded-2xl bg-slate-900/80 border border-slate-800 print:border-gray-300 print:bg-gray-50 space-y-2">
            <div className="text-xs font-bold text-slate-300 print:text-black flex items-center gap-1.5">
              <PhoneCall className="w-4 h-4 text-cyan-400" />
              Đường Dây Nóng Khẩn Cấp
            </div>
            <div className="text-xs space-y-1 text-slate-300 print:text-gray-800">
              <div>
                BCH PCTT Khánh Hòa (Cơ sở 1):{' '}
                <a href="tel:02583822944" className="font-bold text-cyan-300 font-mono">0258.3822944</a>
              </div>
              <div>
                BCH PCTT Khánh Hòa (Cơ sở 2):{' '}
                <a href="tel:02593822851" className="font-bold text-cyan-300 font-mono">0259.3822851</a>
              </div>
              <div>
                Tổng đài Cứu hộ Quốc gia:{' '}
                <span className="font-bold text-rose-400 font-mono">112 / 114</span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 print:hidden">
          <div className="text-xs text-slate-400">
            Hệ thống FVM 3D Hydraulic Engine • Tài liệu mô phỏng tham khảo (không thay thế bản tin BCH PCTT)
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-300 transition"
            >
              Đóng
            </button>
            <button
              onClick={handlePrint}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-bold text-white transition flex items-center gap-2 shadow-lg shadow-rose-900/40"
            >
              <FileText className="w-4 h-4" />
              In / Xuất Báo Cáo PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

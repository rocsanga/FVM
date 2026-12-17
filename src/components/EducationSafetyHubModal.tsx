/**
 * src/components/EducationSafetyHubModal.tsx
 * Phân Hệ Giáo Dục – Phổ Cập & An Toàn Lũ Lụt (Giai đoạn 5)
 *
 * Bao gồm 5 học phần tương tác:
 *  1. Bài học trực quan về địa hình & lũ lụt Khánh Hòa (3 chuyên đề)
 *  2. Thí nghiệm ảo (Virtual Flood Lab): Mực nước Dâng phẳng + Mưa + Độ ẩm đất + Rừng/Đô thị + Đối chứng HAND
 *  3. Quiz kiểm tra kiến thức (8 câu) & Từ điển thuật ngữ thủy văn
 *  4. Hướng dẫn an toàn Trước–Trong–Sau lũ, Checklist vật dụng khẩn cấp, Danh bạ cứu hộ & Chế độ chữ lớn/tương phản cao
 *  5. Chế độ Giáo viên: Bộ bài giảng & Phiếu bài tập THPT (Xuất/In PDF chuẩn A4)
 */

import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  FlaskConical,
  HelpCircle,
  ShieldAlert,
  FileText,
  X,
  Printer,
  CheckCircle2,
  BookOpen,
  PhoneCall,
  Eye,
  Layers,
  Compass,
  RotateCcw,
} from 'lucide-react';
import { SimulationSafetyDisclaimer } from './SimulationSafetyDisclaimer';

export interface EducationSafetyHubModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFlyToCoords?: (coords: [number, number], zoom?: number) => void;
  onApplyVirtualLabTo3D?: (params: {
    planarWaterLevel_m: number;
    handCrossCheckRise_m: number;
    enforceConnectivity: boolean;
    coastalTideOffset_m: number;
  }) => void;
}

const LESSONS = [
  {
    id: 'terrain',
    title: 'Chuyên đề 1: Vì sao Khánh Hòa hay có lũ lớn?',
    badge: 'Địa lý tự nhiên',
    coords: [108.95, 12.22] as [number, number],
    summary:
      'Địa hình núi cao sát biển (Hòn Giao 2.062 m, Hòn Bà 1.578 m) chỉ cách bờ biển 30–50 km khiến sông Cái Nha Trang, sông Dinh Ninh Hòa và sông Cái Phan Rang đều ngắn, dốc lớn. Khi bão hoặc không khí lạnh kết hợp nhiễu động gió Đông gây mưa >200 mm/24h, nước từ thượng nguồn dồn về đồng bằng hạ lưu chỉ trong 6–14 giờ.',
    bullets: [
      'Độ che phủ rừng toàn tỉnh theo ESA WorldCover 10 m đạt ~68,96% ở miền núi, nhưng đồng bằng hạ lưu Nha Trang – Diên Khánh – Ninh Hòa tập trung dân cư dày và cao độ chỉ 1–5 m.',
      'Khi mưa cực đoan trùng kỳ triều cường ven biển (+1,2 đến +1,86 m MSL), khả năng thoát lũ ra Biển Đông bị chậm lại rõ rệt.',
    ],
  },
  {
    id: 'mechanisms',
    title: 'Chuyên đề 2: Phân biệt 3 cơ chế lũ (Lũ quét – Ngập hạ lưu – Triều cường)',
    badge: 'Vật lý thủy văn',
    coords: [109.152, 12.282] as [number, number],
    summary:
      'Không phải mọi trận ngập đều có cùng cơ chế. Hiểu đúng cơ chế giúp chọn đúng biện pháp phòng tránh và đọc bản đồ 3D chính xác.',
    bullets: [
      'Lũ quét / Sạt lở (Khánh Vĩnh, Khánh Sơn, đèo dốc): xảy ra cực nhanh (< 1–3 giờ) do mưa cường độ rất lớn trên sườn dốc; cần di dời khỏi khe suối và chân taluy ngay.',
      'Ngập lụt sông hạ lưu (Diên Khánh, Vĩnh Phương, Ninh Hòa, Phan Rang): nước sông tràn bãi bồi, dâng chậm hơn (6–24 giờ) nhưng ngập sâu 1–3 m và kéo dài nhiều ngày.',
      'Triều cường kết hợp mưa nội đô (Nha Trang, Cam Ranh): mực nước biển dâng cản trở cống tiêu thoát gây ngập cục bộ các tuyến đường trũng.',
    ],
  },
  {
    id: 'planar_hand',
    title: 'Chuyên đề 3: Mô phỏng Dâng phẳng (Chính) kết hợp Đối chứng HAND & Dữ liệu mở',
    badge: 'Khoa học dữ liệu',
    coords: [109.094, 12.261] as [number, number],
    summary:
      'Không có số liệu trạm đo nhà nước, hệ thống FVM 3D sử dụng 100% nguồn mở (FABDEM 30 m, ESA WorldCover 10 m, GloFAS, Open-Meteo, Sentinel-1 SAR) và đo đạc trung thực bằng đối chứng chéo.',
    bullets: [
      'Dâng phẳng + Nối thông thủy lực 2-Pass (Phương pháp chính): nâng mặt nước phẳng WSE trên FABDEM 30 m kết hợp triều cường, lọc bỏ các hố trũng cô lập không có đường nước vào.',
      'HAND (Height Above Nearest Drainage — Đối chứng đúng/sai): đo độ cao tương đối so với lòng sông gần nhất; giúp phát hiện vùng nghi ngờ ngập ảo (FP) ở nội đồng và vùng dốc thượng lưu (FN) nơi mặt nước nghiêng.',
    ],
  },
];

const QUIZ_QUESTIONS = [
  {
    q: 'Vì sao thời gian lũ dồn từ thượng nguồn về hạ lưu Sông Cái Nha Trang rất nhanh (khoảng 6–14 giờ)?',
    options: [
      'Do sông rất dài và chảy qua nhiều đồng bằng rộng',
      'Do địa hình núi cao sát biển, lòng sông ngắn và độ dốc lớn',
      'Do nước biển luôn cao hơn đỉnh núi',
      'Do nhiệt độ mùa mưa cao hơn mùa khô',
    ],
    answer: 1,
    explain: 'Núi cao (1.500–2.000 m) chỉ cách biển 30–50 km làm độ dốc lưu vực lớn, nước mưa tập trung cực nhanh.',
  },
  {
    q: 'Trong FVM 3D, vai trò của phương pháp Dâng phẳng (kết hợp nối thông) và HAND là gì?',
    options: [
      'Dâng phẳng là mô phỏng ngập chính; HAND là dữ liệu đối chứng đúng/sai',
      'Chỉ dùng HAND và bỏ hoàn toàn cao độ DEM',
      'Cả hai đều là mạng nơ-ron sâu LSTM',
      'Dâng phẳng chỉ dùng để dự báo gió',
    ],
    answer: 0,
    explain: 'Dâng phẳng + nối thông 2-Pass làm mô phỏng ngập chính trên 3D; HAND dùng để so sánh chéo phát hiện sai lệch FP/FN.',
  },
  {
    q: 'Vì sao dùng nền địa hình FABDEM 30 m (DTM) tốt hơn DSM thông thường khi mô phỏng ngập?',
    options: [
      'FABDEM có màu sắc đẹp hơn trên màn hình',
      'FABDEM đã loại bỏ chiều cao tán cây rừng và khối nhà đô thị (trung bình +5,25 m ở Khánh Hòa)',
      'FABDEM chỉ đo độ sâu dưới biển',
      'DSM không có dữ liệu cho Việt Nam',
    ],
    answer: 1,
    explain: 'Đối chứng GĐ1 tại Nha Trang–Ninh Hòa cho thấy Copernicus DSM cao hơn FABDEM trung bình +7,18 m ở rừng và +1,58 m ở đô thị.',
  },
  {
    q: 'Lưu lượng sông từ Open-Meteo Flood API (GloFAS 5 km) có bản chất là gì?',
    options: [
      'Số liệu đo trực tiếp bằng thước đo tại từng cây cầu',
      'Lưu lượng mô phỏng từ mô hình thủy văn toàn cầu, cần đọc kèm dải bất định p25–p75',
      'Số liệu đo mưa bằng radar thời tiết',
      'Độ mặn của nước biển',
    ],
    answer: 1,
    explain: 'GloFAS là lưu lượng mô phỏng trên ô lưới 5 km; chuẩn hóa theo tỷ lệ Q/Q_RP5 và báo cáo kèm p25–p75.',
  },
  {
    q: 'Khi tỷ lệ bê tông hóa (đô thị) tăng lên và diện tích rừng đầu nguồn giảm đi, dòng chảy mặt khi mưa lớn sẽ thay đổi thế nào?',
    options: [
      'Giảm đi vì bê tông thấm nước tốt hơn rừng',
      'Không thay đổi',
      'Tăng mạnh và đạt đỉnh lũ sớm hơn do giảm thấm và giảm giữ nước bề mặt',
      'Nước mưa bốc hơi hết trước khi chạm đất',
    ],
    answer: 2,
    explain: 'Chỉ số đường cong dòng chảy (SCS-CN) của đô thị cao hơn rừng rất nhiều, làm tỷ lệ nước chảy tràn tăng vọt.',
  },
  {
    q: 'Ảnh vệ tinh Sentinel-1 SAR có ưu điểm vượt trội nào khi theo dõi lũ bão?',
    options: [
      'Dùng sóng radar băng C xuyên qua mây mù dày đặc ngày và đêm',
      'Chỉ chụp được khi trời nắng hoàn toàn không có mây',
      'Đo trực tiếp độ sâu chính xác từng milimét trong nhà',
      'Không bị ảnh hưởng bởi mặt nước biển',
    ],
    answer: 0,
    explain: 'Radar khẩu độ tổng hợp (SAR) xuyên mây bão tốt; tuy nhiên cần loại mặt nước thường trực (JRC GSW) và lưu ý hạn chế ở đô thị nhà cao tầng dày.',
  },
  {
    q: 'Khi nước lũ dâng nhanh qua đường ngập sâu > 0,5 m và chảy xiết, hành động AN TOÀN nhất là gì?',
    options: [
      'Cố lái xe máy đi nhanh qua đoạn ngập để về nhà',
      'Dừng lại, không lội hoặc lái xe qua dòng nước chảy xiết; di chuyển lên điểm cao/trú ẩn an toàn',
      'Đứng sát mép cầu để quay video cận cảnh',
      'Tắt điện thoại để tiết kiệm pin và không báo cho ai',
    ],
    answer: 1,
    explain: 'Chỉ cần tích vận tốc × độ sâu v·h ≥ 0,64 m²/s là đủ cuốn trôi người đi bộ và xe máy.',
  },
  {
    q: 'Số điện thoại tổng đài quốc gia tiếp nhận sự cố khẩn cấp, tìm kiếm cứu nạn 24/7 tại Việt Nam là gì?',
    options: ['1080', '112', '1800', '1900'],
    answer: 1,
    explain: '112 là đầu số tìm kiếm cứu nạn quốc gia (bên cạnh 113 Công an, 114 Cứu hỏa – Cứu nạn, 115 Cấp cứu y tế).',
  },
];

const GLOSSARY = [
  { term: 'Dâng phẳng (Planar / Bathtub)', def: 'Nâng mặt nước phẳng ở cao trình WSE trên nền địa hình DEM (độ sâu = WSE − DEM), kết hợp lọc nối thông thủy lực 2-Pass để tránh hồ trũng cô lập.' },
  { term: 'HAND (Height Above Nearest Drainage)', def: 'Độ cao tương đối của một điểm so với lòng sông/suối gần nhất chảy qua nó; dùng làm dữ liệu đối chứng đúng/sai với Dâng phẳng.' },
  { term: 'Chu kỳ lặp (RP2, RP5, RP20)', def: 'Mức lũ trung bình lặp lại 1 lần sau 2, 5 hoặc 20 năm (xác suất vượt ngưỡng mỗi năm lần lượt là 50%, 20% và 5%).' },
  { term: 'Báo động 1 / 2 / 3 (BĐ1–BĐ3)', def: 'Các ngưỡng mực nước tại trạm thủy văn theo quy định phòng chống thiên tai Việt Nam (BĐ3 là mức lũ nguy hiểm, ngập diện rộng).' },
  { term: 'Lưu lượng (m³/s)', def: 'Thể tích nước (mét khối) chảy qua mặt cắt ngang của lòng sông trong 1 giây.' },
  { term: 'FABDEM vs DSM', def: 'DSM gồm cả tán cây và mái nhà; FABDEM là mô hình bề mặt đất trần (DTM) đã bóc tách cây và nhà khỏi Copernicus DEM 30 m.' },
  { term: 'GloFAS (p25–p75)', def: 'Hệ thống dự báo lũ toàn cầu của Copernicus; dải phân vị p25–p75 phản ánh khoảng bất định giữa các thành viên tổ hợp dự báo.' },
  { term: 'Sentinel-1 SAR', def: 'Vệ tinh radar băng C của ESA có khả năng chụp xuyên mây bão để xác định vùng ngập thực tế trên mặt đất.' },
  { term: 'JRC Global Surface Water', def: 'Bản đồ tần suất mặt nước 1984–2021 (30 m), dùng ngưỡng occurrence ≥ 50% để loại sông/hồ thường trực khỏi nhãn vùng ngập.' },
  { term: 'Hysteresis (Chống nhấp nháy)', def: 'Cơ chế tăng mức cảnh báo ngay lập tức nhưng chỉ hạ mức khi điều kiện an toàn duy trì liên tục ≥ 2 chu kỳ (6 giờ).' },
];

const EMERGENCY_CHECKLIST_ITEMS = [
  { id: 'water', label: 'Nước uống đóng chai (tối thiểu 2–3 lít/người/ngày cho 3 ngày)' },
  { id: 'food', label: 'Lương thực khô không cần nấu (lương khô, bánh mì, đồ hộp, sữa)' },
  { id: 'docs', label: 'Giấy tờ tùy thân, sổ hộ khẩu/CCCD, giấy tờ nhà bọc kín trong túi chống nước' },
  { id: 'power', label: 'Pin sạc dự phòng đầy 100%, đèn pin, còi cứu hộ & radio/điện thoại' },
  { id: 'med', label: 'Túi sơ cứu y tế cơ bản, thuốc men cá nhân, áo mưa & áo phao' },
  { id: 'poweroff', label: 'Biết vị trí cầu dao tổng điện & van khóa gas để ngắt khi nước tràn vào nhà' },
];

export const EducationSafetyHubModal: React.FC<EducationSafetyHubModalProps> = ({
  isOpen,
  onClose,
  onFlyToCoords,
  onApplyVirtualLabTo3D,
}) => {
  const [activeTab, setActiveTab] = useState<'lessons' | 'lab' | 'quiz' | 'safety' | 'teacher'>('lessons');

  // Virtual Flood Lab states
  const [labRain24h, setLabRain24h] = useState<number>(180);
  const [labSoilWet, setLabSoilWet] = useState<number>(70);
  const [labForestPct, setLabForestPct] = useState<number>(68);
  const [labUrbanPct, setLabUrbanPct] = useState<number>(8);
  const [labHandOverlay, setLabHandOverlay] = useState<boolean>(false);

  // Quiz states
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [glossaryQuery, setGlossaryQuery] = useState<string>('');

  // Safety checklist & Accessibility (chữ lớn + tương phản cao)
  const [checkedKit, setCheckedKit] = useState<Record<string, boolean>>(() => {
    try {
      return JSON.parse(localStorage.getItem('fvm_emergency_kit_v1') || '{}');
    } catch {
      return {};
    }
  });
  const [largeHighContrast, setLargeHighContrast] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fvm_accessible_large') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('fvm-accessible-large', largeHighContrast);
    try {
      localStorage.setItem('fvm_accessible_large', largeHighContrast ? '1' : '0');
    } catch {
      // bỏ qua
    }
  }, [largeHighContrast]);

  // Tính toán mô hình vật lý đơn giản SCS-CN cho Thí nghiệm ảo
  const labPhysics = useMemo(() => {
    const otherPct = Math.max(0, 100 - labForestPct - labUrbanPct);
    // CN cơ sở theo tỷ lệ lớp phủ (Rừng ~58, Nông nghiệp/Cỏ ~74, Đô thị ~92)
    const baseCn = (labForestPct * 58 + otherPct * 74 + labUrbanPct * 92) / 100;
    // Hiệu chỉnh theo độ ẩm đất ban đầu (AMC I -> AMC III)
    const soilAdj = ((labSoilWet - 50) / 50) * 10;
    const cn = Math.max(45, Math.min(96, baseCn + soilAdj));
    const sMm = 25400 / cn - 254;
    const iaMm = 0.2 * sMm;
    const runoffMm = labRain24h > iaMm ? ((labRain24h - iaMm) ** 2) / (labRain24h - iaMm + sMm) : 0;
    const runoffRatioPct = labRain24h > 0 ? (runoffMm / labRain24h) * 100 : 0;
    // Quy đổi sang mực nước Dâng phẳng ước tính (WSE 1.5..8.5 m) & ngưỡng HAND đối chứng
    const estPlanarWseM = Number(Math.min(8.5, Math.max(1.5, 1.8 + runoffMm * 0.028)).toFixed(1));
    const estHandRefM = Number(Math.max(1.0, estPlanarWseM * 0.63).toFixed(1));
    const estLeadHours = Number(Math.max(4.5, 13.5 - (labUrbanPct * 0.09) - (labSoilWet * 0.03)).toFixed(1));
    return {
      cn: Number(cn.toFixed(1)),
      runoffMm: Number(runoffMm.toFixed(1)),
      runoffRatioPct: Number(runoffRatioPct.toFixed(1)),
      estPlanarWseM,
      estHandRefM,
      estLeadHours,
    };
  }, [labRain24h, labSoilWet, labForestPct, labUrbanPct]);

  const quizScore = useMemo(() => {
    let correct = 0;
    QUIZ_QUESTIONS.forEach((item, idx) => {
      if (quizAnswers[idx] === item.answer) correct++;
    });
    return correct;
  }, [quizAnswers]);

  const filteredGlossary = useMemo(() => {
    const q = glossaryQuery.trim().toLowerCase();
    if (!q) return GLOSSARY;
    return GLOSSARY.filter((g) => g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
  }, [glossaryQuery]);

  if (!isOpen) return null;

  const toggleKitItem = (id: string) => {
    setCheckedKit((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem('fvm_emergency_kit_v1', JSON.stringify(next));
      } catch {
        // bỏ qua
      }
      return next;
    });
  };

  const handleToggleHandCompare = () => {
    const next = !labHandOverlay;
    setLabHandOverlay(next);
    window.dispatchEvent(new CustomEvent('fvm:toggle-planar-hand-map', { detail: { visible: next } }));
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 animate-in fade-in duration-200 print:static print:bg-white print:p-0">
      <div className="bg-slate-900/95 border border-emerald-500/40 rounded-3xl max-w-5xl w-full max-h-[92dvh] flex flex-col shadow-2xl text-slate-100 overflow-hidden print:max-h-none print:border-0 print:shadow-none print:bg-white print:text-black">
        {/* Header */}
        <div className="shrink-0 p-3.5 sm:p-5 border-b border-slate-800 flex items-start sm:items-center justify-between gap-2 bg-emerald-950/30 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2.5 rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-lg font-bold text-white truncate">
                Trung Tâm Giáo Dục, Thí Nghiệm Ảo &amp; An Toàn Lũ Khánh Hòa
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400">
                Dành cho Học sinh THPT, Giáo viên &amp; Người dân • Hỗ trợ hoạt động Offline (PWA)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setLargeHighContrast((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border flex items-center gap-1.5 transition ${
                largeHighContrast
                  ? 'bg-amber-500 text-slate-950 border-amber-300'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-amber-400/60'
              }`}
              title="Bật/tắt chế độ chữ lớn & tương phản cao cho người lớn tuổi"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{largeHighContrast ? 'Chữ lớn: BẬT' : 'Chữ lớn'}</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 transition"
              title="Đóng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab bar */}
        <div className="shrink-0 flex border-b border-slate-800 px-3 sm:px-5 bg-slate-950/50 gap-1.5 overflow-x-auto no-scrollbar text-xs font-semibold print:hidden">
          {[
            { id: 'lessons', label: 'Bài Học Khánh Hòa', icon: BookOpen },
            { id: 'lab', label: 'Thí Nghiệm Ảo (Dâng phẳng ↔ HAND)', icon: FlaskConical },
            { id: 'quiz', label: `Quiz (${quizScore}/${QUIZ_QUESTIONS.length}) & Từ Điển`, icon: HelpCircle },
            { id: 'safety', label: 'An Toàn & Cứu Hộ', icon: ShieldAlert },
            { id: 'teacher', label: 'Giáo Viên (Xuất PDF)', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id as any)}
                className={`py-3 px-3.5 flex items-center gap-1.5 border-b-2 transition whitespace-nowrap ${
                  active
                    ? 'border-emerald-400 text-emerald-300 bg-emerald-950/30'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-sm print:overflow-visible print:p-4">
          <div className="print:hidden">
            <SimulationSafetyDisclaimer variant="compact" />
          </div>

          {/* TAB 1: BÀI HỌC TƯƠNG TÁC */}
          {activeTab === 'lessons' && (
            <div className="space-y-4">
              {LESSONS.map((ls) => (
                <div key={ls.id} className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        {ls.badge}
                      </span>
                      <h3 className="font-bold text-white text-sm sm:text-base">{ls.title}</h3>
                    </div>
                    {onFlyToCoords && (
                      <button
                        onClick={() => {
                          onFlyToCoords(ls.coords, 11.5);
                          onClose();
                        }}
                        className="px-2.5 py-1 rounded-lg bg-sky-950/80 hover:bg-sky-900 border border-sky-700/60 text-sky-300 text-xs font-semibold flex items-center gap-1"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Xem trên 3D</span>
                      </button>
                    )}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{ls.summary}</p>
                  <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-5">
                    {ls.bullets.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: THÍ NGHIỆM ẢO (VIRTUAL FLOOD LAB) */}
          {activeTab === 'lab' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-sky-950/35 border border-sky-700/50 space-y-1">
                <div className="font-bold text-sky-300 text-sm">
                  Thí nghiệm ảo Thủy văn SCS-CN → Mực nước Dâng phẳng (Chính) ↔ Đối chứng HAND
                </div>
                <p className="text-xs text-slate-300">
                  Kéo các thanh trượt lượng mưa, độ ẩm đất và độ che phủ rừng/đô thị để quan sát cách dòng chảy sinh ra (CN) thay đổi mực nước dâng phẳng và tốc độ tập trung lũ.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3.5 text-xs">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300 font-semibold">Lượng mưa 24 giờ</span>
                      <span className="font-mono font-bold text-cyan-300">{labRain24h} mm</span>
                    </div>
                    <input type="range" min={0} max={400} step={10} value={labRain24h} onChange={(e) => setLabRain24h(Number(e.target.value))} className="w-full accent-cyan-400" />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300 font-semibold">Độ ẩm đất ban đầu (trước mưa)</span>
                      <span className="font-mono font-bold text-sky-300">{labSoilWet}%</span>
                    </div>
                    <input type="range" min={20} max={100} step={5} value={labSoilWet} onChange={(e) => setLabSoilWet(Number(e.target.value))} className="w-full accent-sky-400" />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300 font-semibold">Tỷ lệ che phủ rừng (Khánh Hòa hiện tại ~69%)</span>
                      <span className="font-mono font-bold text-emerald-300">{labForestPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={85}
                      step={1}
                      value={labForestPct}
                      onChange={(e) => {
                        const f = Number(e.target.value);
                        setLabForestPct(f);
                        if (f + labUrbanPct > 95) setLabUrbanPct(Math.max(2, 95 - f));
                      }}
                      className="w-full accent-emerald-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-300 font-semibold">Tỷ lệ đô thị hóa / bê tông hóa</span>
                      <span className="font-mono font-bold text-amber-300">{labUrbanPct}%</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={60}
                      step={1}
                      value={labUrbanPct}
                      onChange={(e) => {
                        const u = Number(e.target.value);
                        setLabUrbanPct(u);
                        if (u + labForestPct > 95) setLabForestPct(Math.max(10, 95 - u));
                      }}
                      className="w-full accent-amber-400"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 flex flex-col justify-between space-y-3">
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Chỉ số dòng chảy SCS-CN</div>
                      <div className="text-lg font-mono font-extrabold text-white">{labPhysics.cn}</div>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                      <div className="text-[11px] text-slate-400">Lượng nước chảy tràn</div>
                      <div className="text-lg font-mono font-extrabold text-cyan-300">
                        {labPhysics.runoffMm} mm <span className="text-xs font-normal text-slate-400">({labPhysics.runoffRatioPct}%)</span>
                      </div>
                    </div>
                    <div className="p-3 rounded-xl bg-sky-950/50 border border-sky-700/50">
                      <div className="text-[11px] text-sky-300">Mực nước Dâng phẳng (Chính)</div>
                      <div className="text-lg font-mono font-extrabold text-sky-200">WSE {labPhysics.estPlanarWseM} m</div>
                    </div>
                    <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-700/50">
                      <div className="text-[11px] text-purple-300">Ngưỡng HAND (Đối chứng)</div>
                      <div className="text-lg font-mono font-extrabold text-purple-200">h = {labPhysics.estHandRefM} m</div>
                    </div>
                  </div>

                  <div className="text-xs text-slate-300 bg-slate-900/70 p-2.5 rounded-xl border border-slate-800">
                    ⏱ Thời gian tập trung lũ ước tính về hạ lưu: <strong className="font-mono text-amber-300">~{labPhysics.estLeadHours} giờ</strong>.
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {onApplyVirtualLabTo3D && (
                      <button
                        onClick={() => {
                          onApplyVirtualLabTo3D({
                            planarWaterLevel_m: labPhysics.estPlanarWseM,
                            handCrossCheckRise_m: labPhysics.estHandRefM,
                            enforceConnectivity: true,
                            coastalTideOffset_m: 0.56,
                          });
                          onClose();
                        }}
                        className="flex-1 px-3 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold transition"
                      >
                        Áp dụng lên Sa bàn 3D (WSE {labPhysics.estPlanarWseM} m)
                      </button>
                    )}
                    <button
                      onClick={handleToggleHandCompare}
                      className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition ${
                        labHandOverlay
                          ? 'bg-emerald-600 border-emerald-400 text-white'
                          : 'bg-slate-900 border-emerald-700/60 text-emerald-300 hover:bg-emerald-950/60'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>{labHandOverlay ? 'Tắt lớp đối chứng HAND' : 'Bật lớp đối chứng HAND'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: QUIZ & TỪ ĐIỂN THUẬT NGỮ */}
          {activeTab === 'quiz' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-emerald-950/35 border border-emerald-700/50">
                <div className="text-xs sm:text-sm font-bold text-emerald-200">
                  Trắc nghiệm Kiến thức Lũ Khánh Hòa &amp; Khoa học Dữ liệu — Điểm hiện tại: {quizScore} / {QUIZ_QUESTIONS.length}
                </div>
                <button
                  onClick={() => setQuizAnswers({})}
                  className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Làm lại</span>
                </button>
              </div>

              <div className="space-y-3">
                {QUIZ_QUESTIONS.map((item, idx) => {
                  const chosen = quizAnswers[idx];
                  const answered = chosen !== undefined;
                  return (
                    <div key={idx} className="p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2 text-xs">
                      <div className="font-bold text-white">
                        Câu {idx + 1}: {item.q}
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {item.options.map((opt, oidx) => {
                          const isSelected = chosen === oidx;
                          const isCorrect = oidx === item.answer;
                          let cls = 'bg-slate-900 border-slate-800 text-slate-300 hover:border-sky-500/60';
                          if (answered) {
                            if (isCorrect) cls = 'bg-emerald-950/70 border-emerald-500 text-emerald-200 font-semibold';
                            else if (isSelected) cls = 'bg-rose-950/70 border-rose-500 text-rose-200';
                          }
                          return (
                            <button
                              key={oidx}
                              onClick={() => setQuizAnswers((prev) => ({ ...prev, [idx]: oidx }))}
                              className={`p-2 rounded-xl border text-left transition ${cls}`}
                            >
                              {String.fromCharCode(65 + oidx)}. {opt}
                            </button>
                          );
                        })}
                      </div>
                      {answered && (
                        <div className="text-[11px] text-cyan-200 bg-cyan-950/30 border border-cyan-800/40 p-2 rounded-lg">
                          💡 {item.explain}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Từ điển thuật ngữ */}
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-cyan-300 uppercase text-xs">Từ điển thuật ngữ Thủy văn – Địa hình – AI</div>
                  <input
                    type="text"
                    value={glossaryQuery}
                    onChange={(e) => setGlossaryQuery(e.target.value)}
                    placeholder="Lọc thuật ngữ (VD: HAND, GloFAS, RP5)..."
                    className="bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-white w-full sm:w-64"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                  {filteredGlossary.map((g) => (
                    <div key={g.term} className="p-2.5 rounded-xl bg-slate-900/70 border border-slate-800">
                      <div className="font-bold text-white">{g.term}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5 leading-relaxed">{g.def}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: HƯỚNG DẪN AN TOÀN, CHECKLIST & DANH BẠ CỨU HỘ */}
          {activeTab === 'safety' && (
            <div className="space-y-4 text-xs">
              {/* Số điện thoại cứu hộ chính thống */}
              <div className="p-4 rounded-2xl bg-rose-950/40 border border-rose-600/50 space-y-2.5">
                <div className="font-bold text-rose-200 uppercase flex items-center gap-1.5 text-sm">
                  <PhoneCall className="w-4 h-4" />
                  <span>Danh bạ Cứu hộ &amp; Tin chính thống Tỉnh Khánh Hòa</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { num: '112', label: 'Tìm kiếm Cứu nạn Quốc gia (24/7)' },
                    { num: '114', label: 'Cảnh sát PCCC & Cứu nạn Cứu hộ' },
                    { num: '115', label: 'Cấp cứu Y tế Khẩn cấp' },
                    { num: '113', label: 'Cảnh sát Phản ứng nhanh' },
                  ].map((c) => (
                    <div key={c.num} className="p-2.5 rounded-xl bg-slate-950/80 border border-rose-500/30 text-center">
                      <div className="text-lg font-mono font-extrabold text-rose-300">{c.num}</div>
                      <div className="text-[10px] text-slate-300 mt-0.5">{c.label}</div>
                    </div>
                  ))}
                </div>
                <div className="text-[11px] text-slate-300">
                  Theo dõi bản tin chính thức tại: <strong>Đài KTTV Khu vực Nam Trung Bộ</strong> • <strong>Ban Chỉ huy PCTT-TKCN tỉnh Khánh Hòa</strong> • <strong>Trung tâm Dự báo KTTV Quốc gia (nchmf.gov.vn)</strong>.
                </div>
              </div>

              {/* 3 Giai đoạn Trước - Trong - Sau lũ */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-amber-700/40 space-y-1.5">
                  <div className="font-bold text-amber-300 uppercase">1. Trước khi lũ về</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    <li>Kiểm tra cao độ nhà &amp; điểm trú ẩn gần nhất trên bản đồ 3D.</li>
                    <li>Kê cao đồ điện tử, lương thực; sạc đầy pin dự phòng.</li>
                    <li>Cắt tỉa cành cây, khơi thông rãnh thoát nước quanh nhà.</li>
                  </ul>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-rose-700/40 space-y-1.5">
                  <div className="font-bold text-rose-300 uppercase">2. Trong khi có lũ</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    <li>Ngắt cầu dao điện và van gas khi nước bắt đầu tràn vào nhà.</li>
                    <li>Tuyệt đối không lội, bơi hoặc chạy xe qua vùng nước chảy xiết.</li>
                    <li>Chấp hành ngay lệnh di dời của chính quyền tới điểm trú ẩn cao.</li>
                  </ul>
                </div>
                <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-emerald-700/40 space-y-1.5">
                  <div className="font-bold text-emerald-300 uppercase">3. Sau khi nước rút</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-300">
                    <li>Kiểm tra an toàn hệ thống điện, kết cấu tường móng trước khi đóng điện.</li>
                    <li>Khử trùng nguồn nước sinh hoạt, phòng bệnh đường ruột và sốt xuất huyết.</li>
                    <li>Cảnh giác sạt lở đất còn tiếp diễn sau mưa lớn ở khu vực đồi dốc.</li>
                  </ul>
                </div>
              </div>

              {/* Checklist vật dụng khẩn cấp */}
              <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2">
                <div className="font-bold text-cyan-300 uppercase">
                  Checklist Túi Đồ Khẩn Cấp Gia Đình (Tự lưu trên thiết bị, dùng được khi Offline)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EMERGENCY_CHECKLIST_ITEMS.map((item) => (
                    <label
                      key={item.id}
                      className={`p-2.5 rounded-xl border flex items-start gap-2 cursor-pointer transition ${
                        checkedKit[item.id]
                          ? 'bg-emerald-950/40 border-emerald-500/50 text-emerald-200'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(checkedKit[item.id])}
                        onChange={() => toggleKitItem(item.id)}
                        className="mt-0.5 accent-emerald-400"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: CHẾ ĐỘ GIÁO VIÊN (XUẤT / IN PHIẾU BÀI TẬP PDF) */}
          {activeTab === 'teacher' && (
            <div className="space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 p-3.5 rounded-2xl bg-indigo-950/40 border border-indigo-600/40 print:hidden">
                <div>
                  <div className="font-bold text-indigo-200">Bộ Phiếu Bài Tập Thực Hành STEM / THPT (Địa lý • Vật lý • Tin học)</div>
                  <div className="text-[11px] text-slate-400">Nhấn nút bên phải để in trực tiếp hoặc lưu thành tệp PDF khổ A4 cho lớp học.</div>
                </div>
                <button
                  onClick={() => window.print()}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Xuất / In Phiếu Bài Tập PDF</span>
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-slate-950/80 border border-slate-700 space-y-4 print:bg-white print:text-black print:border-0">
                <div className="border-b border-slate-700 pb-3 print:border-black">
                  <div className="text-base font-extrabold uppercase text-white print:text-black">
                    PHIẾU BÀI TẬP THỰC HÀNH: BẢN ĐỒ 3D &amp; PHÒNG CHỐNG LŨ LỤT TỈNH KHÁNH HÒA
                  </div>
                  <div className="text-[11px] text-slate-400 print:text-slate-700 mt-1">
                    Họ và tên học sinh: ........................................... Lớp: ........... Ngày thực hành: ..../..../202...
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 print:text-black">Bài 1 (Môn Địa lý — Phân tích địa hình 3D):</div>
                  <p className="text-slate-300 print:text-black">
                    Mở bản đồ 3D FVM, nhấn đúp chuột kiểm tra 3 vị trí: (a) Vĩnh Phương (Nha Trang), (b) Diên Khánh, (c) Khánh Vĩnh. Ghi lại cao độ FABDEM (m), độ sâu Dâng phẳng ở kịch bản RP20 và nhận xét vì sao hạ lưu Sông Cái dễ ngập sâu.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 print:text-black">Bài 2 (Môn Vật lý &amp; Toán — Thí nghiệm ảo SCS-CN &amp; Đối chứng HAND):</div>
                  <p className="text-slate-300 print:text-black">
                    Trong tab Thí nghiệm ảo, cố định lượng mưa 24h = 200 mm và độ ẩm đất = 70%. Thay đổi độ che phủ rừng từ 70% xuống 30% (tăng đô thị hóa từ 5% lên 35%). Ghi nhận sự thay đổi của lượng dòng chảy tràn (mm), mực nước Dâng phẳng (m) và bật lớp Đối chứng HAND để chỉ ra 1 khu vực đồng thuận ngập và 1 khu vực vùng dốc chỉ HAND báo ngập.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-cyan-300 print:text-black">Bài 3 (Môn Tin học &amp; Khoa học dữ liệu — Tư duy kiểm chứng trung thực):</div>
                  <p className="text-slate-300 print:text-black">
                    Mở GeoAI Workbench → tab Bộ 3 ML. So sánh chỉ số F1/IoU giữa Dâng phẳng + Nối thông và HAND, đọc 3 yếu tố SHAP quan trọng nhất và giải thích vì sao cần hiệu chỉnh xác suất (Isotonic) cùng dải bất định GloFAS p25–p75 thay vì chỉ đưa ra 1 con số tuyệt đối.
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-800 text-[10px] text-slate-400 print:text-slate-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 print:hidden" />
                  <span>Nguồn dữ liệu mở giáo dục: Open-Meteo (CC BY 4.0), © OpenStreetMap (ODbL), FABDEM, ESA WorldCover 10 m, Copernicus GloFAS &amp; Sentinel-1.</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useRef, useEffect } from 'react';
import { Search, MapPin, Navigation, X, Waves, Mountain } from 'lucide-react';

export interface SearchItem {
  id: string;
  name: string;
  type: 'district' | 'reservoir' | 'coords';
  province: string;
  coords: [number, number]; // [lon, lat]
  elevationMeters?: number;
  zoom?: number;
  pitch?: number;
}

const PRESET_SEARCH_DATA: SearchItem[] = [
  // ── Đơn vị hành chính sáp nhập & trọng yếu Khánh Hòa & Ninh Thuận ──
  { id: 'dist_nh_ward', name: 'Phường Ninh Hòa (Trung tâm TX. Ninh Hòa)', type: 'district', province: 'Khánh Hòa', coords: [109.1306, 12.4961], zoom: 12.5, pitch: 55 },
  { id: 'dist_nh', name: 'Thị xã Ninh Hòa', type: 'district', province: 'Khánh Hòa', coords: [109.1306, 12.4961], zoom: 12.0, pitch: 55 },
  { id: 'dist_nh_dong', name: 'Phường Đông Ninh Hòa (Dốc Lết - Ninh Diêm - Ninh Hải)', type: 'district', province: 'Khánh Hòa', coords: [109.2150, 12.5650], zoom: 12.5, pitch: 55 },
  { id: 'dist_nh_hoathang', name: 'Phường Hòa Thắng (Ninh Giang - Ninh Hà - Ninh Phú)', type: 'district', province: 'Khánh Hòa', coords: [109.1620, 12.4780], zoom: 12.5, pitch: 55 },
  { id: 'dist_nh_bac', name: 'Xã Bắc Ninh Hòa (Ninh Sơn - Hồ Đá Bàn - Ninh An)', type: 'district', province: 'Khánh Hòa', coords: [109.1006, 12.6517], zoom: 12.5, pitch: 58 },
  { id: 'dist_nh_tay', name: 'Xã Tây Ninh Hòa (Ninh Tây - Ea Krông Rou - Ninh Sim)', type: 'district', province: 'Khánh Hòa', coords: [108.9419, 12.6739], zoom: 12.2, pitch: 60 },
  { id: 'dist_nh_nam', name: 'Xã Nam Ninh Hòa (Ninh Lộc - Ninh Ích - Đầm Nha Phu)', type: 'district', province: 'Khánh Hòa', coords: [109.1450, 12.3850], zoom: 12.2, pitch: 55 },
  { id: 'dist_nh_tandinh', name: 'Xã Tân Định (Ninh Quang - Ninh Bình - Ninh Xuân)', type: 'district', province: 'Khánh Hòa', coords: [109.1050, 12.4550], zoom: 12.2, pitch: 55 },
  { id: 'dist_nh_hoatri', name: 'Xã Hòa Trí (Ninh Thượng - Ninh Trung - Ninh Thân)', type: 'district', province: 'Khánh Hòa', coords: [109.0750, 12.5550], zoom: 12.2, pitch: 55 },
  { id: 'dist_nt', name: 'TP. Nha Trang', type: 'district', province: 'Khánh Hòa', coords: [109.1967, 12.2388], zoom: 12.8, pitch: 58 },
  { id: 'dist_nt_phuongsai', name: 'Phường Phương Sài (nhập Phương Sơn)', type: 'district', province: 'Khánh Hòa', coords: [109.1850, 12.2530], zoom: 13.5, pitch: 55 },
  { id: 'dist_nt_vanthang', name: 'Phường Vạn Thắng (nhập Xương Huân, Vạn Thạnh)', type: 'district', province: 'Khánh Hòa', coords: [109.1920, 12.2560], zoom: 13.5, pitch: 55 },
  { id: 'dist_nt_tantien', name: 'Phường Tân Tiến (nhập Phước Tiến, Phước Tân)', type: 'district', province: 'Khánh Hòa', coords: [109.1890, 12.2420], zoom: 13.5, pitch: 55 },
  { id: 'dist_cr', name: 'TP. Cam Ranh', type: 'district', province: 'Khánh Hòa', coords: [109.1417, 11.9167], zoom: 12.5, pitch: 55 },
  { id: 'dist_cr_nam', name: 'Xã Nam Cam Ranh (Cam Lập - Cam Bình - Bình Ba)', type: 'district', province: 'Khánh Hòa', coords: [109.1150, 11.8200], zoom: 12.2, pitch: 55 },
  { id: 'dist_dk', name: 'Huyện Diên Khánh', type: 'district', province: 'Khánh Hòa', coords: [109.0944, 12.2611], zoom: 12.5, pitch: 60 },
  { id: 'dist_vn', name: 'Huyện Vạn Ninh', type: 'district', province: 'Khánh Hòa', coords: [109.2278, 12.7056], zoom: 11.8, pitch: 55 },
  { id: 'dist_kv', name: 'Huyện Khánh Vĩnh (Rốn lũ)', type: 'district', province: 'Khánh Hòa', coords: [108.9000, 12.2833], zoom: 12.0, pitch: 65 },
  { id: 'dist_ks', name: 'Huyện Khánh Sơn', type: 'district', province: 'Khánh Hòa', coords: [108.9500, 12.0167], zoom: 12.0, pitch: 65 },
  { id: 'dist_cl', name: 'Huyện Cam Lâm', type: 'district', province: 'Khánh Hòa', coords: [109.1444, 12.0472], zoom: 12.2, pitch: 55 },
  { id: 'dist_pr', name: 'TP. Phan Rang - Tháp Chàm', type: 'district', province: 'Ninh Thuận', coords: [108.9950, 11.5650], zoom: 13.0, pitch: 56 },
  { id: 'dist_ninhhai', name: 'Huyện Ninh Hải', type: 'district', province: 'Ninh Thuận', coords: [109.0472, 11.6667], zoom: 12.0, pitch: 55 },
  { id: 'dist_ninhphuoc', name: 'Huyện Ninh Phước', type: 'district', province: 'Ninh Thuận', coords: [108.9444, 11.5167], zoom: 12.0, pitch: 55 },
  { id: 'dist_ninhson', name: 'Huyện Ninh Sơn', type: 'district', province: 'Ninh Thuận', coords: [108.7667, 11.6167], zoom: 11.8, pitch: 62 },
  { id: 'dist_thuanbac', name: 'Huyện Thuận Bắc', type: 'district', province: 'Ninh Thuận', coords: [109.0333, 11.7500], zoom: 12.0, pitch: 58 },
  { id: 'dist_thuannam', name: 'Huyện Thuận Nam', type: 'district', province: 'Ninh Thuận', coords: [108.9167, 11.4167], zoom: 12.0, pitch: 55 },
  { id: 'dist_bacai', name: 'Huyện Bác Ái', type: 'district', province: 'Ninh Thuận', coords: [108.8500, 11.8333], zoom: 11.5, pitch: 65 },

  // ── Hệ thống 10 Hồ chứa nước & Thủy điện trọng yếu (Chuẩn hóa tọa độ theo đúng lòng hồ 3D) ──
  { id: 'res_daban', name: 'Hồ Đá Bàn (Bắc Ninh Hòa)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1006, 12.6517], elevationMeters: 58, zoom: 13.5, pitch: 65 },
  { id: 'res_suoidau', name: 'Hồ Suối Dầu (Cam Lâm)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.0874, 12.0950], elevationMeters: 24, zoom: 13.8, pitch: 65 },
  { id: 'res_hoason', name: 'Hồ Hoa Sơn (Vạn Ninh)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1342, 12.6818], elevationMeters: 36, zoom: 13.5, pitch: 65 },
  { id: 'res_camranh', name: 'Hồ Cam Ranh (Suối Hành)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.0547, 11.9312], elevationMeters: 18, zoom: 13.5, pitch: 65 },
  { id: 'res_eakrongrou', name: 'Thủy Điện Ea Krông Rou (Tây Ninh Hòa)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9419, 12.6739], elevationMeters: 245, zoom: 13.5, pitch: 65 },
  { id: 'res_songthan', name: 'Hồ Sông Than (Hòa Sơn, Ninh Sơn)', type: 'reservoir', province: 'Ninh Thuận', coords: [108.7667, 11.7167], elevationMeters: 178, zoom: 13.5, pitch: 65 },
  { id: 'res_songsat', name: 'Hồ Sông Sắt (Phước Đại, Bác Ái)', type: 'reservoir', province: 'Ninh Thuận', coords: [108.9335, 11.8524], elevationMeters: 162, zoom: 13.5, pitch: 65 },
  { id: 'res_songtrau', name: 'Hồ Sông Trâu (Thuận Bắc)', type: 'reservoir', province: 'Ninh Thuận', coords: [108.9692, 11.6708], elevationMeters: 87, zoom: 13.5, pitch: 65 },
  { id: 'res_tangiang', name: 'Hồ Tân Giang (Phước Hà, Thuận Nam)', type: 'reservoir', province: 'Ninh Thuận', coords: [108.7844, 11.4944], elevationMeters: 52, zoom: 13.5, pitch: 65 },
  { id: 'res_danhim', name: 'Thủy Điện Đa Nhim (Đơn Dương - Ninh Sơn)', type: 'reservoir', province: 'Ninh Thuận', coords: [108.6128, 11.8822], elevationMeters: 980, zoom: 13.5, pitch: 65 },
  { id: 'res_taruc', name: 'Hồ Tà Rục (Cam Lâm)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9833, 11.9667], elevationMeters: 80, zoom: 13.5, pitch: 65 }
];

interface SmartSearchBarProps {
  onSelectLocation: (coords: [number, number], zoom?: number, pitch?: number) => void;
}

export const SmartSearchBar: React.FC<SmartSearchBarProps> = ({ onSelectLocation }) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<SearchItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Phím tắt Ctrl + K hoặc / để focus tìm kiếm nhanh
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === '/' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        inputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
        inputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Parse tọa độ GPS khi người dùng nhập ví dụ "12.24, 109.19" hoặc "109.19, 12.24"
  const parseCoordinates = (input: string): [number, number] | null => {
    const coordsMatch = input.match(/([-+]?\d{1,3}\.?\d*)[,\s]+([-+]?\d{1,3}\.?\d*)/);
    if (!coordsMatch) return null;
    const v1 = parseFloat(coordsMatch[1]);
    const v2 = parseFloat(coordsMatch[2]);
    if (isNaN(v1) || isNaN(v2)) return null;

    // Giả định VN: Lat ~ 10-15°N, Lon ~ 105-112°E
    if (v1 >= 10 && v1 <= 15 && v2 >= 105 && v2 <= 112) {
      return [v2, v1]; // [lon, lat]
    }
    if (v2 >= 10 && v2 <= 15 && v1 >= 105 && v1 <= 112) {
      return [v1, v2]; // [lon, lat]
    }
    return null;
  };

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      return;
    }

    const matchedCoords = parseCoordinates(trimmed);
    const list: SearchItem[] = [];

    if (matchedCoords) {
      list.push({
        id: 'user_coords',
        name: `Tọa độ GPS [${matchedCoords[1].toFixed(4)}°B, ${matchedCoords[0].toFixed(4)}°Đ]`,
        type: 'coords',
        province: 'Khánh Hòa - Ninh Thuận',
        coords: matchedCoords,
        zoom: 14,
        pitch: 60
      });
    }

    const qLower = trimmed.toLowerCase();
    const filtered = PRESET_SEARCH_DATA.filter((item) =>
      item.name.toLowerCase().includes(qLower) || item.province.toLowerCase().includes(qLower)
    );

    setResults([...list, ...filtered].slice(0, 7));
  }, [query]);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (item: SearchItem) => {
    onSelectLocation(item.coords, item.zoom, item.pitch);
    setQuery(item.name);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative z-30">
      <div className="glass-panel rounded-2xl border-white/10 px-3 py-1.5 flex items-center gap-2 w-72 md:w-80 shadow-xl transition-all focus-within:border-cyan-500/60 focus-within:ring-2 focus-within:ring-cyan-500/20">
        <Search className="w-4 h-4 text-cyan-400 shrink-0" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
          }}
          onFocus={() => setIsOpen(true)}
          placeholder="Tìm huyện, hồ chứa hoặc tọa độ..."
          className="bg-transparent text-xs text-white placeholder-slate-400 focus:outline-none w-full"
        />
        {!query && (
          <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-slate-800/80 text-[10px] text-slate-400 font-mono border border-slate-700/60 shrink-0">
            Ctrl K
          </kbd>
        )}
        {query && (
          <button
            onClick={() => {
              setQuery('');
              setResults([]);
            }}
            className="p-1 rounded-full text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Dropdown Suggestions */}
      {isOpen && results.length > 0 && (
        <div className="absolute left-0 top-full mt-2 w-full glass-panel rounded-2xl border-white/15 p-1.5 shadow-2xl bg-slate-950/95 backdrop-blur-xl animate-in fade-in slide-in-from-top-2 duration-150">
          <div className="text-[10px] font-semibold text-slate-400 px-2 py-1 uppercase tracking-wider">
            Gợi ý địa điểm ({results.length})
          </div>
          <div className="space-y-0.5 max-h-60 overflow-y-auto custom-scrollbar">
            {results.map((item) => (
              <button
                key={item.id}
                onClick={() => handleSelect(item)}
                className="w-full text-left px-2.5 py-2 rounded-xl hover:bg-cyan-950/50 hover:border-cyan-500/40 border border-transparent transition flex items-center justify-between group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="p-1.5 rounded-lg bg-slate-900 border border-slate-700 text-cyan-400 group-hover:text-cyan-300">
                    {item.type === 'coords' ? (
                      <Navigation className="w-3.5 h-3.5" />
                    ) : item.type === 'reservoir' ? (
                      <Waves className="w-3.5 h-3.5 text-blue-400" />
                    ) : (
                      <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    )}
                  </div>
                  <div className="truncate">
                    <div className="text-xs font-semibold text-slate-200 group-hover:text-cyan-200 truncate">
                      {item.name}
                    </div>
                    <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                      <span>{item.province}</span>
                      {item.elevationMeters !== undefined && (
                        <>
                          <span>•</span>
                          <span className="text-amber-400 flex items-center gap-0.5">
                            <Mountain className="w-2.5 h-2.5 inline" /> {item.elevationMeters}m
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
                <span className="text-[9px] font-mono text-cyan-400/80 group-hover:text-cyan-300 pl-2 shrink-0">
                  Bay 3D →
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};


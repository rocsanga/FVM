import React, { useState, useRef, useEffect } from 'react';
import { Search, MapPin, Navigation, X, Waves, Mountain, Compass, Radio } from 'lucide-react';

export interface SearchItem {
  id: string;
  name: string;
  type: 'district' | 'reservoir' | 'landmark' | 'station' | 'coords';
  province: string;
  coords: [number, number]; // [lon, lat]
  elevationMeters?: number;
  zoom?: number;
  pitch?: number;
  keywords?: string;
}

const normalizeVietnamese = (str: string): string =>
  str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();

const PRESET_SEARCH_DATA: SearchItem[] = [
  // ── Đơn vị hành chính sáp nhập Tỉnh Khánh Hòa (65 ĐVHC: 16 Phường, 48 Xã, 1 Đặc Khu) ──
  // 16 Phường
  { id: 'ward_nt', name: 'Phường Nha Trang (Trung tâm TP. Nha Trang cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.1967, 12.2388], zoom: 13.0, pitch: 58 },
  { id: 'ward_nt_bac', name: 'Phường Bắc Nha Trang (Vĩnh Hòa - Vĩnh Hải - Vĩnh Phước - Vĩnh Phương)', type: 'district', province: 'Khánh Hòa', coords: [109.1900, 12.2800], zoom: 13.0, pitch: 55 },
  { id: 'ward_nt_tay', name: 'Phường Tây Nha Trang (Ngọc Hiệp - Phương Sài - Vĩnh Ngọc - Vĩnh Thạnh)', type: 'district', province: 'Khánh Hòa', coords: [109.1650, 12.2450], zoom: 13.0, pitch: 55 },
  { id: 'ward_nt_nam', name: 'Phường Nam Nha Trang (Phước Hải - Phước Long - Vĩnh Trường - Phước Đồng)', type: 'district', province: 'Khánh Hòa', coords: [109.1850, 12.2100], zoom: 13.0, pitch: 55 },
  { id: 'ward_cr', name: 'Phường Cam Ranh (Cam Phú - Cam Lộc - Cam Phúc Nam)', type: 'district', province: 'Khánh Hòa', coords: [109.1417, 11.9167], zoom: 12.8, pitch: 55 },
  { id: 'ward_cr_bac', name: 'Phường Bắc Cam Ranh (Cam Nghĩa - Cam Phúc Bắc - Cam Thành Nam)', type: 'district', province: 'Khánh Hòa', coords: [109.1450, 11.9550], zoom: 12.8, pitch: 55 },
  { id: 'ward_cr_camlinh', name: 'Phường Cam Linh (Cam Thuận - Cam Lợi - Cam Linh)', type: 'district', province: 'Khánh Hòa', coords: [109.1350, 11.9000], zoom: 13.0, pitch: 55 },
  { id: 'ward_cr_bangoi', name: 'Phường Ba Ngòi (Ba Ngòi - Cam Phước Đông)', type: 'district', province: 'Khánh Hòa', coords: [109.1400, 11.8850], zoom: 13.0, pitch: 55 },
  { id: 'ward_nh', name: 'Phường Ninh Hòa (Ninh Hiệp - Ninh Đa - Ninh Đông - Ninh Phụng)', type: 'district', province: 'Khánh Hòa', coords: [109.1306, 12.4961], zoom: 12.8, pitch: 55 },
  { id: 'ward_nh_dong', name: 'Phường Đông Ninh Hòa (Dốc Lết - Ninh Diêm - Ninh Hải - Ninh Thủy)', type: 'district', province: 'Khánh Hòa', coords: [109.2150, 12.5650], zoom: 12.8, pitch: 55 },
  { id: 'ward_nh_hoathang', name: 'Phường Hòa Thắng (Ninh Giang - Ninh Hà - Ninh Phú)', type: 'district', province: 'Khánh Hòa', coords: [109.1620, 12.4780], zoom: 12.8, pitch: 55 },
  { id: 'ward_pr', name: 'Phường Phan Rang (Kinh Dinh - Phủ Hà - Đài Sơn - Đạo Long)', type: 'district', province: 'Khánh Hòa', coords: [108.9950, 11.5650], zoom: 13.0, pitch: 56 },
  { id: 'ward_pr_donghai', name: 'Phường Đông Hải (Mỹ Bình - Mỹ Đông - Mỹ Hải - Cửa Đông Hải)', type: 'district', province: 'Khánh Hòa', coords: [109.0300, 11.5550], zoom: 13.0, pitch: 55 },
  { id: 'ward_pr_ninhchu', name: 'Phường Ninh Chử (Văn Hải - Thị trấn Khánh Hải cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.0472, 11.6000], zoom: 13.0, pitch: 55 },
  { id: 'ward_pr_baoan', name: 'Phường Bảo An (Phước Mỹ - Bảo An - Thành Hải)', type: 'district', province: 'Khánh Hòa', coords: [108.9600, 11.5750], zoom: 13.0, pitch: 55 },
  { id: 'ward_pr_dovinh', name: 'Phường Đô Vinh (Đô Vinh - Nhơn Sơn - Tháp Chàm)', type: 'district', province: 'Khánh Hòa', coords: [108.9500, 11.6050], zoom: 13.0, pitch: 55 },

  // 1 Đặc khu
  { id: 'special_truongsa', name: 'Đặc khu Trường Sa (Thị trấn Trường Sa - Song Tử Tây - Sinh Tồn)', type: 'district', province: 'Khánh Hòa', coords: [111.9167, 8.6417], zoom: 10.0, pitch: 45 },

  // Các Xã trọng yếu
  { id: 'commune_nh_bac', name: 'Xã Bắc Ninh Hòa (Ninh Sơn - Hồ Đá Bàn - Ninh An)', type: 'district', province: 'Khánh Hòa', coords: [109.1006, 12.6517], zoom: 12.5, pitch: 58 },
  { id: 'commune_nh_tay', name: 'Xã Tây Ninh Hòa (Ninh Tây - Ea Krông Rou - Ninh Sim)', type: 'district', province: 'Khánh Hòa', coords: [108.9419, 12.6739], zoom: 12.2, pitch: 60 },
  { id: 'commune_nh_nam', name: 'Xã Nam Ninh Hòa (Ninh Lộc - Ninh Ích - Đầm Nha Phu)', type: 'district', province: 'Khánh Hòa', coords: [109.1450, 12.3850], zoom: 12.2, pitch: 55 },
  { id: 'commune_nh_tandinh', name: 'Xã Tân Định (Ninh Quang - Ninh Bình - Ninh Xuân)', type: 'district', province: 'Khánh Hòa', coords: [109.1050, 12.4550], zoom: 12.2, pitch: 55 },
  { id: 'commune_nh_hoatri', name: 'Xã Hòa Trí (Ninh Thượng - Ninh Trung - Ninh Thân)', type: 'district', province: 'Khánh Hòa', coords: [109.0750, 12.5550], zoom: 12.2, pitch: 55 },
  { id: 'commune_cr_nam', name: 'Xã Nam Cam Ranh (Cam Lập - Cam Bình - Bình Ba)', type: 'district', province: 'Khánh Hòa', coords: [109.1150, 11.8200], zoom: 12.2, pitch: 55 },
  { id: 'commune_dk', name: 'Xã Diên Khánh (TT. Diên Khánh - Diên An - Diên Toàn cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.0944, 12.2611], zoom: 12.5, pitch: 60 },
  { id: 'commune_dk_lac', name: 'Xã Diên Lạc (Diên Thạnh - Diên Lạc - Diên Hòa)', type: 'district', province: 'Khánh Hòa', coords: [109.0800, 12.2500], zoom: 12.5, pitch: 55 },
  { id: 'commune_dk_dien', name: 'Xã Diên Điền (Diên Sơn - Diên Phú - Diên Điền)', type: 'district', province: 'Khánh Hòa', coords: [109.1100, 12.2700], zoom: 12.5, pitch: 55 },
  { id: 'commune_dk_lam', name: 'Xã Diên Lâm (Xuân Đồng - Diên Lâm)', type: 'district', province: 'Khánh Hòa', coords: [109.0100, 12.2700], zoom: 12.2, pitch: 55 },
  { id: 'commune_dk_tho', name: 'Xã Diên Thọ (Diên Tân - Diên Phước - Diên Thọ)', type: 'district', province: 'Khánh Hòa', coords: [109.0300, 12.2300], zoom: 12.2, pitch: 55 },
  { id: 'commune_dk_hiep', name: 'Xã Suối Hiệp (Suối Tiên - Bình Lộc - Suối Hiệp)', type: 'district', province: 'Khánh Hòa', coords: [109.0700, 12.2200], zoom: 12.2, pitch: 55 },
  { id: 'commune_vn_dailanh', name: 'Xã Đại Lãnh (Vạn Thạnh - Vạn Thọ - Đèo Cả)', type: 'district', province: 'Khánh Hòa', coords: [109.3500, 12.8350], zoom: 12.0, pitch: 55 },
  { id: 'commune_vn_tubong', name: 'Xã Tu Bông (Vạn Khánh - Vạn Long - Vạn Phước)', type: 'district', province: 'Khánh Hòa', coords: [109.2000, 12.7500], zoom: 12.0, pitch: 55 },
  { id: 'commune_vn_vanthang', name: 'Xã Vạn Thắng (Vạn Bình - Vạn Thắng)', type: 'district', province: 'Khánh Hòa', coords: [109.2150, 12.7000], zoom: 12.0, pitch: 55 },
  { id: 'commune_vn', name: 'Xã Vạn Ninh (TT. Vạn Giã - Vạn Phú - Vạn Lương cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.2278, 12.6833], zoom: 12.0, pitch: 55 },
  { id: 'commune_vn_vanhung', name: 'Xã Vạn Hưng (Xuân Sơn - Vạn Hưng)', type: 'district', province: 'Khánh Hòa', coords: [109.2300, 12.6000], zoom: 12.0, pitch: 55 },
  { id: 'commune_cl', name: 'Xã Cam Lâm (TT. Cam Đức - Cam Hải Đông - Cam Hải Tây cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.1444, 12.0472], zoom: 12.2, pitch: 55 },
  { id: 'commune_cl_suoidau', name: 'Xã Suối Dầu (Suối Cát - Cam Hòa - Cam Tân - Suối Tân)', type: 'district', province: 'Khánh Hòa', coords: [109.0874, 12.0950], zoom: 12.2, pitch: 55 },
  { id: 'commune_cl_camhiep', name: 'Xã Cam Hiệp (Sơn Tân - Cam Hiệp)', type: 'district', province: 'Khánh Hòa', coords: [109.1200, 12.0100], zoom: 12.2, pitch: 55 },
  { id: 'commune_cl_caman', name: 'Xã Cam An (Cam Phước Tây - Cam An Bắc - Cam An Nam)', type: 'district', province: 'Khánh Hòa', coords: [109.1100, 11.9800], zoom: 12.2, pitch: 55 },
  { id: 'commune_kv', name: 'Xã Khánh Vĩnh (Trung tâm Huyện Khánh Vĩnh cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.9000, 12.2833], zoom: 12.0, pitch: 65 },
  { id: 'commune_kv_bac', name: 'Xã Bắc Khánh Vĩnh', type: 'district', province: 'Khánh Hòa', coords: [108.8800, 12.3500], zoom: 12.0, pitch: 65 },
  { id: 'commune_kv_trung', name: 'Xã Trung Khánh Vĩnh', type: 'district', province: 'Khánh Hòa', coords: [108.8917, 12.2861], zoom: 12.0, pitch: 65 },
  { id: 'commune_kv_tay', name: 'Xã Tây Khánh Vĩnh', type: 'district', province: 'Khánh Hòa', coords: [108.7500, 12.2500], zoom: 12.0, pitch: 65 },
  { id: 'commune_kv_nam', name: 'Xã Nam Khánh Vĩnh', type: 'district', province: 'Khánh Hòa', coords: [108.9200, 12.2000], zoom: 12.0, pitch: 65 },
  { id: 'commune_ks', name: 'Xã Khánh Sơn (Trung tâm Huyện Khánh Sơn cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.9500, 12.0167], zoom: 12.0, pitch: 65 },
  { id: 'commune_ks_tay', name: 'Xã Tây Khánh Sơn', type: 'district', province: 'Khánh Hòa', coords: [108.9000, 12.0100], zoom: 12.0, pitch: 65 },
  { id: 'commune_ks_dong', name: 'Xã Đông Khánh Sơn', type: 'district', province: 'Khánh Hòa', coords: [109.0100, 12.0200], zoom: 12.0, pitch: 65 },
  { id: 'commune_ninhphuoc', name: 'Xã Ninh Phước (TT. Phước Dân - Phước Thuận - Phước Hải cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.9444, 11.5167], zoom: 12.0, pitch: 55 },
  { id: 'commune_phuochuu', name: 'Xã Phước Hữu (Phước Thái - Phước Hữu)', type: 'district', province: 'Khánh Hòa', coords: [108.9000, 11.5200], zoom: 12.0, pitch: 55 },
  { id: 'commune_phuochau', name: 'Xã Phước Hậu (Phước Vinh - Phước Sơn - Phước Hậu)', type: 'district', province: 'Khánh Hòa', coords: [108.9100, 11.5500], zoom: 12.0, pitch: 55 },
  { id: 'commune_thuannam', name: 'Xã Thuận Nam (Phước Nam - Phước Ninh - Phước Minh cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.9167, 11.4167], zoom: 12.0, pitch: 55 },
  { id: 'commune_cana', name: 'Xã Cà Ná (Phước Diêm - Cà Ná)', type: 'district', province: 'Khánh Hòa', coords: [108.8600, 11.3300], zoom: 12.0, pitch: 55 },
  { id: 'commune_phuocha', name: 'Xã Phước Hà (Nhị Hà - Phước Hà)', type: 'district', province: 'Khánh Hòa', coords: [108.8000, 11.4500], zoom: 12.0, pitch: 55 },
  { id: 'commune_phuocdinh', name: 'Xã Phước Dinh (An Hải - Phước Dinh)', type: 'district', province: 'Khánh Hòa', coords: [109.0200, 11.4500], zoom: 12.0, pitch: 55 },
  { id: 'commune_ninhhai', name: 'Xã Ninh Hải (Phương Hải - Tri Hải - Bắc Sơn cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.0472, 11.6667], zoom: 12.0, pitch: 55 },
  { id: 'commune_xuanhai', name: 'Xã Xuân Hải (Hộ Hải - Tân Hải - Xuân Hải)', type: 'district', province: 'Khánh Hòa', coords: [109.0100, 11.6300], zoom: 12.0, pitch: 55 },
  { id: 'commune_vinhhai', name: 'Xã Vĩnh Hải (Nhơn Hải - Thanh Hải - Vĩnh Hải - Núi Chúa)', type: 'district', province: 'Khánh Hòa', coords: [109.1200, 11.7200], zoom: 12.0, pitch: 55 },
  { id: 'commune_thuanbac', name: 'Xã Thuận Bắc (Bắc Phong - Phước Kháng - Lợi Hải cũ)', type: 'district', province: 'Khánh Hòa', coords: [109.0333, 11.7500], zoom: 12.0, pitch: 58 },
  { id: 'commune_conghai', name: 'Xã Công Hải (Phước Chiến - Công Hải)', type: 'district', province: 'Khánh Hòa', coords: [109.0600, 11.8000], zoom: 12.0, pitch: 55 },
  { id: 'commune_ninhson', name: 'Xã Ninh Sơn (TT. Tân Sơn - Quảng Sơn cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.7667, 11.6167], zoom: 11.8, pitch: 62 },
  { id: 'commune_lamson', name: 'Xã Lâm Sơn (Lương Sơn - Lâm Sơn - Đèo Ngoạn Mục)', type: 'district', province: 'Khánh Hòa', coords: [108.6800, 11.8100], zoom: 12.0, pitch: 60 },
  { id: 'commune_anhdung', name: 'Xã Anh Dũng (Ma Nới - Hòa Sơn - Hồ Sông Than)', type: 'district', province: 'Khánh Hòa', coords: [108.7300, 11.6800], zoom: 12.0, pitch: 58 },
  { id: 'commune_myson', name: 'Xã Mỹ Sơn (Phước Trung - Mỹ Sơn)', type: 'district', province: 'Khánh Hòa', coords: [108.8200, 11.6000], zoom: 12.0, pitch: 55 },
  { id: 'commune_bacaidong', name: 'Xã Bác Ái Đông (Phước Đại - Phước Thành - Hồ Sông Sắt)', type: 'district', province: 'Khánh Hòa', coords: [108.9335, 11.8524], zoom: 12.0, pitch: 60 },
  { id: 'commune_bacai', name: 'Xã Bác Ái (Phước Tiến - Phước Thắng - Phước Chính cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.8500, 11.8333], zoom: 11.5, pitch: 65 },
  { id: 'commune_bacaitay', name: 'Xã Bác Ái Tây (Phước Hòa - Phước Tân - Phước Bình cũ)', type: 'district', province: 'Khánh Hòa', coords: [108.7000, 11.9500], zoom: 11.8, pitch: 60 },

  // ── Hệ thống 10 Hồ chứa nước & Thủy điện trọng yếu Tỉnh Khánh Hòa ──
  { id: 'res_daban', name: 'Hồ Đá Bàn (Xã Bắc Ninh Hòa)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1006, 12.6517], elevationMeters: 58, zoom: 13.5, pitch: 65 },
  { id: 'res_suoidau', name: 'Hồ Suối Dầu (Xã Suối Dầu)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.0874, 12.0950], elevationMeters: 24, zoom: 13.8, pitch: 65 },
  { id: 'res_hoason', name: 'Hồ Hoa Sơn (Xã Tu Bông)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1342, 12.6818], elevationMeters: 36, zoom: 13.5, pitch: 65 },
  { id: 'res_camranh', name: 'Hồ Cam Ranh (Phường Ba Ngòi)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.0547, 11.9312], elevationMeters: 18, zoom: 13.5, pitch: 65 },
  { id: 'res_eakrongrou', name: 'Thủy Điện Ea Krông Rou (Xã Tây Ninh Hòa)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9419, 12.6739], elevationMeters: 245, zoom: 13.5, pitch: 65 },
  { id: 'res_songthan', name: 'Hồ Sông Than (Xã Anh Dũng)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.7667, 11.7167], elevationMeters: 178, zoom: 13.5, pitch: 65 },
  { id: 'res_songsat', name: 'Hồ Sông Sắt (Xã Bác Ái Đông)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9335, 11.8524], elevationMeters: 162, zoom: 13.5, pitch: 65 },
  { id: 'res_songtrau', name: 'Hồ Sông Trâu (Xã Công Hải)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9692, 11.6708], elevationMeters: 87, zoom: 13.5, pitch: 65 },
  { id: 'res_tangiang', name: 'Hồ Tân Giang (Xã Phước Hà)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.7844, 11.4944], elevationMeters: 52, zoom: 13.5, pitch: 65 },
  { id: 'res_danhim', name: 'Thủy Điện Đa Nhim (Xã Lâm Sơn / Đơn Dương)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.6128, 11.8822], elevationMeters: 980, zoom: 13.5, pitch: 65 },
  { id: 'res_taruc', name: 'Hồ Tà Rục (Xã Cam Lâm)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9833, 11.9667], elevationMeters: 80, zoom: 13.5, pitch: 65 },
  { id: 'res_nuocngot', name: 'Hồ Nước Ngọt (Bán đảo Cam Lập)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1680, 11.8350], elevationMeters: 18, zoom: 13.5, pitch: 60 },
  { id: 'res_traco', name: 'Hồ Trà Co (Xã Bác Ái Tây)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.7650, 11.9250], elevationMeters: 210, zoom: 13.5, pitch: 62 },
  { id: 'res_suoitrau', name: 'Hồ Suối Trầu (Phường Ninh Hòa)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.1080, 12.5620], elevationMeters: 38, zoom: 13.5, pitch: 60 },
  { id: 'res_amchua', name: 'Hồ Am Chúa (Xã Diên Điền)', type: 'reservoir', province: 'Khánh Hòa', coords: [109.0920, 12.3120], elevationMeters: 42, zoom: 13.8, pitch: 60 },
  { id: 'res_caysung', name: 'Hồ Cây Sung (Xã Diên Lâm)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.9950, 12.2950], elevationMeters: 64, zoom: 13.5, pitch: 60 },
  { id: 'res_lanhra', name: 'Hồ Lanh Ra (Xã Phước Hà)', type: 'reservoir', province: 'Khánh Hòa', coords: [108.8220, 11.4380], elevationMeters: 48, zoom: 13.5, pitch: 60 },

  // ── Vịnh, Đầm, Đảo & Mũi biển nổi bật ──
  { id: 'lm_vinh_nhatrang', name: 'Vịnh Nha Trang (Hòn Tre - Hòn Mun)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2550, 12.2150], zoom: 12.0, pitch: 58, keywords: 'vinh bien dao hon tre mun' },
  { id: 'lm_vinh_vanphong', name: 'Vịnh Vân Phong & KKT Vân Phong', type: 'landmark', province: 'Khánh Hòa', coords: [109.3200, 12.6400], zoom: 11.5, pitch: 55, keywords: 'vinh van phong cang bien' },
  { id: 'lm_vinh_camranh', name: 'Vịnh Cam Ranh & Bán Đảo Cam Ranh', type: 'landmark', province: 'Khánh Hòa', coords: [109.1800, 11.8800], zoom: 12.0, pitch: 55, keywords: 'vinh cam ranh ban dao' },
  { id: 'lm_vinh_vinhhy', name: 'Vịnh Vĩnh Hy (Xã Vĩnh Hải)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2050, 11.7200], zoom: 13.2, pitch: 62, keywords: 'vinh hy nui chua' },
  { id: 'lm_hangrai', name: 'Hang Rái & VQG Núi Chúa', type: 'landmark', province: 'Khánh Hòa', coords: [109.1900, 11.6860], zoom: 13.5, pitch: 62, keywords: 'hang rai nui chua' },
  { id: 'lm_muidoi', name: 'Mũi Đôi - Cực Đông Tổ Quốc (Hòn Gốm)', type: 'landmark', province: 'Khánh Hòa', coords: [109.4640, 12.6480], zoom: 13.0, pitch: 60, keywords: 'mui doi cuc dong hon gom' },
  { id: 'lm_muidinh', name: 'Mũi Dinh & Hải Đăng Mũi Dinh', type: 'landmark', province: 'Khánh Hòa', coords: [109.0150, 11.3720], zoom: 13.0, pitch: 60, keywords: 'mui dinh hai dang son hai' },
  { id: 'lm_dam_nhaphu', name: 'Đầm Nha Phu (Ninh Hòa - Nha Trang)', type: 'landmark', province: 'Khánh Hòa', coords: [109.1950, 12.4150], zoom: 12.3, pitch: 55, keywords: 'dam nha phu' },
  { id: 'lm_dam_thuytrieu', name: 'Đầm Thủy Triều & Bãi Dài Cam Lâm', type: 'landmark', province: 'Khánh Hòa', coords: [109.1850, 12.0650], zoom: 12.5, pitch: 56, keywords: 'dam thuy trieu bai dai' },
  { id: 'lm_dam_nai', name: 'Đầm Nại (Phường Ninh Chử)', type: 'landmark', province: 'Khánh Hòa', coords: [109.0450, 11.6220], zoom: 13.0, pitch: 55, keywords: 'dam nai ninh chu' },
  { id: 'lm_dao_hontre', name: 'Đảo Hòn Tre (VinWonders Nha Trang)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2670, 12.2120], zoom: 12.8, pitch: 60, keywords: 'hon tre vinwonders' },
  { id: 'lm_dao_binhba', name: 'Đảo Bình Ba (Xã Nam Cam Ranh)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2330, 11.8390], zoom: 13.5, pitch: 60, keywords: 'binh ba tom hum' },
  { id: 'lm_dao_binhhung', name: 'Đảo Bình Hưng & Bãi Kinh', type: 'landmark', province: 'Khánh Hòa', coords: [109.2170, 11.7870], zoom: 13.5, pitch: 60, keywords: 'binh hung bai kinh' },
  { id: 'lm_doclet', name: 'Bãi Biển Dốc Lết (Phường Đông Ninh Hòa)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2280, 12.5480], zoom: 13.2, pitch: 55, keywords: 'doc let bien' },
  { id: 'lm_namcuong', name: 'Đồi Cát Nam Cương (Xã Phước Dinh)', type: 'landmark', province: 'Khánh Hòa', coords: [109.0050, 11.4950], zoom: 13.2, pitch: 58, keywords: 'doi cat nam cuong' },

  // ── Đèo, Đỉnh Núi & Vườn Quốc Gia ──
  { id: 'lm_deoca', name: 'Đèo Cả (Ranh giới Bắc Khánh Hòa)', type: 'landmark', province: 'Khánh Hòa', coords: [109.3930, 12.8780], elevationMeters: 333, zoom: 12.8, pitch: 65, keywords: 'deo ca ham deo ca' },
  { id: 'lm_deocuhin', name: 'Đèo Cù Hin (Tuyến Sân bay Cam Ranh)', type: 'landmark', province: 'Khánh Hòa', coords: [109.1840, 12.1480], elevationMeters: 160, zoom: 13.2, pitch: 62, keywords: 'deo cu hin' },
  { id: 'lm_deokhanhle', name: 'Đèo Khánh Lê (Quốc lộ 27C)', type: 'landmark', province: 'Khánh Hòa', coords: [108.7320, 12.1920], elevationMeters: 1500, zoom: 12.5, pitch: 66, keywords: 'deo khanh le ql27c da lat' },
  { id: 'lm_deongoanmuc', name: 'Đèo Ngoạn Mục (Sông Pha - QL27)', type: 'landmark', province: 'Khánh Hòa', coords: [108.6450, 11.8350], elevationMeters: 980, zoom: 12.8, pitch: 66, keywords: 'deo ngoan muc song pha' },
  { id: 'lm_honba', name: 'Đỉnh Hòn Bà & Khu Bảo Tồn (Yersin)', type: 'landmark', province: 'Khánh Hòa', coords: [108.9470, 12.1190], elevationMeters: 1578, zoom: 12.8, pitch: 66, keywords: 'hon ba yersin' },
  { id: 'lm_vqg_phuocbinh', name: 'Vườn Quốc Gia Phước Bình (Bác Ái Tây)', type: 'landmark', province: 'Khánh Hòa', coords: [108.7180, 11.9850], elevationMeters: 1120, zoom: 12.5, pitch: 65, keywords: 'phuoc binh vuon quoc gia' },

  // ── Hạ tầng, Di tích, Cầu & Trạm Thủy Văn Trọng Điểm ──
  { id: 'lm_sb_camranh', name: 'Sân Bay Quốc Tế Cam Ranh', type: 'landmark', province: 'Khánh Hòa', coords: [109.2194, 11.9981], elevationMeters: 12, zoom: 13.5, pitch: 55, keywords: 'san bay cam ranh cxr' },
  { id: 'lm_ga_nhatrang', name: 'Ga Nha Trang & Trung Tâm Đô Thị', type: 'landmark', province: 'Khánh Hòa', coords: [109.1865, 12.2489], zoom: 14.0, pitch: 55, keywords: 'ga nha trang' },
  { id: 'lm_ponagar', name: 'Tháp Bà Ponagar & Cửa Sông Cái', type: 'landmark', province: 'Khánh Hòa', coords: [109.1954, 12.2653], zoom: 14.2, pitch: 60, keywords: 'thap ba ponagar song cai' },
  { id: 'lm_poklonggarai', name: 'Tháp Po Klong Garai (Phường Đô Vinh)', type: 'landmark', province: 'Khánh Hòa', coords: [108.9522, 11.5992], zoom: 14.0, pitch: 60, keywords: 'po klong garai thap cham' },
  { id: 'lm_dh_nhatrang', name: 'Đại Học Nha Trang (Đồi Lasan)', type: 'landmark', province: 'Khánh Hòa', coords: [109.2020, 12.2680], elevationMeters: 35, zoom: 14.2, pitch: 58, keywords: 'dai hoc nha trang' },
  { id: 'lm_bv_khanhhoa', name: 'Bệnh Viện Đa Khoa Tỉnh Khánh Hòa', type: 'landmark', province: 'Khánh Hòa', coords: [109.1930, 12.2500], zoom: 14.2, pitch: 55, keywords: 'benh vien khanh hoa' },
  { id: 'lm_bv_ninhthuan', name: 'Bệnh Viện Đa Khoa Khu Vực Phan Rang', type: 'landmark', province: 'Khánh Hòa', coords: [108.9850, 11.5760], zoom: 14.0, pitch: 55, keywords: 'benh vien ninh thuan phan rang' },
  { id: 'lm_cau_daolong', name: 'Cầu Đạo Long (Sông Cái Phan Rang)', type: 'landmark', province: 'Khánh Hòa', coords: [108.9935, 11.5535], zoom: 13.8, pitch: 58, keywords: 'cau dao long song cai' },
  { id: 'lm_cang_camranh', name: 'Cảng Quốc Tế Cam Ranh & Ba Ngòi', type: 'landmark', province: 'Khánh Hòa', coords: [109.1520, 11.8830], zoom: 13.5, pitch: 55, keywords: 'cang cam ranh ba ngoi' },
  { id: 'lm_cang_cana', name: 'Cảng Biển Tổng Hợp Cà Ná', type: 'landmark', province: 'Khánh Hòa', coords: [108.8850, 11.3260], zoom: 13.5, pitch: 55, keywords: 'cang ca na' },
  { id: 'st_dongtrang', name: 'Trạm Thủy Văn Đồng Trăng (Sông Cái)', type: 'station', province: 'Khánh Hòa', coords: [108.8167, 12.2533], elevationMeters: 112, zoom: 13.5, pitch: 60, keywords: 'tram dong trang' },
  { id: 'st_vinhphuong', name: 'Trạm Thủy Văn Vĩnh Phương (Hạ lưu Sông Cái)', type: 'station', province: 'Khánh Hòa', coords: [109.1500, 12.2800], elevationMeters: 3, zoom: 13.8, pitch: 58, keywords: 'tram vinh phuong' },
  { id: 'st_tanmy', name: 'Trạm Thủy Văn Tân Mỹ & Đập Nha Trinh', type: 'station', province: 'Khánh Hòa', coords: [108.8400, 11.8633], elevationMeters: 62, zoom: 13.5, pitch: 60, keywords: 'tram tan my nha trinh' },
];

interface SmartSearchBarProps {
  onSelectLocation: (coords: [number, number], zoom?: number, pitch?: number) => void;
  onOpenChange?: (isOpen: boolean) => void;
}

export const SmartSearchBar: React.FC<SmartSearchBarProps> = ({
  onSelectLocation,
  onOpenChange,
}) => {
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<SearchItem[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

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
      setResults(
        PRESET_SEARCH_DATA.filter((item) =>
          [
            'ward_nt',
            'ward_nh',
            'ward_pr',
            'ward_cr',
            'commune_dk',
            'res_daban',
            'res_suoidau',
            'res_songsat',
            'lm_vinh_vanphong',
            'lm_vinh_vinhhy',
            'lm_sb_camranh',
            'lm_deoca',
          ].includes(item.id)
        )
      );
      return;
    }

    const matchedCoords = parseCoordinates(trimmed);
    const list: SearchItem[] = [];

    if (matchedCoords) {
      list.push({
        id: 'user_coords',
        name: `Tọa độ GPS [${matchedCoords[1].toFixed(4)}°B, ${matchedCoords[0].toFixed(4)}°Đ]`,
        type: 'coords',
        province: 'Khánh Hòa',
        coords: matchedCoords,
        zoom: 14,
        pitch: 60
      });
    }

    const qNorm = normalizeVietnamese(trimmed);
    const filtered = PRESET_SEARCH_DATA.filter((item) => {
      const nameNorm = normalizeVietnamese(item.name);
      const provNorm = normalizeVietnamese(item.province);
      const kwNorm = item.keywords ? normalizeVietnamese(item.keywords) : '';
      return nameNorm.includes(qNorm) || provNorm.includes(qNorm) || kwNorm.includes(qNorm);
    });

    setResults([...list, ...filtered].slice(0, 15));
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
    <div ref={containerRef} className="relative z-30 w-full sm:w-auto">
      <div className="glass-panel rounded-2xl border-white/10 px-3 py-1.5 flex items-center gap-2 w-full sm:w-80 shadow-xl transition-all focus-within:border-cyan-500/60 focus-within:ring-2 focus-within:ring-cyan-500/20">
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
          placeholder="Tìm địa danh, xã/phường, hồ, vịnh, tọa độ..."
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
            {query.trim() ? `Kết quả tìm kiếm (${results.length})` : `Địa điểm nổi bật (${results.length}/${PRESET_SEARCH_DATA.length})`}
          </div>
          <div className="space-y-0.5 max-h-[50dvh] sm:max-h-72 overflow-y-auto custom-scrollbar">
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
                    ) : item.type === 'landmark' ? (
                      <Compass className="w-3.5 h-3.5 text-amber-400" />
                    ) : item.type === 'station' ? (
                      <Radio className="w-3.5 h-3.5 text-sky-400" />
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


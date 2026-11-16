const fs = require('fs');
const path = require('path');

// 1. Update public/data/khanhhoa_ninhthuan_dem_grid.json
const demPath = path.join(__dirname, '..', 'public', 'data', 'khanhhoa_ninhthuan_dem_grid.json');
const demData = JSON.parse(fs.readFileSync(demPath, 'utf8'));

demData.metadata.title = 'Lưới cao độ số NASADEM 30m Tỉnh Khánh Hòa (FVM System)';

const DISTRICT_NAMES_MAP = {
  nha_trang: { name: 'Phường Nha Trang', type: 'ward' },
  cam_ranh: { name: 'Phường Cam Ranh', type: 'ward' },
  ninh_hoa: { name: 'Phường Ninh Hòa', type: 'ward' },
  van_ninh: { name: 'Xã Vạn Ninh', type: 'commune' },
  dien_khanh: { name: 'Xã Diên Khánh', type: 'commune' },
  khanh_vinh: { name: 'Xã Khánh Vĩnh', type: 'commune' },
  khanh_son: { name: 'Xã Khánh Sơn', type: 'commune' },
  cam_lam: { name: 'Xã Cam Lâm', type: 'commune' },
  phan_rang: { name: 'Phường Phan Rang', type: 'ward' },
  ninh_hai: { name: 'Xã Ninh Hải', type: 'commune' },
  ninh_phuoc: { name: 'Xã Ninh Phước', type: 'commune' },
  thuan_bac: { name: 'Xã Thuận Bắc', type: 'commune' },
  thuan_nam: { name: 'Xã Thuận Nam', type: 'commune' },
  ninh_son: { name: 'Xã Ninh Sơn', type: 'commune' },
  bac_ai: { name: 'Xã Bác Ái', type: 'commune' }
};

demData.districts = demData.districts.map(d => {
  const info = DISTRICT_NAMES_MAP[d.id] || {};
  return {
    ...d,
    name: info.name || d.name,
    type: info.type || d.type,
    province: 'Khanh Hoa'
  };
});

demData.landmarks = demData.landmarks.map(lm => {
  let name = lm.name;
  if (lm.id === 'cuc_nam') name = 'Cực Nam - Mũi Dinh / Xã Cà Ná';
  if (lm.id === 'cuc_tay') name = 'Cực Tây - Đèo Ngoạn Mục (Xã Lâm Sơn)';
  if (lm.id === 'cuc_dong') name = 'Cực Đông - Mũi Đôi / Xã Đại Lãnh';
  if (lm.id === 'cuc_bac') name = 'Cực Bắc - Đèo Cả (Xã Đại Lãnh)';
  if (lm.id === 'phuoc_binh') name = 'VQG Phước Bình (Xã Bác Ái Tây)';
  if (lm.id === 'nui_chua') name = 'VQG Núi Chúa (Xã Vĩnh Hải)';
  return {
    ...lm,
    name,
    province: 'Khanh Hoa'
  };
});

fs.writeFileSync(demPath, JSON.stringify(demData));
console.log('Updated dem_grid successfully. New size:', (fs.statSync(demPath).size / (1024*1024)).toFixed(2), 'MB');

// 2. Update reservoirs_unified.json
const resPath = path.join(__dirname, '..', 'public', 'data', 'reservoirs_unified.json');
const resData = JSON.parse(fs.readFileSync(resPath, 'utf8'));
resData.region = 'Khanh Hoa';

const RES_DISTRICT_MAP = {
  'KH-HO-01': { district: 'Xã Bắc Ninh Hòa', desc: 'Hồ thủy lợi lớn nhất phía Bắc tỉnh Khánh Hòa (Xã Bắc Ninh Hòa), nhiệm vụ cấp nước sinh hoạt, nông nghiệp và cắt lũ hạ du Phường Ninh Hòa' },
  'KH-HO-02': { district: 'Xã Suối Dầu', desc: 'Hồ chứa nước ngọt trọng yếu khu vực Xã Suối Dầu, điều tiết lũ cho lưu vực sông Suối Dầu' },
  'KH-HO-03': { district: 'Xã Tu Bông', desc: 'Hồ chứa cắt lũ vùng phía Bắc tỉnh Khánh Hòa (Xã Tu Bông), bảo vệ khu dân cư và đồng ruộng ven vịnh Vân Phong' },
  'KH-HO-04': { district: 'Phường Ba Ngòi', desc: 'Hồ Cam Ranh (Suối Hành) thuộc Phường Ba Ngòi, cung cấp nước sinh hoạt và công nghiệp cho bán đảo Cam Ranh' },
  'KH-TD-01': { district: 'Xã Tây Ninh Hòa', desc: 'Nhà máy thủy điện bậc thang thượng nguồn sông Dinh tại Xã Tây Ninh Hòa' },
  'NT-HO-01': { district: 'Xã Anh Dũng', desc: 'Hồ thủy lợi lớn nhất phía Nam tỉnh Khánh Hòa (Xã Anh Dũng), kiểm soát lũ quyết định cho toàn bộ lưu vực sông Than và sông Lu', operator: 'Công ty TNHH MTV Khai thác CTTL Khánh Hòa' },
  'NT-HO-02': { district: 'Xã Bác Ái Đông', desc: 'Hồ Sông Sắt (Xã Bác Ái Đông, tỉnh Khánh Hòa), nhiệm vụ cấp nước vùng cao và cắt lũ sông Sắt', operator: 'Công ty TNHH MTV Khai thác CTTL Khánh Hòa' },
  'NT-HO-03': { district: 'Xã Công Hải', desc: 'Hồ Sông Trâu (Xã Công Hải, tỉnh Khánh Hòa), phòng chống lũ tiểu lưu vực ven biển', operator: 'Công ty TNHH MTV Khai thác CTTL Khánh Hòa' },
  'NT-HO-04': { district: 'Xã Phước Hà', desc: 'Hồ Tân Giang (Xã Phước Hà, tỉnh Khánh Hòa), cấp nước ngọt và điều tiết lũ hạ lưu sông Lu', operator: 'Công ty TNHH MTV Khai thác CTTL Khánh Hòa' },
  'NT-TD-01': { district: 'Xã Lâm Sơn / Đơn Dương', desc: 'Thủy điện Đa Nhim (Xã Lâm Sơn, tỉnh Khánh Hòa / Đơn Dương, Lâm Đồng), nhà máy thủy điện cột nước cao trọng yếu' }
};

resData.reservoirs = resData.reservoirs.map(r => {
  const m = RES_DISTRICT_MAP[r.id] || {};
  return {
    ...r,
    province: 'Khánh Hòa',
    district: m.district || r.district,
    description: m.desc || r.description,
    operator: m.operator || r.operator
  };
});
fs.writeFileSync(resPath, JSON.stringify(resData, null, 2), 'utf8');
console.log('Updated reservoirs_unified.json');

// 3. Update hydrology_stations_unified.json
const hydroPath = path.join(__dirname, '..', 'public', 'data', 'hydrology_stations_unified.json');
const hydroData = JSON.parse(fs.readFileSync(hydroPath, 'utf8'));
hydroData.region = 'Khanh Hoa';

const HYDRO_STATION_MAP = {
  'KH-TV-01': { district: 'Xã Khánh Vĩnh', desc: 'Trạm thủy văn thượng lưu sông Cái Nha Trang, kiểm soát lưu lượng đổ về Xã Diên Khánh và Phường Nha Trang' },
  'KH-TV-02': { district: 'Phường Ninh Hòa', desc: 'Trạm trung tâm kiểm soát ngập lụt Phường Ninh Hòa và điều tiết hồ Đá Bàn' },
  'KH-TV-03': { district: 'Xã Diên Khánh', desc: 'Vùng trũng xung yếu Xã Diên Khánh, tiếp nhận dòng chảy từ Xã Khánh Vĩnh trước khi ra biển' },
  'KH-TV-04': { district: 'Phường Bắc Nha Trang', desc: 'Cửa ngõ hạ lưu Phường Bắc Nha Trang (Vĩnh Phương), chịu ảnh hưởng triều cường và xả lũ hồ Suối Dầu' },
  'NT-TV-01': { district: 'Phường Phan Rang', desc: 'Trạm hạ lưu bảo vệ trung tâm đô thị Phường Phan Rang và Xã Ninh Hải' },
  'NT-TV-02': { district: 'Xã Ninh Sơn', desc: 'Trạm trọng yếu trung lưu sông Cái Phan Rang, hứng nước từ Đa Nhim và Sông Than' },
  'NT-TV-03': { district: 'Xã Phước Hà', desc: 'Kiểm soát lưu lượng sông Lu phía Tây Nam tỉnh Khánh Hòa, hạ lưu hồ Sông Than' },
  'NT-TV-04': { district: 'Xã Ninh Phước', desc: 'Vùng đồng bằng trũng Xã Ninh Phước, thoát lũ Sông Lu ra đầm Nại' },
  'NT-TV-05': { district: 'Xã Cà Ná', desc: 'Trạm ven biển phía Nam, kiểm soát thoát lũ vùng cánh đồng muối Quán Thẻ và Xã Cà Ná' }
};

hydroData.stations = hydroData.stations.map(s => {
  const m = HYDRO_STATION_MAP[s.id] || {};
  return {
    ...s,
    province: 'Khánh Hòa',
    district: m.district || s.district,
    description: m.desc || s.description
  };
});
fs.writeFileSync(hydroPath, JSON.stringify(hydroData, null, 2), 'utf8');
console.log('Updated hydrology_stations_unified.json');

// 4. Update rain_stations_unified.json
const rainPath = path.join(__dirname, '..', 'public', 'data', 'rain_stations_unified.json');
const rainData = JSON.parse(fs.readFileSync(rainPath, 'utf8'));
rainData.region = 'Khanh Hoa';

const RAIN_STATION_MAP = {
  'KH-MUA-01': { district: 'Xã Cam Lâm', desc: 'Đỉnh Hòn Bà - túi mưa lớn nhất miền Trung, lượng mưa năm có thể đạt 3.800mm' },
  'KH-MUA-02': { district: 'Xã Khánh Vĩnh', desc: 'Khu vực chuyển tiếp đèo Khánh Lê, mưa to kéo dài tạo lũ quét về hạ lưu' },
  'KH-MUA-03': { district: 'Xã Khánh Sơn', desc: 'Cao nguyên Khánh Sơn giáp ranh Xã Bác Ái, nguy cơ sạt lở đèo Tỉnh lộ 9' },
  'KH-MUA-04': { district: 'Phường Nha Trang', desc: 'Trạm trung tâm đô thị ven biển Phường Nha Trang' },
  'KH-MUA-05': { district: 'Phường Cam Ranh', desc: 'Đo mưa khu vực Vịnh Cam Ranh và bán đảo Cam Lập (Xã Nam Cam Ranh)' },
  'KH-MUA-06': { district: 'Xã Vạn Ninh', desc: 'Trạm cực Bắc giáp Đèo Cả và Đầm Môn' },
  'NT-MUA-01': { district: 'Xã Bác Ái Tây', desc: 'Khu vực VQG Phước Bình giáp Đắk Lắk, điểm mưa cực đại đợt mưa này với 312.8mm/24h' },
  'NT-MUA-02': { district: 'Xã Vĩnh Hải', desc: 'Vườn quốc gia Núi Chúa - vùng sinh thái bán khô hạn ven biển đặc hữu' },
  'NT-MUA-03': { district: 'Phường Phan Rang', desc: 'Trung tâm đồng bằng Phan Rang, đón lượng mưa từ thung lũng sông Dinh đổ xuống' },
  'NT-MUA-04': { district: 'Xã Bác Ái Đông', desc: 'Lưu vực hứng nước của hai hồ chứa lớn nhất phía Nam tỉnh Khánh Hòa: Sông Than và Sông Sắt' },
  'NT-MUA-05': { district: 'Xã Lâm Sơn', desc: 'Chân đèo Ngoạn Mục, tiếp nhận nước xả thủy điện Đa Nhim' },
  'NT-MUA-06': { district: 'Xã Thuận Nam', desc: 'Vùng đồi cát và nông nghiệp khô hạn cực Nam tỉnh' },
  'NT-MUA-07': { district: 'Xã Cà Ná', desc: 'Điểm cực Nam tiếp giáp Bình Thuận, cảng biển nước sâu Cà Ná' }
};

rainData.stations = rainData.stations.map(s => {
  const m = RAIN_STATION_MAP[s.id] || {};
  return {
    ...s,
    province: 'Khánh Hòa',
    district: m.district || s.district,
    description: m.desc || s.description
  };
});
fs.writeFileSync(rainPath, JSON.stringify(rainData, null, 2), 'utf8');
console.log('Updated rain_stations_unified.json');

// 5. Update evacuation_points_unified.json
const evacPath = path.join(__dirname, '..', 'public', 'data', 'evacuation_points_unified.json');
const evacData = JSON.parse(fs.readFileSync(evacPath, 'utf8'));

const SHELTER_MAP = {
  'shelter_kh_01': { district: 'Phường Bắc Nha Trang', address: 'Số 02 Nguyễn Đình Chiểu, Phường Bắc Nha Trang, Khánh Hòa' },
  'shelter_kh_02': { name: 'Trụ sở UBND Xã Diên Khánh', district: 'Xã Diên Khánh', address: 'Trung tâm Xã Diên Khánh, Khánh Hòa' },
  'shelter_kh_03': { name: 'Trung tâm Văn hóa Thể thao Phường Ninh Hòa (Đồi Ninh Hiệp)', district: 'Phường Ninh Hòa', address: 'Đường Trần Quý Cáp, Phường Ninh Hòa, Khánh Hòa' },
  'shelter_kh_04': { name: 'Bệnh viện Đa khoa Khu vực Cam Lâm', district: 'Xã Cam Lâm', address: 'Trung tâm Xã Cam Lâm, Khánh Hòa' },
  'shelter_kh_05': { name: 'Trụ sở BCH Quân sự Xã Khánh Vĩnh', district: 'Xã Khánh Vĩnh', address: 'Trung tâm Xã Khánh Vĩnh, Khánh Hòa' },
  'shelter_nt_01': { name: 'Nhà thi đấu Thể dục Thể thao Phan Rang', district: 'Phường Phan Rang', address: 'Đường 16 Tháng 4, Phường Phan Rang, Khánh Hòa' },
  'shelter_nt_02': { name: 'Trường Cao đẳng Sư phạm (Khu Đồi Đô Vinh)', district: 'Phường Đô Vinh', address: 'Đường Bác Ái, Phường Đô Vinh, Khánh Hòa' },
  'shelter_nt_03': { name: 'Trụ sở UBND Xã Ninh Hải', district: 'Xã Ninh Hải', address: 'Trung tâm Xã Ninh Hải, Khánh Hòa' },
  'shelter_nt_04': { name: 'Trung tâm Y tế Xã Ninh Phước', district: 'Xã Ninh Phước', address: 'Trung tâm Xã Ninh Phước, Khánh Hòa' },
  'shelter_nt_05': { name: 'Trường Phổ thông Dân tộc Nội trú Xã Bác Ái Đông', district: 'Xã Bác Ái Đông', address: 'Khu Phước Đại cũ, Xã Bác Ái Đông, Khánh Hòa' },
  'route_kh_01': { name: 'Tuyến sơ tán: Phường Bắc Nha Trang (Vĩnh Phương) ➔ Đồi ĐH Nha Trang (QL1C)' },
  'route_kh_02': { name: 'Tuyến sơ tán: Vùng trũng Xã Diên Khánh ➔ Trung tâm Diên Khánh (Đường 23/10)' },
  'route_kh_03': { name: 'Tuyến sơ tán: Ven Sông Dinh ➔ Trung tâm Văn hóa Phường Ninh Hòa' },
  'route_nt_01': { name: 'Tuyến sơ tán: Cầu Đạo Long ➔ Nhà Thi Đấu Phan Rang (Đường Thống Nhất - 16/4)' },
  'route_nt_02': { name: 'Tuyến sơ tán: Vùng ngập Sông Lu Xã Thuận Nam ➔ Trung tâm Y tế Xã Ninh Phước' },
  'route_nt_03': { name: 'Tuyến sơ tán: Vùng trũng Đầm Nại ➔ Trụ sở UBND Xã Ninh Hải' }
};

evacData.features = evacData.features.map(f => {
  const m = SHELTER_MAP[f.properties.id] || {};
  return {
    ...f,
    properties: {
      ...f.properties,
      name: m.name || f.properties.name,
      district: m.district !== undefined ? m.district : f.properties.district,
      address: m.address !== undefined ? m.address : f.properties.address,
      province: f.properties.province ? 'Khanh Hoa' : undefined
    }
  };
});
fs.writeFileSync(evacPath, JSON.stringify(evacData, null, 2), 'utf8');
console.log('Updated evacuation_points_unified.json');

// 6. Update flood_zones_unified.json
const fzPath = path.join(__dirname, '..', 'public', 'data', 'flood_zones_unified.json');
const fzData = JSON.parse(fs.readFileSync(fzPath, 'utf8'));

const FZ_NAME_MAP = {
  'fz_10y_vinh_phuong': 'Vùng trũng hạ lưu Sông Cái Nha Trang (Phường Bắc Nha Trang)',
  'fz_10y_dien_khanh': 'Vùng đồng trũng Xã Diên Khánh & Xã Diên Lạc',
  'fz_10y_ninh_hoa': 'Hạ lưu Sông Dinh Ninh Hòa (Phường Ninh Hòa)',
  'fz_10y_phan_rang': 'Vùng trũng hạ lưu Sông Cái Phan Rang (Phường Phan Rang - Cầu Đạo Long)',
  'fz_10y_song_lu': 'Hành lang thoát lũ Sông Lu (Xã Thuận Nam - Xã Ninh Phước)',
  'fz_50y_song_cai_nha_trang': 'Ngập diện rộng toàn lưu vực hạ du Sông Cái Nha Trang (50 năm)',
  'fz_50y_ninh_hoa': 'Ngập sâu Phường Ninh Hòa & Vùng phụ cận - Đầm Nha Phu (50 năm)',
  'fz_50y_phan_rang': 'Ngập sâu Phường Phan Rang & Xã Ninh Hải - Xã Ninh Phước (50 năm)'
};

fzData.features = fzData.features.map(f => ({
  ...f,
  properties: {
    ...f.properties,
    name: FZ_NAME_MAP[f.properties.id] || f.properties.name
  }
}));
fs.writeFileSync(fzPath, JSON.stringify(fzData, null, 2), 'utf8');
console.log('Updated flood_zones_unified.json');

// 7. Update khanhhoa_ninhthuan_river_bathymetry.json
const bathyPath = path.join(__dirname, '..', 'public', 'data', 'hydrology', 'khanhhoa_ninhthuan_river_bathymetry.json');
const bathyData = JSON.parse(fs.readFileSync(bathyPath, 'utf8'));
bathyData.stations = bathyData.stations.map(s => {
  let location = s.location;
  if (s.id === 'cs_dong_trang') location = 'Xã Diên Khánh, Khánh Hòa';
  if (s.id === 'cs_vinh_phuong') location = 'Phường Bắc Nha Trang, Khánh Hòa';
  if (s.id === 'cs_xom_bong_cua_lon') location = 'Phường Bắc Nha Trang, Khánh Hòa';
  if (s.id === 'cs_dap_do_vinh') location = 'Phường Đô Vinh, Khánh Hòa';
  if (s.id === 'cs_cau_dao_long_dong_hai') location = 'Phường Đông Hải, Khánh Hòa';
  return { ...s, location };
});
fs.writeFileSync(bathyPath, JSON.stringify(bathyData, null, 2), 'utf8');
console.log('Updated khanhhoa_ninhthuan_river_bathymetry.json');

// 8. Update river_corridors_3d.json
const corridorPath = path.join(__dirname, '..', 'public', 'data', 'hydro', 'river_corridors_3d.json');
const corrData = JSON.parse(fs.readFileSync(corridorPath, 'utf8'));
corrData.corridors = corrData.corridors.map(c => ({
  ...c,
  province: 'Khánh Hòa'
}));
fs.writeFileSync(corridorPath, JSON.stringify(corrData, null, 2), 'utf8');
console.log('Updated river_corridors_3d.json');

// 9. Update hydrobasins_khanhhoa_ninhthuan.json
const hbPath = path.join(__dirname, '..', 'public', 'data', 'hydro', 'hydrobasins_khanhhoa_ninhthuan.json');
const hbData = JSON.parse(fs.readFileSync(hbPath, 'utf8'));
hbData.features = hbData.features.map(f => ({
  ...f,
  properties: {
    ...f.properties,
    province: 'Khánh Hòa'
  }
}));
fs.writeFileSync(hbPath, JSON.stringify(hbData, null, 2), 'utf8');
console.log('Updated hydrobasins_khanhhoa_ninhthuan.json');

// 10. Update sentinel1_flood_extent.json
const s1Path = path.join(__dirname, '..', 'public', 'data', 'hydro', 'sentinel1_flood_extent.json');
const s1Data = JSON.parse(fs.readFileSync(s1Path, 'utf8'));
s1Data.features = s1Data.features.map(f => ({
  ...f,
  properties: {
    ...f.properties,
    province: 'Khánh Hòa',
    zone_name: f.properties.zone_name.replace('Ninh Thuận', 'Khánh Hòa').replace('An Phước - Phước Nam', 'Phước Nam (Xã Thuận Nam)')
  }
}));
fs.writeFileSync(s1Path, JSON.stringify(s1Data, null, 2), 'utf8');
console.log('Updated sentinel1_flood_extent.json');

// 11. Update lakeatlas in both dirs
['hydro', 'hydrology'].forEach(d => {
  const p = path.join(__dirname, '..', 'public', 'data', d, 'lakeatlas_khanhhoa_ninhthuan.geojson');
  if (fs.existsSync(p)) {
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    data.features = data.features.map(f => {
      let prov = f.properties.province;
      if (prov === 'Ninh Thuận') prov = 'Khánh Hòa';
      if (prov === 'Ninh Thuận / Lâm Đồng') prov = 'Khánh Hòa / Lâm Đồng';
      let name = f.properties.name;
      if (name) name = name.replace('(Ninh Thuận)', '(Khánh Hòa)').replace('(Cam Lâm)', '(Xã Cam Lâm)');
      return {
        ...f,
        properties: {
          ...f.properties,
          name,
          province: prov
        }
      };
    });
    fs.writeFileSync(p, JSON.stringify(data), 'utf8');
    console.log(`Updated lakeatlas in ${d}`);
  }
});

// 12. Update riveratlas in both dirs
['hydro', 'hydrology'].forEach(d => {
  const p = path.join(__dirname, '..', 'public', 'data', d, 'riveratlas_khanhhoa_ninhthuan.geojson');
  if (fs.existsSync(p)) {
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    data.features = data.features.map(f => {
      let prov = f.properties.province;
      if (prov && prov.includes('Ninh Thuận')) prov = 'Khánh Hòa';
      return {
        ...f,
        properties: {
          ...f.properties,
          province: prov
        }
      };
    });
    fs.writeFileSync(p, JSON.stringify(data), 'utf8');
    console.log(`Updated riveratlas in ${d}`);
  }
});

// 13. Update khanhhoa_ninhthuan_flood_depth_hecras.geojson
const hecrasPath = path.join(__dirname, '..', 'public', 'data', 'hydrology', 'khanhhoa_ninhthuan_flood_depth_hecras.geojson');
if (fs.existsSync(hecrasPath)) {
  const hData = JSON.parse(fs.readFileSync(hecrasPath, 'utf8'));
  const HECRAS_DISTRICT_MAP = {
    vinh_phuong: 'Phường Bắc Nha Trang',
    vinh_ngoc: 'Phường Tây Nha Trang',
    dien_khanh: 'Xã Diên Khánh',
    ninh_hoa: 'Phường Ninh Hòa',
    phuoc_son: 'Xã Phước Hậu',
    an_hai: 'Phường Phan Rang',
    song_pha: 'Xã Lâm Sơn'
  };
  hData.features = hData.features.map(f => {
    let d = f.properties.district;
    for (const [k, v] of Object.entries(HECRAS_DISTRICT_MAP)) {
      if (f.properties.id.includes(k)) {
        d = v;
        break;
      }
    }
    return {
      ...f,
      properties: {
        ...f.properties,
        district: d,
        province: 'Khánh Hòa'
      }
    };
  });
  fs.writeFileSync(hecrasPath, JSON.stringify(hData), 'utf8');
  console.log('Updated khanhhoa_ninhthuan_flood_depth_hecras.geojson');
}

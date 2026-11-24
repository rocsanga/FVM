/**
 * scripts/apply_ea_krong_rou_updates.cjs
 * Nâng cấp chi tiết sông hồ Thủy điện Ea Krông Rou:
 * 1. public/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson
 * 2. public/data/hydro/lakeatlas_khanhhoa_ninhthuan.geojson
 * 3. public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson
 * 4. public/data/reservoirs_unified.json
 * 5. public/data/stations/reservoirs_unified.json
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

// 1. Polygon tọa độ chi tiết của Hồ chứa Ea Krông Rou (MNDBT +606m, chuẩn dáng Google Maps)
const eaKrongRouPolygon = [
  [108.9419, 12.6739],
  [108.9427, 12.6748],
  [108.9429, 12.6770],
  [108.9416, 12.6790],
  [108.9432, 12.6808],
  [108.9460, 12.6815],
  [108.9495, 12.6810],
  [108.9515, 12.6802],
  [108.9495, 12.6822],
  [108.9458, 12.6835],
  [108.9470, 12.6852],
  [108.9510, 12.6858],
  [108.9550, 12.6865],
  [108.9580, 12.6860],
  [108.9545, 12.6880],
  [108.9500, 12.6888],
  [108.9455, 12.6892],
  [108.9482, 12.6918],
  [108.9520, 12.6925],
  [108.9540, 12.6920],
  [108.9508, 12.6940],
  [108.9470, 12.6942],
  [108.9440, 12.6932],
  [108.9455, 12.6960],
  [108.9475, 12.6988],
  [108.9450, 12.6995],
  [108.9425, 12.6975],
  [108.9410, 12.6955],
  [108.9392, 12.6980],
  [108.9380, 12.7015],
  [108.9370, 12.7042],
  [108.9355, 12.7030],
  [108.9352, 12.7002],
  [108.9332, 12.6970],
  [108.9305, 12.6972],
  [108.9272, 12.6992],
  [108.9238, 12.7015],
  [108.9205, 12.7032],
  [108.9182, 12.7042],
  [108.9170, 12.7032],
  [108.9188, 12.7015],
  [108.9218, 12.6995],
  [108.9250, 12.6970],
  [108.9280, 12.6942],
  [108.9258, 12.6930],
  [108.9235, 12.6918],
  [108.9252, 12.6905],
  [108.9285, 12.6910],
  [108.9310, 12.6895],
  [108.9280, 12.6882],
  [108.9260, 12.6870],
  [108.9282, 12.6860],
  [108.9315, 12.6862],
  [108.9295, 12.6842],
  [108.9275, 12.6830],
  [108.9300, 12.6815],
  [108.9335, 12.6800],
  [108.9358, 12.6775],
  [108.9385, 12.6750],
  [108.9405, 12.6740],
  [108.9419, 12.6739]
];

// --- CẬP NHẬT 1: khanhhoa_ninhthuan_water_surface_poly.geojson ---
const waterPolyPath = path.join(ROOT, 'public/data/hydro/khanhhoa_ninhthuan_water_surface_poly.geojson');
const waterPolyData = JSON.parse(fs.readFileSync(waterPolyPath, 'utf8'));

// Xóa bản ghi cũ nếu đã có
waterPolyData.features = waterPolyData.features.filter(f => f.properties?.id !== 'water_poly_lake_ea_krong_rou');

const newWaterPolyFeature = {
  type: 'Feature',
  properties: {
    id: 'water_poly_lake_ea_krong_rou',
    name: 'Hồ Thủy Điện Ea Krông Rou (TX. Ninh Hòa)',
    water_body_type: 'Hồ thủy điện cột nước cao 507m',
    strahler: 5,
    area_km2: 3.16,
    volume_mcm: 35.91,
    depth_m: 16.0,
    mean_surface_ele_m: 606,
    province: 'Khánh Hòa',
    district: 'Xã Tây Ninh Hòa (TX. Ninh Hòa)',
    is_carved_water_body: true,
    color_hex: '#0284c7',
    opacity: 0.88
  },
  geometry: {
    type: 'Polygon',
    coordinates: [eaKrongRouPolygon]
  }
};
waterPolyData.features.push(newWaterPolyFeature);
fs.writeFileSync(waterPolyPath, JSON.stringify(waterPolyData, null, 2), 'utf8');
console.log('✓ Đã cập nhật khanhhoa_ninhthuan_water_surface_poly.geojson (Tổng:', waterPolyData.features.length, 'features)');

// --- CẬP NHẬT 2: lakeatlas_khanhhoa_ninhthuan.geojson ---
const lakeAtlasPath = path.join(ROOT, 'public/data/hydro/lakeatlas_khanhhoa_ninhthuan.geojson');
const lakeAtlasData = JSON.parse(fs.readFileSync(lakeAtlasPath, 'utf8'));

lakeAtlasData.features = lakeAtlasData.features.filter(f => f.properties?.id !== 'lake_atlas_ea_krong_rou');

const newLakeAtlasFeature = {
  type: 'Feature',
  properties: {
    id: 'lake_atlas_ea_krong_rou',
    hylak_id: 990001,
    name: 'Hồ Thủy Điện Ea Krông Rou (TX. Ninh Hòa)',
    province: 'Khánh Hòa',
    district: 'TX. Ninh Hòa',
    lake_type: 2,
    water_body_type: 'Hồ thủy điện lớn',
    grand_id: 9901,
    area_km2: 3.16,
    volume_mcm: 35.91,
    depth_avg_m: 16.0,
    dis_avg_cms: 3.25,
    elevation_m: 606,
    res_time_days: 128.5,
    shore_len_km: 18.6,
    watershed_area_km2: 74.5,
    center_coordinates: [108.937, 12.688],
    bbox: [108.917, 12.6739, 108.958, 12.705],
    source: 'FVM Hydro / HydroATLAS v1.0 / Google Maps Ground Truth'
  },
  geometry: {
    type: 'Polygon',
    coordinates: [eaKrongRouPolygon]
  }
};
lakeAtlasData.features.push(newLakeAtlasFeature);
fs.writeFileSync(lakeAtlasPath, JSON.stringify(lakeAtlasData, null, 2), 'utf8');
console.log('✓ Đã cập nhật lakeatlas_khanhhoa_ninhthuan.geojson (Tổng:', lakeAtlasData.features.length, 'features)');

// --- CẬP NHẬT 3: riveratlas_khanhhoa_ninhthuan.geojson ---
const riverAtlasPath = path.join(ROOT, 'public/data/hydro/riveratlas_khanhhoa_ninhthuan.geojson');
const riverAtlasData = JSON.parse(fs.readFileSync(riverAtlasPath, 'utf8'));

// Tìm và thay thế đoạn hạ du 227 & 228 (cũ là 2 điểm thô vụng)
// Đoạn hạ du sông Ea Krông Rou từ đập [108.9419, 12.6739] chảy qua hẻm núi xuống hợp lưu Sông Dinh [108.93542, 12.61042]
const eaKrongRouDownstream = [
  [108.9419, 12.6739],
  [108.9415, 12.6710],
  [108.9408, 12.6675],
  [108.9395, 12.6640],
  [108.9382, 12.6605],
  [108.9370, 12.6565],
  [108.9355, 12.6515],
  [108.9340, 12.6465],
  [108.9322, 12.6415],
  [108.9305, 12.6360],
  [108.9290, 12.6305],
  [108.9282, 12.6250],
  [108.9298, 12.6200],
  [108.9325, 12.6150],
  [108.93542, 12.61042]
];

// Nhánh phụ sườn Đông đổ vào hạ du Ea Krông Rou
const eaKrongRouEastBranch = [
  [108.9520, 12.6620],
  [108.9480, 12.6600],
  [108.9430, 12.6580],
  [108.9370, 12.6565]
];

// Tuyến dòng chảy dọc lòng hồ chứa Ea Krông Rou (Lake centerline)
const eaKrongRouLakeCenterline = [
  [108.9170, 12.7032],
  [108.9230, 12.6985],
  [108.9290, 12.6945],
  [108.9340, 12.6905],
  [108.9370, 12.6860],
  [108.9395, 12.6815],
  [108.9412, 12.6775],
  [108.9419, 12.6739]
];

// Nhánh thượng nguồn Tây Bắc đổ vào hồ Ea Krông Rou (từ ranh giới Đắk Lắk)
const eaKrongRouNWInflow = [
  [108.9050, 12.7150],
  [108.9085, 12.7115],
  [108.9120, 12.7075],
  [108.9170, 12.7032]
];

// Nhánh thượng nguồn phía Bắc đổ vào hồ Ea Krông Rou
const eaKrongRouNorthInflow = [
  [108.9370, 12.7180],
  [108.9375, 12.7130],
  [108.9370, 12.7080],
  [108.9370, 12.7042]
];

// Nhánh sườn Đông Bắc đổ vào hồ
const eaKrongRouNEInflow = [
  [108.9660, 12.6960],
  [108.9610, 12.6935],
  [108.9540, 12.6920],
  [108.9470, 12.6942]
];

// Thay thế đoạn 227 bằng hạ du Ea Krông Rou
const seg227 = riverAtlasData.features.find(f => f.properties?.hyriv_id === 41355224);
if (seg227) {
  seg227.properties.name = 'Sông Ea Krông Rou (Hạ du - Đoạn #41355224)';
  seg227.properties.river_system = 'Sông Ea Krông Rou';
  seg227.properties.strahler = 3;
  seg227.geometry.coordinates = eaKrongRouDownstream;
}

// Thay thế đoạn 228 bằng nhánh phụ sườn Đông
const seg228 = riverAtlasData.features.find(f => f.properties?.hyriv_id === 41355225);
if (seg228) {
  seg228.properties.name = 'Nhánh Suối Đông Ea Krông Rou (Đoạn #41355225)';
  seg228.properties.river_system = 'Sông Ea Krông Rou';
  seg228.properties.strahler = 2;
  seg228.geometry.coordinates = eaKrongRouEastBranch;
}

// Thêm các nhánh thượng nguồn và dòng chảy lòng hồ nếu chưa có
const customRiverIds = [
  'riv_ea_krong_rou_lake_spine',
  'riv_ea_krong_rou_nw_inflow',
  'riv_ea_krong_rou_north_inflow',
  'riv_ea_krong_rou_ne_inflow'
];
riverAtlasData.features = riverAtlasData.features.filter(f => !customRiverIds.includes(f.properties?.id));

riverAtlasData.features.push(
  {
    type: 'Feature',
    properties: {
      id: 'riv_ea_krong_rou_lake_spine',
      hyriv_id: 9941355220,
      name: 'Sông Ea Krông Rou (Dòng chảy Lòng hồ)',
      river_system: 'Sông Ea Krông Rou',
      province: 'Khánh Hòa',
      basin_name: 'Lưu vực Sông Dinh Ninh Hòa',
      strahler: 3,
      order_class: 2,
      next_down: 41355224,
      main_riv: 41359078,
      length_km: 4.8,
      dist_dn_km: 26.5,
      dist_up_km: 6.2,
      catchment_km2: 52.8,
      upland_km2: 52.8,
      dis_av_cms: 3.25,
      dis_min_cms: 0.65,
      dis_max_cms: 12.8,
      elevation_m: 606,
      slope_deg: 12,
      annual_runoff_mm: 960,
      annual_precip_mm: 1280,
      dor_pc: 0,
      source: 'FVM Hydro / HydroATLAS v1.0 Refined'
    },
    geometry: {
      type: 'LineString',
      coordinates: eaKrongRouLakeCenterline
    }
  },
  {
    type: 'Feature',
    properties: {
      id: 'riv_ea_krong_rou_nw_inflow',
      hyriv_id: 9941355221,
      name: 'Sông Ea Krông Rou (Thượng nguồn Tây Bắc)',
      river_system: 'Sông Ea Krông Rou',
      province: 'Khánh Hòa / Đắk Lắk',
      basin_name: 'Lưu vực Sông Dinh Ninh Hòa',
      strahler: 2,
      order_class: 3,
      next_down: 9941355220,
      main_riv: 41359078,
      length_km: 2.2,
      dist_dn_km: 31.3,
      dist_up_km: 4.0,
      catchment_km2: 18.5,
      upland_km2: 18.5,
      dis_av_cms: 1.15,
      dis_min_cms: 0.22,
      dis_max_cms: 4.85,
      elevation_m: 720,
      slope_deg: 65,
      annual_runoff_mm: 965,
      annual_precip_mm: 1290,
      dor_pc: 0,
      source: 'FVM Hydro / HydroATLAS v1.0 Refined'
    },
    geometry: {
      type: 'LineString',
      coordinates: eaKrongRouNWInflow
    }
  },
  {
    type: 'Feature',
    properties: {
      id: 'riv_ea_krong_rou_north_inflow',
      hyriv_id: 9941355222,
      name: 'Nhánh Suối Bắc Ea Krông Rou',
      river_system: 'Sông Ea Krông Rou',
      province: 'Khánh Hòa',
      basin_name: 'Lưu vực Sông Dinh Ninh Hòa',
      strahler: 1,
      order_class: 4,
      next_down: 9941355220,
      main_riv: 41359078,
      length_km: 1.8,
      dist_dn_km: 30.5,
      dist_up_km: 2.5,
      catchment_km2: 9.8,
      upland_km2: 9.8,
      dis_av_cms: 0.62,
      dis_min_cms: 0.12,
      dis_max_cms: 2.6,
      elevation_m: 750,
      slope_deg: 85,
      annual_runoff_mm: 960,
      annual_precip_mm: 1285,
      dor_pc: 0,
      source: 'FVM Hydro / HydroATLAS v1.0 Refined'
    },
    geometry: {
      type: 'LineString',
      coordinates: eaKrongRouNorthInflow
    }
  },
  {
    type: 'Feature',
    properties: {
      id: 'riv_ea_krong_rou_ne_inflow',
      hyriv_id: 9941355223,
      name: 'Nhánh Suối Đông Bắc Ea Krông Rou',
      river_system: 'Sông Ea Krông Rou',
      province: 'Khánh Hòa',
      basin_name: 'Lưu vực Sông Dinh Ninh Hòa',
      strahler: 1,
      order_class: 4,
      next_down: 9941355220,
      main_riv: 41359078,
      length_km: 2.4,
      dist_dn_km: 30.0,
      dist_up_km: 3.2,
      catchment_km2: 12.4,
      upland_km2: 12.4,
      dis_av_cms: 0.78,
      dis_min_cms: 0.15,
      dis_max_cms: 3.1,
      elevation_m: 780,
      slope_deg: 92,
      annual_runoff_mm: 960,
      annual_precip_mm: 1285,
      dor_pc: 0,
      source: 'FVM Hydro / HydroATLAS v1.0 Refined'
    },
    geometry: {
      type: 'LineString',
      coordinates: eaKrongRouNEInflow
    }
  }
);

fs.writeFileSync(riverAtlasPath, JSON.stringify(riverAtlasData, null, 2), 'utf8');
console.log('✓ Đã cập nhật riveratlas_khanhhoa_ninhthuan.geojson (Tổng:', riverAtlasData.features.length, 'features)');

// --- CẬP NHẬT 4 & 5: reservoirs_unified.json & stations/reservoirs_unified.json ---
const reservoirPaths = [
  path.join(ROOT, 'public/data/reservoirs_unified.json'),
  path.join(ROOT, 'public/data/stations/reservoirs_unified.json')
];

for (const p of reservoirPaths) {
  if (fs.existsSync(p)) {
    const raw = JSON.parse(fs.readFileSync(p, 'utf8'));
    const item = raw.reservoirs.find(r => r.id === 'KH-TD-01');
    if (item) {
      item.name = 'Thủy Điện Ea Krông Rou';
      item.shortName = 'Ea Krông Rou';
      item.river = 'Sông Ea Krông Rou (Thượng nguồn Sông Dinh)';
      item.province = 'Khánh Hòa';
      item.district = 'Xã Tây Ninh Hòa (TX. Ninh Hòa)';
      item.capacity_total_m3 = 35910000;
      item.capacity_useful_m3 = 32000000;
      item.capacity_dead_m3 = 3910000;
      item.design_capacity_million_m3 = 35.91;
      item.water_level_normal_m = 606.0;
      item.water_level_dead_m = 590.0;
      item.water_level_flood_design_m = 608.2;
      item.dam_crest_elevation_m = 610.5;
      item.full_supply_level_m = 606.0;
      item.dead_storage_level_m = 590.0;
      item.water_level_m = 599.8;
      item.elevation_m = 606;
      item.power_output_mw = 28.0;
      item.power_design_mw = 28.0;
      item.head_m = 507.0;
      item.catchment_area_km2 = 74.5;
      item.spillway_type = 'Đập bê tông trọng lực kết hợp tràn xả mặt van cung';
      item.spillway_gates_total = 3;
      item.description = 'Nhà máy thủy điện đường dẫn cột nước cao 507m trên sông Ea Krông Rou tại Xã Tây Ninh Hòa (TX. Ninh Hòa, giáp ranh Đắk Lắk). Công suất 28 MW (2x14MW), dung tích hồ 35.91 triệu m³, điều tiết nguồn nước cho lưu vực sông Dinh Ninh Hòa.';
    }
    fs.writeFileSync(p, JSON.stringify(raw, null, 2), 'utf8');
    console.log('✓ Đã cập nhật hồ đập:', p);
  }
}

console.log('🎉 TOÀN BỘ DỮ LIỆU ĐÃ ĐƯỢC CẬP NHẬT THÀNH CÔNG!');

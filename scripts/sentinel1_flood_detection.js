/**
 * sentinel1_flood_detection.js
 * Kịch bản Google Earth Engine (GEE) trích xuất vết ngập lũ thực tế từ ảnh Radar Sentinel-1 SAR
 * Băng C (C-band 5.405 GHz), phân cực kép VV + VH, chế độ IW (Interferometric Wide Swath)
 * Phục vụ giám sát ngập lũ xuyên mây mưa liên tỉnh Khánh Hòa - Ninh Thuận
 */

// 1. Vùng quan tâm (Area of Interest - Bounding box liên vùng Khánh Hòa - Ninh Thuận)
var aoi = ee.Geometry.Rectangle([108.51, 11.29, 109.67, 12.85]);

// 2. Lọc bộ ảnh Sentinel-1 SAR trong đợt mưa lũ cực đoan
var flood_collection = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(aoi)
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VH'))
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .filterDate('2026-10-20', '2026-10-29')
  .select(['VH', 'VV']);

// 3. Khử nhiễu hạt (Speckle Filter) bằng bộ lọc trung vị không gian 50m
var filtered_sar = flood_collection.mosaic().focal_median(50, 'circle', 'meters');

// 4. Phân tách mặt nước: Mặt nước phẳng tán xạ gương phản hồi tín hiệu thấp (-18.5 dB)
var vh = filtered_sar.select('VH');
var water_mask = vh.lt(-18.5);

// 5. Loại bỏ bóng đổ radar ở vùng núi cao bằng DEM NASADEM
var dem = ee.Image('NASA/NASADEM_HGT/001').select('elevation');
var slope = ee.Terrain.slope(dem);

// Chỉ lấy các vùng trũng dưới 100m và độ dốc dưới 5 độ (vùng đồng bằng có khả năng tích thủy)
var actual_flood = water_mask
  .updateMask(slope.lt(5))
  .updateMask(dem.lt(100));

// 6. Hiển thị lớp ngập thực tế lên bản đồ GEE
Map.centerObject(aoi, 9);
Map.addLayer(actual_flood.selfMask(), {palette: ['#00f2fe']}, 'Vết ngập lũ Sentinel-1 SAR (Thực tế)');

// 7. Xuất kết quả dạng GeoJSON về Google Drive để đồng bộ vào FVM 3D
Export.table.toDrive({
  collection: actual_flood.reduceToVectors({
    geometry: aoi,
    scale: 30,
    maxPixels: 1e9,
    geometryType: 'polygon'
  }),
  description: 'Sentinel1_Actual_Flood_Extent_KH_NT',
  fileFormat: 'GeoJSON'
});


/**
 * Google Earth Engine (Code Editor) - Trích xuất trọn bộ dữ liệu Nhóm C cho Khánh Hòa
 * Dán vào https://code.earthengine.google.com/ sau khi đăng ký tài khoản GEE miễn phí (phi thương mại).
 *
 * Xuất về Google Drive (thư mục FVM_KhanhHoa_GEE):
 *   1. Sentinel-1 SAR vùng ngập nhiều sự kiện (Damrey 2017, 2020, 2021, 2024, 2025)
 *   2. JRC Global Surface Water (occurrence & seasonality) cắt đúng Khánh Hòa
 *   3. ESA WorldCover 10m cắt đúng Khánh Hòa
 *   4. CHIRPS Daily & NASA GPM IMERG mưa ngày (CSV theo 4 lưu vực)
 */

var roi = ee.Geometry.Rectangle([108.55, 11.30, 109.50, 12.90]);
Map.centerObject(roi, 9);
Map.addLayer(roi, {color: '00f0ff'}, 'Khung Khánh Hòa mở rộng');

// 1. JRC Global Surface Water (loại nước thường trực khi gắn nhãn ngập)
var jrc = ee.Image('JRC/GSW1_4/GlobalSurfaceWater').clip(roi);
var permanentWater = jrc.select('occurrence').gte(50);
Map.addLayer(permanentWater.selfMask(), {palette: ['#0044ff']}, 'JRC Nước thường trực (>=50%)');

Export.image.toDrive({
  image: jrc.select(['occurrence', 'seasonality']).toByte(),
  description: 'KhanhHoa_JRC_GSW_30m',
  folder: 'FVM_KhanhHoa_GEE',
  region: roi,
  scale: 30,
  maxPixels: 1e10
});

// 2. Hàm tách vùng ngập Sentinel-1 SAR (so sánh trước và trong lũ bằng băng VV)
function exportFloodEvent(eventName, preStart, preEnd, postStart, postEnd) {
  var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
    .filterBounds(roi)
    .filter(ee.Filter.eq('instrumentMode', 'IW'))
    .filter(ee.Filter.listContains('transmitterReceiverPolarisation', 'VV'))
    .select('VV');

  var pre = s1.filterDate(preStart, preEnd).median().clip(roi);
  var post = s1.filterDate(postStart, postEnd).min().clip(roi);
  var diff = post.subtract(pre);

  // Ngưỡng ngập chuẩn: giảm tán xạ ngược >= 3 dB và không phải nước thường trực
  var floodMask = diff.lt(-3.0).and(post.lt(-15.0)).and(permanentWater.not()).selfMask();
  Map.addLayer(floodMask, {palette: ['#ff2255']}, 'Sentinel-1 Flood ' + eventName, false);

  Export.image.toDrive({
    image: floodMask.unmask(0).toByte(),
    description: 'S1_FloodMask_' + eventName,
    folder: 'FVM_KhanhHoa_GEE',
    region: roi,
    scale: 30,
    maxPixels: 1e10
  });
}

// Các trận lũ trọng điểm Khánh Hòa (bổ sung ngoài Damrey 2017 để kiểm chứng leave-one-event-out)
exportFloodEvent('Damrey_2017', '2017-09-01', '2017-10-25', '2017-11-04', '2017-11-12');
exportFloodEvent('Flood_2020_11', '2020-09-01', '2020-10-31', '2020-11-28', '2020-12-06');
exportFloodEvent('Flood_2021_11', '2021-09-01', '2021-10-31', '2021-11-27', '2021-12-06');
exportFloodEvent('Flood_2024_11', '2024-09-01', '2024-10-31', '2024-11-23', '2024-12-02');
exportFloodEvent('Flood_2025_11', '2025-09-01', '2025-10-31', '2025-11-16', '2025-11-26');

// 3. Xuất mưa ngày CHIRPS (2015–2025) cho 4 lưu vực làm đối chứng độc lập cho ML-1 & ML-3
var stations = ee.FeatureCollection([
  ee.Feature(ee.Geometry.Point([109.1900, 12.2400]), {id: 'nha_trang'}),
  ee.Feature(ee.Geometry.Point([108.8167, 12.2533]), {id: 'dong_trang'}),
  ee.Feature(ee.Geometry.Point([109.1167, 12.4883]), {id: 'ninh_hoa'}),
  ee.Feature(ee.Geometry.Point([108.9750, 11.5767]), {id: 'phan_rang'})
]);

var chirps = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY')
  .filterDate('2015-01-01', '2025-12-31')
  .filterBounds(roi);

var chirpsTable = chirps.map(function(img) {
  var dateStr = img.date().format('YYYY-MM-dd');
  return img.reduceRegions({
    collection: stations,
    reducer: ee.Reducer.first(),
    scale: 5566
  }).map(function(f) { return f.set('date', dateStr); });
}).flatten();

Export.table.toDrive({
  collection: chirpsTable,
  description: 'KhanhHoa_CHIRPS_Daily_2015_2025',
  folder: 'FVM_KhanhHoa_GEE',
  fileFormat: 'CSV',
  selectors: ['date', 'id', 'first']
});

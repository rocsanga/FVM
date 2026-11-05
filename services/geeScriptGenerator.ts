/**
 * geeScriptGenerator.ts
 * Bộ sinh mã kịch bản Google Earth Engine (GEE Script Generator)
 * Chuyên dụng cho Hệ thống 3D FVM Khánh Hòa - Ninh Thuận (Khánh Hòa mở rộng)
 * 
 * Bounding Box (ROI) toàn vùng sáp nhập:
 * North: 12.850°N (Đèo Cả, Vạn Ninh)
 * South: 11.299°N (Cà Ná, Thuận Nam)
 * West:  108.517°E (Khánh Vĩnh, Phước Bình, Đèo Ngoạn Mục)
 * East:  109.668°E (Mũi Đôi, Hòn Gốm, Biển Đông)
 */

export interface GEEScriptOptions {
  startDate: string;
  endDate: string;
  numberOfTrees: number;
  polarization: 'VV' | 'VH' | 'BOTH';
  includeDEM: boolean;
  includeSentinel2: boolean;
  sarThresholdDb: number;
}

export class GEEScriptGenerator {
  public static readonly DEFAULT_OPTIONS: GEEScriptOptions = {
    startDate: '2026-10-25',
    endDate: '2026-11-05',
    numberOfTrees: 500,
    polarization: 'VH',
    includeDEM: true,
    includeSentinel2: true,
    sarThresholdDb: -16.5,
  };

  /**
   * Sinh mã JavaScript chuẩn cho Google Earth Engine Code Editor
   */
  public static generateScript(options: Partial<GEEScriptOptions> = {}): string {
    const opts = { ...this.DEFAULT_OPTIONS, ...options };

    return `/**
 * =========================================================================
 * GOOGLE EARTH ENGINE (GEE) FLOOD RISK & RANDOM FOREST ANALYSIS SCRIPT
 * DỰ ÁN HỆ THỐNG 3D THỦY VĂN & ĐỊA HÌNH KHÁNH HÒA - NINH THUẬN (FVM 3D)
 * =========================================================================
 * Vùng nghiên cứu (ROI): Toàn bộ không gian sáp nhập Khánh Hòa - Ninh Thuận
 * Mô hình: Random Forest Ensemble (${opts.numberOfTrees} Decision Trees)
 * Viễn thám: Sentinel-1 SAR GRD + Sentinel-2 MSI + NASADEM 30m + CHIRPS
 * Ngày khởi tạo: ${new Date().toISOString().split('T')[0]}
 */

// 1. KHAI BÁO VÙNG NGHIÊN CỨU ROI (KHÁNH HÒA - NINH THUẬN HỢP NHẤT)
var roi = ee.Geometry.Polygon([
  [
    [108.517, 12.850], // Cực Tây Bắc (Đèo Cả - Khánh Vĩnh)
    [109.668, 12.850], // Cực Đông Bắc (Mũi Đôi, Vịnh Vân Phong)
    [109.668, 11.299], // Cực Đông Nam (Vịnh Phan Rang, Cà Ná)
    [108.517, 11.299], // Cực Tây Nam (VQG Phước Bình, Đèo Ngoạn Mục)
    [108.517, 12.850]
  ]
]);

Map.centerObject(roi, 9);
Map.setOptions('SATELLITE');

// 2. DỮ LIỆU ĐỘ CAO SỐ & ĐỘ DỐC (NASADEM 30M)
var dem = ee.Image('NASA/NASADEM_HGT/001').select('elevation').clip(roi);
var slope = ee.Terrain.slope(dem);

// Tính Topographic Wetness Index (TWI): ln(a / tan(slope))
var radiansSlope = slope.multiply(Math.PI).divide(180).max(0.01);
var flowAccum = ee.Image('WWF/HydroSHEDS/15ACC').clip(roi);
var twi = flowAccum.add(1).multiply(30).divide(radiansSlope.tan()).log().rename('twi');

// 3. ẢNH VIỄN THÁM RADAR XUYÊN MÂY SENTINEL-1 SAR (VẾT NGẬP THỰC TẾ)
var s1 = ee.ImageCollection('COPERNICUS/S1_GRD')
  .filterBounds(roi)
  .filterDate('${opts.startDate}', '${opts.endDate}')
  .filter(ee.Filter.listContains('transmitterReceiverPolarisation', '${opts.polarization}'))
  .filter(ee.Filter.eq('instrumentMode', 'IW'))
  .select('${opts.polarization}')
  .mean()
  .clip(roi);

// Lọc nhiễu đốm Speckle bằng bộ lọc Focal Median 50m
var s1Filtered = s1.focal_median(50, 'circle', 'meters');

// Phân tách vết ngập nước SAR theo ngưỡng decibel (${opts.sarThresholdDb} dB)
var floodExtentSAR = s1Filtered.lt(${opts.sarThresholdDb})
  .and(slope.lt(5.0)) // Loại bỏ vùng bóng núi dốc
  .rename('flood_sar');

// 4. ẢNH QUANG HỌC SENTINEL-2 & CHỈ SỐ NƯỚC MNDWI
var s2 = ee.ImageCollection('COPERNICUS/S2_SR_HARMONIZED')
  .filterBounds(roi)
  .filterDate('${opts.startDate}', '${opts.endDate}')
  .filter(ee.Filter.lt('CLOUDY_PIXEL_PERCENTAGE', 25))
  .median()
  .clip(roi);

// MNDWI = (Green - SWIR1) / (Green + SWIR1) -> (B3 - B11) / (B3 + B11)
var mndwi = s2.normalizedDifference(['B3', 'B11']).rename('mndwi');
// NDVI = (NIR - Red) / (NIR + Red) -> (B8 - B4) / (B8 + B4)
var ndvi = s2.normalizedDifference(['B8', 'B4']).rename('ndvi');

// 5. LƯỢNG MƯA VỆ TINH CHIRPS TÍCH LŨY
var chirps = ee.ImageCollection('UCSB-CHG/CHIRPS/DAILY')
  .filterBounds(roi)
  .filterDate('${opts.startDate}', '${opts.endDate}')
  .sum()
  .clip(roi)
  .rename('rainfall_accum');

// 6. KẾT HỢP CÁC LỚP ĐẶC TRƯNG VÀO RASTER ĐA BĂNG
var featureStack = ee.Image.cat([
  dem.rename('elevation'),
  slope.rename('slope'),
  twi,
  s1Filtered.rename('sar_vh'),
  mndwi,
  ndvi,
  chirps
]);

// 7. HUẤN LUYỆN MÔ HÌNH RANDOM FOREST (${opts.numberOfTrees} TREES)
// Tạo tập mẫu huấn luyện tự động từ vết ngập SAR và vùng đất cao an toàn
var waterSamples = floodExtentSAR.updateMask(floodExtentSAR.eq(1)).sample({
  region: roi,
  scale: 30,
  numPixels: 3000,
  seed: 42
}).map(function(feat) { return feat.set('class', 1); });

var nonWaterSamples = dem.gt(20.0).and(slope.gt(3.0)).sample({
  region: roi,
  scale: 30,
  numPixels: 3000,
  seed: 42
}).map(function(feat) { return feat.set('class', 0); });

var trainingData = waterSamples.merge(nonWaterSamples);

// Khởi tạo bộ phân loại Random Forest
var rfClassifier = ee.Classifier.smileRandomForest({
  numberOfTrees: ${opts.numberOfTrees},
  variablesPerSplit: 3,
  minLeafPopulation: 2,
  seed: 42
}).setOutputMode('PROBABILITY').train({
  features: featureStack.sampleRegions({
    collection: trainingData,
    properties: ['class'],
    scale: 30
  }),
  classProperty: 'class',
  inputProperties: ['elevation', 'slope', 'twi', 'sar_vh', 'mndwi', 'ndvi', 'rainfall_accum']
});

// Phân loại xác suất ngập lụt toàn vùng
var floodProbability = featureStack.classify(rfClassifier).rename('flood_prob');

// 8. HIỂN THỊ CÁC LỚP LÊN BẢN ĐỒ GEE
Map.addLayer(dem, {min: 0, max: 1500, palette: ['006600', 'ffff00', 'ff6600', '993300']}, 'NASADEM Elevation', false);
Map.addLayer(s1Filtered, {min: -25, max: -5, palette: ['000000', 'ffffff']}, 'Sentinel-1 SAR VH Filtered', false);
Map.addLayer(floodExtentSAR.selfMask(), {palette: ['00e5ff']}, 'Sentinel-1 SAR Vết Ngập Thực Tế (Otsu)', true);
Map.addLayer(floodProbability, {
  min: 0.2, 
  max: 0.9, 
  palette: ['ffffcc', 'ffeda0', 'fed976', 'feb24c', 'fd8d3c', 'fc4e2a', 'e31a1c', 'bd0026', '800026']
}, 'GeoAI Random Forest ${opts.numberOfTrees} Cây (Xác Suất Ngập)', true);

print("✅ Đã hoàn tất phân tích GeoAI Random Forest cho vùng Khánh Hòa - Ninh Thuận!");
`;
  }
}


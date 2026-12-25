/**
 * FVM 3D Khánh Hòa — Offline-First PWA Service Worker (v5)
 * - Precache song song theo lô (batch = 6) vỏ ứng dụng, bản đồ hiển thị gọn nhẹ (_display.geojson) & font PBF nội địa
 * - Tiết kiệm > 1,3 MB so với bản precache cũ bằng cách không precache GeoJSON thô khổng lồ
 * - Network-First cho /data/ kèm chuẩn hóa khóa cache theo pathname (bỏ query ?t=...)
 */

const CACHE_VERSION = 'fvm-3d-khanhhoa-pwa-v5';
const CORE_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/fvm-logo-dark.webp',
  '/fvm-logo-dark.png',
  '/pwa-icon.svg',
  '/pwa-icon-192.png',
  '/pwa-icon-512.png',
  // Font MapLibre tự lưu trữ (hỗ trợ tiếng Việt 100% offline, không phụ thuộc demotiles.maplibre.org)
  '/fonts/Noto%20Sans%20Regular/0-255.pbf',
  '/fonts/Noto%20Sans%20Regular/256-511.pbf',
  '/fonts/Noto%20Sans%20Regular/7680-7935.pbf',
  '/fonts/Noto%20Sans%20Bold/0-255.pbf',
  '/fonts/Noto%20Sans%20Bold/256-511.pbf',
  '/fonts/Noto%20Sans%20Bold/7680-7935.pbf',
  // Dữ liệu khởi động lõi tối ưu (dùng bản _display.geojson 66 KB thay vì bản gốc 1,36 MB)
  '/data/khanhhoa_ninhthuan_dem_grid.json',
  '/data/hydrology_stations_unified.json',
  '/data/reservoirs_unified.json',
  '/data/rain_stations_unified.json',
  '/data/khanhhoa_boundary_display.geojson',
  '/data/khanhhoa_outside_mask_display.geojson',
  // Dữ liệu cảnh báo tự động ML-3 & khoa học
  '/data/warnings.json',
  '/data/warnings_history.json',
  '/data/ml/phase3_ml_suite_summary.json',
  '/data/ml/ml3_lightweight_model.json',
  '/data/flood/sentinel1_multi_event_summary.json',
  '/data/hydro/glofas_return_periods.json',
  '/data/hydro/planar_vs_hand_crosscheck.json',
  '/data/hydro/marine_tide_khanhhoa.json',
  '/data/hydro/worldcover_basin_stats.json',
  '/data/osm_schools_hospitals_khanhhoa.geojson',
];

async function precacheInBatches(cache, urls, batchSize = 6) {
  for (let i = 0; i < urls.length; i += batchSize) {
    const batch = urls.slice(i, i + batchSize);
    await Promise.allSettled(
      batch.map(async (url) => {
        try {
          await cache.add(url);
        } catch {
          // Bỏ qua an toàn nếu 1 tài nguyên tạm thời chưa sẵn sàng
        }
      })
    );
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      await precacheInBatches(cache, CORE_PRECACHE_URLS, 6);
      await self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Chỉ cache tài nguyên cùng nguồn gốc (tránh làm đầy bộ nhớ với tile vệ tinh ngoài vô hạn)
  if (url.origin !== self.location.origin) return;

  // Không cache API nội bộ dev server
  if (url.pathname.startsWith('/api/')) return;

  // Dữ liệu JSON/GeoJSON/Binary trong /data/: Network-First + chuẩn hóa khóa cache theo pathname (bỏ ?t=...)
  if (url.pathname.startsWith('/data/')) {
    const canonicalKey = new Request(url.origin + url.pathname);
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(canonicalKey, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(canonicalKey))
    );
    return;
  }

  // Tài nguyên tĩnh (HTML/JS/CSS/SVG/PNG/WEBP/PBF): Stale-While-Revalidate + Cache fallback
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => cached || caches.match('/index.html'));
      return cached || networkFetch;
    })
  );
});

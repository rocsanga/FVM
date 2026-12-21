/**
 * FVM 3D Khánh Hòa — Offline-First PWA Service Worker (v3)
 * - Precache đầy đủ vỏ ứng dụng & dữ liệu khởi động cốt lõi (DEM, trạm thủy văn, ranh giới, cảnh báo ML-3)
 * - Chuẩn hóa khóa cache cho /data/... (bỏ query ?t=...) tránh phình Cache Storage khi làm mới thủ công
 */

const CACHE_VERSION = 'fvm-3d-khanhhoa-pwa-v4';
const CORE_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.png',
  '/fvm-logo.png',
  '/fvm-logo-dark.png',
  '/pwa-icon.svg',
  '/pwa-icon-192.png',
  '/pwa-icon-512.png',
  // Dữ liệu khởi động lõi bắt buộc để app mở được offline
  '/data/khanhhoa_ninhthuan_dem_grid.json',
  '/data/hydrology_stations_unified.json',
  '/data/reservoirs_unified.json',
  '/data/rain_stations_unified.json',
  '/data/khanhhoa_boundary.geojson',
  '/data/khanhhoa_outside_mask.geojson',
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

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then(async (cache) => {
      for (const url of CORE_PRECACHE_URLS) {
        try {
          await cache.add(url);
        } catch {
          // Bỏ qua nếu 1 tệp chưa sẵn sàng lúc cài đặt
        }
      }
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

  // Tài nguyên tĩnh (HTML/JS/CSS/SVG/PNG): Stale-While-Revalidate / Cache-First fallback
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

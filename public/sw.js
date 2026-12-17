/**
 * FVM 3D Khánh Hòa — Offline-First PWA Service Worker (Giai đoạn 5)
 * Lưu đệm tài nguyên vỏ ứng dụng và các tệp dữ liệu lõi để người dân & học sinh
 * vẫn xem được bản đồ mẫu, hướng dẫn an toàn, bài học và kịch bản phát lại khi mất mạng.
 */

const CACHE_VERSION = 'fvm-3d-khanhhoa-pwa-v1';
const CORE_PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/pwa-icon.svg',
  '/data/warnings.json',
  '/data/warnings_history.json',
  '/data/hydro/glofas_return_periods.json',
  '/data/hydro/planar_vs_hand_crosscheck.json',
  '/data/hydro/marine_tide_khanhhoa.json',
  '/data/hydro/worldcover_basin_stats.json',
  '/data/osm_schools_hospitals_khanhhoa.geojson',
  '/data/ml/phase3_ml_suite_summary.json',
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
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Chỉ cache tài nguyên cùng nguồn gốc (tránh làm đầy bộ nhớ với tile vệ tinh ngoài vô hạn)
  if (url.origin !== self.location.origin) return;

  // Dữ liệu JSON/GeoJSON: Network-First (luôn ưu tiên bản mới nhất, mất mạng trả cache)
  if (url.pathname.startsWith('/data/')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.status === 200) {
            const clone = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, clone)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(req))
    );
    return;
  }

  // Tài nguyên tĩnh (HTML/JS/CSS/SVG): Stale-While-Revalidate / Cache-First fallback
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

/**
 * src/data/loaders/urbanBuildingsLoader.ts
 * Bộ nạp dữ liệu mô hình tòa nhà 3D phân mảnh theo khu vực (On-Demand per Zone)
 * Hỗ trợ giải nén Gzip trên trình duyệt + lưu đệm IndexedDB (OfflineCacheService)
 */

import { OfflineCacheService } from '../cache/offlineCache';
import type {
  UrbanBuildingsFeatureCollection,
  UrbanZoneId,
  UrbanZoneMetadata,
  UrbanZonesManifest,
} from '../../types/urbanFlood.types';

const MANIFEST_URL = '/data/urban_buildings/zones_manifest.json';
const ZONE_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 ngày

let manifestMemoryCache: UrbanZonesManifest | null = null;
const zoneMemoryCache = new Map<UrbanZoneId, UrbanBuildingsFeatureCollection>();

async function gunzipArrayBufferToText(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  // Kiểm tra magic bytes Gzip (0x1f 0x8b) — đề phòng dev server/CDN đã tự giải nén Content-Encoding: gzip
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (!isGzip) {
    return new TextDecoder('utf-8').decode(bytes);
  }

  if (typeof DecompressionStream !== 'undefined') {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    return new Response(stream).text();
  }

  throw new Error('Trình duyệt không hỗ trợ giải nén DecompressionStream(gzip) cho dữ liệu nhà 3D.');
}

function normalizeZoneFeatures(
  fc: UrbanBuildingsFeatureCollection,
  zone: UrbanZoneMetadata
): UrbanBuildingsFeatureCollection {
  const baseElev = zone.baseElevationM;
  for (let i = 0; i < fc.features.length; i++) {
    const feat = fc.features[i];
    const p = feat.properties;
    if (typeof p.base_rel_m !== 'number' || !Number.isFinite(p.base_rel_m)) {
      p.base_rel_m = Math.max(0, Number((p.ground_elev_m - baseElev).toFixed(2)));
    }
    if (typeof p.top_rel_m !== 'number' || !Number.isFinite(p.top_rel_m)) {
      p.top_rel_m = Number((p.base_rel_m + p.height_m).toFixed(2));
    }
  }
  return fc;
}

export class UrbanBuildingsLoader {
  public static async loadManifest(forceRefresh = false): Promise<UrbanZonesManifest> {
    if (manifestMemoryCache && !forceRefresh) {
      return manifestMemoryCache;
    }
    const resp = await fetch(MANIFEST_URL, { cache: forceRefresh ? 'no-cache' : 'default' });
    if (!resp.ok) {
      throw new Error(`Không thể tải danh mục khu vực Nhà 3D (${resp.status}).`);
    }
    const manifest = (await resp.json()) as UrbanZonesManifest;
    manifestMemoryCache = manifest;
    return manifest;
  }

  public static async loadZoneBuildings(
    zone: UrbanZoneMetadata
  ): Promise<UrbanBuildingsFeatureCollection> {
    const memHit = zoneMemoryCache.get(zone.id);
    if (memHit) {
      return memHit;
    }

    const cacheKey = `fvm_urban_buildings_v1_${zone.id}_${zone.buildingCount}`;
    const data = await OfflineCacheService.getOrFetch<UrbanBuildingsFeatureCollection>(
      cacheKey,
      async () => {
        const resp = await fetch(zone.dataFile);
        if (!resp.ok) {
          throw new Error(
            `Không thể tải dữ liệu tòa nhà 3D khu vực ${zone.name} (${resp.status}).`
          );
        }
        const buf = await resp.arrayBuffer();
        const text = await gunzipArrayBufferToText(buf);
        const parsed = JSON.parse(text) as UrbanBuildingsFeatureCollection;
        return normalizeZoneFeatures(parsed, zone);
      },
      ZONE_CACHE_TTL_MS
    );

    zoneMemoryCache.set(zone.id, data);
    return data;
  }

  public static getCachedZoneBuildings(zoneId: UrbanZoneId): UrbanBuildingsFeatureCollection | null {
    return zoneMemoryCache.get(zoneId) || null;
  }

  public static findNearestReadyZone(
    lon: number,
    lat: number,
    zones: readonly UrbanZoneMetadata[]
  ): UrbanZoneMetadata | null {
    const ready = zones.filter((z) => z.status === 'ready');
    if (ready.length === 0) return null;
    let best = ready[0];
    let bestDistSq = Infinity;
    for (const z of ready) {
      const dLon = z.center[0] - lon;
      const dLat = z.center[1] - lat;
      const dSq = dLon * dLon + dLat * dLat;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        best = z;
      }
    }
    return best;
  }
}

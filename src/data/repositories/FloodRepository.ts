/**
 * src/data/repositories/FloodRepository.ts
 * Kho dữ liệu Ngập Lụt, Vùng Rủi Ro, Điểm Nguy Cấp & Mạng Lưới Sơ Tán FVM 3D
 * Tầng Dữ Liệu (Data Layer)
 */

import { SpatialDataLoader } from '../loaders/spatialDataLoader';
import type {
  CriticalInfrastructurePOI,
  SafeShelterVerified,
  FloodZone,
} from '../../types/flood.types';

export class FloodRepository {
  private static instance: FloodRepository | null = null;
  private criticalPois: CriticalInfrastructurePOI[] = [];
  private safeShelters: SafeShelterVerified[] = [];
  private floodZones: FloodZone[] = [];
  private isLoaded = false;

  public static getInstance(): FloodRepository {
    if (!FloodRepository.instance) {
      FloodRepository.instance = new FloodRepository();
    }
    return FloodRepository.instance;
  }

  public async initialize(): Promise<void> {
    if (this.isLoaded) return;
    try {
      const [poisData, sheltersData, zonesData] = await Promise.all([
        SpatialDataLoader.loadGeoJson<{ pois: CriticalInfrastructurePOI[] }>('/data/critical_infrastructure_poi.json').catch(() => ({ pois: [] })),
        SpatialDataLoader.loadGeoJson<{ shelters: SafeShelterVerified[] }>('/data/evacuation_shelters_verified.json').catch(() => ({ shelters: [] })),
        SpatialDataLoader.loadGeoJson<{ zones: FloodZone[] }>('/data/flood_zones_unified.json').catch(() => ({ zones: [] })),
      ]);

      this.criticalPois = poisData.pois || [];
      this.safeShelters = sheltersData.shelters || [];
      this.floodZones = zonesData.zones || [];
      this.isLoaded = true;
    } catch (err) {
      console.warn('[FloodRepository] Cảnh báo nạp dữ liệu rủi ro lũ:', err);
    }
  }

  public getCriticalPOIs(): CriticalInfrastructurePOI[] {
    return this.criticalPois;
  }

  public getSafeShelters(): SafeShelterVerified[] {
    return this.safeShelters;
  }

  public getFloodZones(): FloodZone[] {
    return this.floodZones;
  }

  /**
   * Nạp vết ngập viễn thám thực tế từ ảnh vệ tinh Radar Sentinel-1 SAR (Damrey 2017)
   */
  public async getSentinel1GroundTruth(): Promise<any> {
    return SpatialDataLoader.loadGeoJson(
      '/data/flood/sentinel1_flood_groundtruth_2017.geojson',
      'fvm_sentinel1_groundtruth_2017'
    );
  }

  /**
   * Nạp chuỗi thời gian quan trắc lũ lịch sử (Historical Events Time Series)
   */
  public async getHistoricalFloodEvents(): Promise<any> {
    return SpatialDataLoader.loadGeoJson(
      '/data/flood/historical_flood_events.json',
      'fvm_historical_flood_events'
    );
  }
}

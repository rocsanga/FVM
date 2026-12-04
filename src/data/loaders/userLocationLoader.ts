/**
 * src/data/loaders/userLocationLoader.ts
 * Bộ nạp Vị Trí Chính Xác Cao (Strict GPS / GNSS / Wi-Fi Trình Duyệt & Ghim Thủ Công)
 *
 * Nguyên tắc:
 * - Không sử dụng định vị ước lượng qua địa chỉ IP (do IP thường lệch theo trạm ISP 5–50 km).
 * - Chỉ kích hoạt HTML5 Geolocation (`enableHighAccuracy: true, maximumAge: 0`) khi người dùng chọn "Có".
 * - Cho phép người dùng tự chấm ghim chính xác trên bản đồ 3D nếu thiết bị không có GPS phần cứng.
 */

import {
  HYDRO_STUDY_BOUNDS,
  type UserLocationPoint,
  type UserLocationSource,
} from '../../types/location.types';

/**
 * Kiểm tra tọa độ có nằm trong phạm vi lưới địa hình & thủy văn Khánh Hòa – Ninh Thuận hay không
 */
export function isInsideHydroDomain(
  lon: number,
  lat: number,
  bounds: { west: number; south: number; east: number; north: number } = HYDRO_STUDY_BOUNDS
): boolean {
  return (
    Number.isFinite(lon) &&
    Number.isFinite(lat) &&
    lon >= bounds.west &&
    lon <= bounds.east &&
    lat >= bounds.south &&
    lat <= bounds.north
  );
}

/**
 * Chuẩn hóa đối tượng vị trí chính xác của người dùng (làm tròn ~1 m)
 */
export function createUserLocationPoint(params: {
  lon: number;
  lat: number;
  source: UserLocationSource;
  accuracyMeters?: number;
  label?: string;
  provinceHint?: string;
}): UserLocationPoint {
  const lon = Math.round(params.lon * 100000) / 100000;
  const lat = Math.round(params.lat * 100000) / 100000;
  const accuracyMeters = Math.max(
    1,
    Math.round(params.accuracyMeters ?? (params.source === 'gps' ? 20 : 5))
  );
  const defaultLabel =
    params.source === 'gps'
      ? 'Vị trí GPS thực tế của bạn'
      : 'Điểm đã ghim trên bản đồ 3D';

  return {
    lon,
    lat,
    source: params.source,
    accuracyMeters,
    label: params.label || defaultLabel,
    provinceHint: params.provinceHint,
    isInsideStudyDomain: isInsideHydroDomain(lon, lat),
    updatedAtIso: new Date().toISOString(),
  };
}

/**
 * Chọn mức zoom bay cận cảnh phù hợp với độ chính xác thực tế của thiết bị (giữ <= maxZoom 14.5)
 */
export function getFlyZoomForUserLocation(loc: UserLocationPoint): number {
  if (loc.source === 'gps' && loc.accuracyMeters > 1500) {
    return 13.6;
  }
  return 14.3;
}

export interface BrowserGeolocationError {
  code: 'unsupported' | 'permission_denied' | 'position_unavailable' | 'timeout';
  message: string;
}

/**
 * Yêu cầu định vị GPS chính xác cao từ trình duyệt (maximumAge = 0 để không dùng tọa độ cũ)
 */
export function requestBrowserGeolocation(timeoutMs = 15000): Promise<UserLocationPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const err: BrowserGeolocationError = {
        code: 'unsupported',
        message: 'Trình duyệt không hỗ trợ định vị GPS hoặc đang chạy ngoài ngữ cảnh bảo mật HTTPS.',
      };
      reject(err);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve(
          createUserLocationPoint({
            lon: pos.coords.longitude,
            lat: pos.coords.latitude,
            source: 'gps',
            accuracyMeters: pos.coords.accuracy || 20,
            label: 'Vị trí GPS thực tế của bạn',
          })
        );
      },
      (geoErr) => {
        const mapped: BrowserGeolocationError =
          geoErr.code === 1
            ? {
                code: 'permission_denied',
                message: 'Trình duyệt chưa được cấp quyền vị trí. Hãy cấp quyền hoặc bấm "Ghim Điểm" trên bản đồ.',
              }
            : geoErr.code === 3
              ? {
                  code: 'timeout',
                  message: 'Hết thời gian chờ tín hiệu GPS. Vui lòng thử lại hoặc dùng "Ghim Điểm" trực tiếp.',
                }
              : {
                  code: 'position_unavailable',
                  message: 'Thiết bị không thu được tọa độ GPS chính xác lúc này.',
                };
        reject(mapped);
      },
      {
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 0,
      }
    );
  });
}

/**
 * Theo dõi liên tục thay đổi tọa độ GPS (trả về hàm hủy theo dõi)
 */
export function watchBrowserGeolocation(
  onUpdate: (loc: UserLocationPoint) => void,
  onError?: (err: BrowserGeolocationError) => void
): () => void {
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (pos) => {
      onUpdate(
        createUserLocationPoint({
          lon: pos.coords.longitude,
          lat: pos.coords.latitude,
          source: 'gps',
          accuracyMeters: pos.coords.accuracy || 20,
          label: 'Vị trí GPS thực tế của bạn',
        })
      );
    },
    (geoErr) => {
      if (!onError) return;
      onError({
        code: geoErr.code === 1 ? 'permission_denied' : geoErr.code === 3 ? 'timeout' : 'position_unavailable',
        message: geoErr.message || 'Không thể cập nhật vị trí GPS liên tục.',
      });
    },
    {
      enableHighAccuracy: true,
      timeout: 15_000,
      maximumAge: 0,
    }
  );

  return () => navigator.geolocation.clearWatch(watchId);
}

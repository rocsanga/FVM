/**
 * src/utils/warningStaleness.ts
 * Đánh giá độ tươi (freshness / staleness) phía client cho snapshot cảnh báo ML-3 (/data/warnings.json)
 * Tránh trường hợp GitHub Actions ngừng chạy hoặc cache cũ khiến giao diện vẫn báo "Trực tiếp" dù dữ liệu đã lỗi thời.
 */

export interface WarningFreshnessInput {
  updated_at_utc?: string | null;
  updated_at_vn?: string | null;
  cadence_hours?: number | null;
  is_stale?: boolean;
  stale_reason?: string | null;
}

export interface WarningStalenessResult {
  /** True nếu backend đánh dấu stale HOẶC tuổi dữ liệu vượt quá 2 × chu kỳ cập nhật (mặc định > 6 giờ) */
  isStale: boolean;
  /** True nếu chính trình duyệt phát hiện timestamp đã quá hạn */
  isClientStale: boolean;
  /** Số giờ đã trôi qua kể từ updated_at_utc (null nếu timestamp không hợp lệ) */
  ageHours: number | null;
  /** Chuỗi mô tả ngắn gọn thời gian đã trôi qua bằng tiếng Việt */
  ageLabelVi: string;
  /** Lý do hiển thị cho người dùng */
  reasonVi: string | null;
}

export function formatAgeVi(ageHours: number): string {
  if (!Number.isFinite(ageHours) || ageHours < 0) return 'vừa cập nhật';
  if (ageHours < 1) {
    const mins = Math.max(1, Math.round(ageHours * 60));
    return `${mins} phút trước`;
  }
  if (ageHours < 48) {
    return `${Math.round(ageHours)} giờ trước`;
  }
  const days = Math.floor(ageHours / 24);
  const remHours = Math.round(ageHours % 24);
  return remHours > 0 ? `${days} ngày ${remHours} giờ trước` : `${days} ngày trước`;
}

export function evaluateWarningStaleness(
  warning: WarningFreshnessInput | null | undefined,
  nowMs: number = Date.now()
): WarningStalenessResult {
  if (!warning) {
    return {
      isStale: true,
      isClientStale: true,
      ageHours: null,
      ageLabelVi: 'chưa có dữ liệu',
      reasonVi: 'Chưa nạp được bản tin cảnh báo ML-3',
    };
  }

  const cadenceHours =
    typeof warning.cadence_hours === 'number' && warning.cadence_hours > 0
      ? warning.cadence_hours
      : 3;
  const maxFreshHours = cadenceHours * 2; // Quá 2 chu kỳ (mặc định > 6 giờ) coi như cũ

  const parsedMs = warning.updated_at_utc ? Date.parse(warning.updated_at_utc) : Number.NaN;
  const ageHours = Number.isFinite(parsedMs) ? Math.max(0, (nowMs - parsedMs) / 3_600_000) : null;
  const isClientStale = ageHours !== null && ageHours > maxFreshHours;
  const isStale = Boolean(warning.is_stale) || isClientStale;
  const ageLabelVi = ageHours !== null ? formatAgeVi(ageHours) : 'không rõ thời điểm';

  let reasonVi: string | null = warning.stale_reason || null;
  if (!reasonVi && isClientStale) {
    reasonVi = `Bản tin cập nhật ${ageLabelVi} (vượt quá ngưỡng ${maxFreshHours} giờ)`;
  }

  return {
    isStale,
    isClientStale,
    ageHours,
    ageLabelVi,
    reasonVi,
  };
}

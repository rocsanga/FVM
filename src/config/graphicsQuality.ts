/**
 * src/config/graphicsQuality.ts
 * Quản lý 3 mức chất lượng đồ họa tự động (Cao / Vừa / Thấp) cho FVM 3D
 * Giúp thiết bị di động & máy cấu hình yếu chạy mượt mà vẫn giữ đủ 100% tính năng.
 */

export type GraphicsQualityTier = 'high' | 'medium' | 'low';

export interface GraphicsQualityPreset {
  tier: GraphicsQualityTier;
  label: string;
  description: string;
  maxPixelRatio: number;
  antialias: boolean;
  fadeDuration: number;
  hillshadeEnabled: boolean;
  maxPitch: number;
  defaultExaggeration: number;
  waterFullShader: boolean;
  lodSimplifyOnMove: boolean;
  replayStepHours: number;
}

export const GRAPHICS_QUALITY_PRESETS: Record<GraphicsQualityTier, GraphicsQualityPreset> = {
  high: {
    tier: 'high',
    label: 'Cao',
    description: 'Chi tiết tối đa cho máy tính (B-Spline thích ứng, Hillshade, pitch 85°)',
    maxPixelRatio: 1.25,
    antialias: true,
    fadeDuration: 0,
    hillshadeEnabled: true,
    maxPitch: 85,
    defaultExaggeration: 1.5,
    waterFullShader: true,
    lodSimplifyOnMove: true,
    replayStepHours: 0.25,
  },
  medium: {
    tier: 'medium',
    label: 'Vừa',
    description: 'Cân bằng độ nét & 40–60 FPS (giảm antialias, đơn giản hóa khi kéo)',
    maxPixelRatio: 1.0,
    antialias: false,
    fadeDuration: 0,
    hillshadeEnabled: true,
    maxPitch: 72,
    defaultExaggeration: 1.25,
    waterFullShader: true,
    lodSimplifyOnMove: true,
    replayStepHours: 0.5,
  },
  low: {
    tier: 'low',
    label: 'Thấp',
    description: 'Tối ưu mượt 60 FPS cho điện thoại & máy yếu (pixelRatio ≤ 1.0, tắt đổ bóng 3D)',
    maxPixelRatio: 1.0,
    antialias: false,
    fadeDuration: 0,
    hillshadeEnabled: false,
    maxPitch: 60,
    defaultExaggeration: 1.0,
    waterFullShader: false,
    lodSimplifyOnMove: true,
    replayStepHours: 1.0,
  },
};

export const GRAPHICS_QUALITY_STORAGE_KEY = 'fvm_graphics_quality_v1';

export function detectInitialGraphicsQuality(): GraphicsQualityTier {
  if (typeof window === 'undefined') return 'high';

  try {
    const saved = window.localStorage?.getItem(GRAPHICS_QUALITY_STORAGE_KEY);
    if (saved === 'high' || saved === 'medium' || saved === 'low') {
      return saved;
    }
  } catch {
    // ignore storage restriction
  }

  const isMobileViewport =
    typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 639px)').matches;
  const nav = typeof navigator !== 'undefined' ? (navigator as any) : {};
  const deviceMemory: number | undefined = typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined;
  const cores: number | undefined =
    typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined;

  if (
    (deviceMemory !== undefined && deviceMemory <= 2) ||
    (cores !== undefined && cores <= 2)
  ) {
    return 'low';
  }

  if (
    isMobileViewport ||
    (deviceMemory !== undefined && deviceMemory <= 4) ||
    (cores !== undefined && cores <= 4)
  ) {
    return isMobileViewport ? 'low' : 'medium';
  }

  return 'high';
}

export function stepDownGraphicsQuality(current: GraphicsQualityTier): GraphicsQualityTier | null {
  if (current === 'high') return 'medium';
  if (current === 'medium') return 'low';
  return null;
}

export function saveGraphicsQualityPreference(tier: GraphicsQualityTier): void {
  try {
    window.localStorage?.setItem(GRAPHICS_QUALITY_STORAGE_KEY, tier);
  } catch {
    // ignore
  }
}

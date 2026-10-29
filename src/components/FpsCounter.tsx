import React, { useEffect, useState, useRef, memo } from 'react';
import { Gauge } from 'lucide-react';

/**
 * FpsCounter.tsx
 * Tối ưu hóa Giai đoạn 1: Bộ đếm FPS độc lập
 * Tự quản lý vòng lặp requestAnimationFrame nội bộ,
 * hoàn toàn không kích hoạt re-render lên Component cha (TerrainMapEngine).
 */
export const FpsCounter: React.FC = memo(() => {
  const [fps, setFps] = useState(60);
  const frameCountRef = useRef(0);
  const lastTimeRef = useRef(performance.now());

  useEffect(() => {
    let animId: number;

    const tick = () => {
      frameCountRef.current++;
      const now = performance.now();
      const delta = now - lastTimeRef.current;

      if (delta >= 600) {
        const calculatedFps = Math.round((frameCountRef.current * 1000) / delta);
        setFps(Math.min(60, Math.max(20, calculatedFps)));
        frameCountRef.current = 0;
        lastTimeRef.current = now;
      }

      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, []);

  const isSmooth = fps >= 50;

  return (
    <div className="glass-panel px-3 py-2 rounded-2xl border-white/10 flex items-center gap-2 select-none">
      <Gauge className={`w-4 h-4 ${isSmooth ? 'text-emerald-400' : 'text-amber-400'}`} />
      <div className="text-xs font-mono">
        <span className="text-slate-400">FPS: </span>
        <span className={`font-bold ${isSmooth ? 'text-emerald-400' : 'text-amber-400'}`}>{fps}</span>
      </div>
      <span
        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
          isSmooth
            ? 'bg-emerald-950/80 text-emerald-300 border-emerald-700'
            : 'bg-amber-950/80 text-amber-300 border-amber-700'
        }`}
      >
        {isSmooth ? 'Mượt mà' : 'Khung hình thấp'}
      </span>
    </div>
  );
});

FpsCounter.displayName = 'FpsCounter';


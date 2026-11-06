import React, { useEffect, useRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';

interface HydraulicParticleFlowLayerProps {
  map: MapLibreMap | null;
  visible: boolean;
}

// Tuyến đường tim sông cho các hạt di chuyển dọc theo lưu vực lũ
const RIVER_PATHS: [number, number][][] = [
  // 1. Sông Cái Nha Trang
  [
    [108.850, 12.300],
    [108.920, 12.285],
    [109.010, 12.270],
    [109.090, 12.255],
    [109.150, 12.245],
    [109.198, 12.242]
  ],
  // 2. Nhánh Sông Chò đổ vào Sông Cái
  [
    [108.880, 12.380],
    [108.940, 12.330],
    [109.010, 12.270]
  ],
  // 3. Sông Dinh Phan Rang
  [
    [108.780, 11.780],
    [108.820, 11.750],
    [108.890, 11.680],
    [108.950, 11.600],
    [109.000, 11.560],
    [109.035, 11.545]
  ],
  // 4. Tuyến thoát lũ Hồ Đá Bàn - Ninh Hòa
  [
    [109.070, 12.580],
    [109.110, 12.540],
    [109.140, 12.500],
    [109.185, 12.485]
  ],
  // 5. Tuyến Sông Lu - Sông Quao Thuận Nam
  [
    [108.860, 11.490],
    [108.910, 11.450],
    [108.970, 11.410]
  ]
];

interface FlowParticle {
  pathIndex: number;
  segmentIndex: number;
  segmentProgress: number; // 0 -> 1
  speed: number;
  size: number;
  alpha: number;
}

export const HydraulicParticleFlowLayer: React.FC<HydraulicParticleFlowLayerProps> = ({
  map,
  visible
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const particlesRef = useRef<FlowParticle[]>([]);

  useEffect(() => {
    if (!visible) {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      return;
    }

    // Khởi tạo các hạt dòng chảy
    const count = 180;
    const initialParticles: FlowParticle[] = [];
    for (let i = 0; i < count; i++) {
      const pathIndex = Math.floor(Math.random() * RIVER_PATHS.length);
      const path = RIVER_PATHS[pathIndex];
      const maxSeg = Math.max(1, path.length - 1);
      const segmentIndex = Math.floor(Math.random() * maxSeg);
      const segmentProgress = Math.random();
      const speed = 0.003 + Math.random() * 0.005; // Tốc độ trôi dạt
      const size = 1.8 + Math.random() * 2.2;
      const alpha = 0.5 + Math.random() * 0.5;

      initialParticles.push({
        pathIndex,
        segmentIndex,
        segmentProgress,
        speed,
        size,
        alpha
      });
    }
    particlesRef.current = initialParticles;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let isRunning = true;

    const render = () => {
      if (!isRunning || !canvas || !map) return;

      const width = canvas.width;
      const height = canvas.height;

      // Hiệu ứng mờ dần (trail glow)
      ctx.fillStyle = 'rgba(2, 6, 23, 0.18)';
      ctx.fillRect(0, 0, width, height);

      const particles = particlesRef.current;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const path = RIVER_PATHS[p.pathIndex];
        const maxSeg = path.length - 1;

        p.segmentProgress += p.speed;
        if (p.segmentProgress >= 1.0) {
          p.segmentProgress = 0;
          p.segmentIndex++;
          if (p.segmentIndex >= maxSeg) {
            // Tái sinh ở đầu nguồn
            p.segmentIndex = 0;
            p.pathIndex = Math.floor(Math.random() * RIVER_PATHS.length);
          }
        }

        const currentSegPath = RIVER_PATHS[p.pathIndex];
        const p1 = currentSegPath[p.segmentIndex];
        const p2 = currentSegPath[Math.min(p.segmentIndex + 1, currentSegPath.length - 1)];

        if (!p1 || !p2) continue;

        // Nội suy tọa độ địa lý
        const lon = p1[0] + (p2[0] - p1[0]) * p.segmentProgress;
        const lat = p1[1] + (p2[1] - p1[1]) * p.segmentProgress;

        // Chiếu sang tọa độ màn hình Pixel của MapLibre
        const projected = map.project([lon, lat]);
        const x = projected.x;
        const y = projected.y;

        // Kiểm tra xem có nằm trong vùng nhìn thấy không
        if (x < -20 || x > width + 20 || y < -20 || y > height + 20) {
          continue;
        }

        // Vẽ hạt phát sáng Neon Cyan/Blue
        ctx.beginPath();
        ctx.arc(x, y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(56, 189, 248, ${p.alpha})`;
        ctx.shadowColor = '#06b6d4';
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0; // reset
      }

      animFrameRef.current = requestAnimationFrame(render);
    };

    // Resize canvas theo kích thước viewport
    const handleResize = () => {
      if (!canvas || !map) return;
      const container = map.getContainer();
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    animFrameRef.current = requestAnimationFrame(render);

    return () => {
      isRunning = false;
      window.removeEventListener('resize', handleResize);
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [map, visible]);

  if (!visible) return null;

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none z-10 w-full h-full"
      style={{ mixBlendMode: 'screen' }}
    />
  );
};


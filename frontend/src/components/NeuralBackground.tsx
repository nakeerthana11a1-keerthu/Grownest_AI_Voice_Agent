import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
}

const NODE_COLORS = [
  'rgba(37, 99, 235, 0.62)',   // Royal Blue
  'rgba(14, 165, 233, 0.65)',  // Sky Blue
  'rgba(6, 182, 212, 0.65)',   // Turquoise
  'rgba(124, 58, 237, 0.58)',  // Soft Violet
  'rgba(13, 148, 136, 0.6)',   // Teal
  'rgba(244, 63, 94, 0.48)',   // Subtle Coral
];

export const NeuralBackground: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const count = Math.min(48, Math.max(24, Math.floor((width * height) / 32000)));
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.42,
      vy: (Math.random() - 0.5) * 0.42,
      r: 2 + (i % 3) * 1.1,
      color: NODE_COLORS[i % NODE_COLORS.length],
    }));

    const maxDist = 165;

    const tick = () => {
      ctx.clearRect(0, 0, width, height);

      // Update and draw connections
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        for (let j = i + 1; j < particles.length; j += 1) {
          const q = particles[j];
          const dx = p.x - q.x;
          const dy = p.y - q.y;
          const dist = Math.hypot(dx, dy);
          if (dist < maxDist) {
            const alpha = (1 - dist / maxDist) * 0.28;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.strokeStyle =
              (i + j) % 2 === 0
                ? `rgba(37, 99, 235, ${alpha})`
                : `rgba(13, 148, 136, ${alpha})`;
            ctx.lineWidth = 1.05;
            ctx.stroke();
          }
        }
      }

      // Draw glowing neural nodes
      for (const p of particles) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2.4, 0, Math.PI * 2);
        ctx.fillStyle = p.color.replace(/[\d.]+\)$/, '0.14)');
        ctx.fill();

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = p.color;
        ctx.fill();
      }

      animId = window.requestAnimationFrame(tick);
    };

    animId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background:
          'linear-gradient(135deg, #DBEAFE 0%, #E0E7FF 28%, #EDE9FE 60%, #CCFBF1 100%)',
      }}
    >
      {/* Animated floating colour aura orbs */}
      <div
        className="animate-float-slow absolute -top-28 left-[12%] h-[460px] w-[460px] rounded-full opacity-60 blur-[95px]"
        style={{ background: 'radial-gradient(circle, rgba(56,189,248,0.45) 0%, transparent 70%)' }}
      />
      <div
        className="animate-float-slow absolute top-[22%] right-[8%] h-[420px] w-[420px] rounded-full opacity-55 blur-[100px]"
        style={{
          background: 'radial-gradient(circle, rgba(139,92,246,0.38) 0%, transparent 70%)',
          animationDelay: '-4s',
        }}
      />
      <div
        className="animate-float-slow absolute -bottom-24 left-[36%] h-[440px] w-[440px] rounded-full opacity-55 blur-[105px]"
        style={{
          background: 'radial-gradient(circle, rgba(20,184,166,0.38) 0%, transparent 70%)',
          animationDelay: '-8s',
        }}
      />
      <div
        className="animate-float-slow absolute bottom-[14%] right-[22%] h-[280px] w-[280px] rounded-full opacity-40 blur-[90px]"
        style={{
          background: 'radial-gradient(circle, rgba(251,113,133,0.34) 0%, transparent 70%)',
          animationDelay: '-6s',
        }}
      />

      {/* Subtle digital coordinate grid */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.36]" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <pattern id="ai-tech-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke="rgba(99,102,241,0.14)" strokeWidth="0.7" />
            <circle cx="0" cy="0" r="1.25" fill="rgba(14,165,233,0.35)" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#ai-tech-grid)" />
      </svg>

      {/* Flowing animated AI voice & data wave ribbons */}
      <svg
        className="animate-wave-slide absolute inset-0 h-full w-[106%] -left-[3%] opacity-55"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="wave-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#0EA5E9" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#2563EB" stopOpacity="0.45" />
            <stop offset="68%" stopColor="#7C3AED" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#06B6D4" stopOpacity="0.12" />
          </linearGradient>
          <linearGradient id="wave-grad-2" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.12" />
            <stop offset="45%" stopColor="#8B5CF6" stopOpacity="0.38" />
            <stop offset="80%" stopColor="#FB7185" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.1" />
          </linearGradient>
        </defs>

        <path
          d="M -40 660 C 260 540, 520 750, 860 560 C 1120 415, 1290 520, 1500 360"
          fill="none"
          stroke="url(#wave-grad-1)"
          strokeWidth="2.2"
        />
        <path
          d="M -40 685 C 280 570, 540 770, 880 585 C 1140 445, 1300 545, 1500 390"
          fill="none"
          stroke="url(#wave-grad-2)"
          strokeWidth="1.6"
          strokeDasharray="10 14"
          className="animate-dash-flow"
        />
        <path
          d="M -40 220 C 310 325, 570 120, 910 250 C 1160 345, 1310 185, 1500 155"
          fill="none"
          stroke="url(#wave-grad-1)"
          strokeWidth="1.8"
          strokeDasharray="8 12"
          className="animate-dash-flow"
        />
      </svg>

      {/* Live animated floating particle & neural network canvas */}
      <canvas ref={canvasRef} className="absolute inset-0" />
    </div>
  );
};

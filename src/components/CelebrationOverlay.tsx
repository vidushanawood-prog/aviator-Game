import { useEffect, useRef } from 'react';
import { CheckCircle2, Sparkles, X } from 'lucide-react';
import { formatDataMB } from '../utils/crashMath';

interface CelebrationOverlayProps {
  addedMB: number | null;
  onDismiss: () => void;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
  gravity: number;
  isConfetti: boolean;
  rotation: number;
  vr: number;
}

const COLORS = ['#E11D48', '#FB7185', '#10B981', '#34D399', '#FBBF24', '#F8FAFC', '#38BDF8'];

export function CelebrationOverlay({ addedMB, onDismiss }: CelebrationOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (addedMB === null) return;

    const autoCloseTimer = window.setTimeout(() => {
      onDismissRef.current();
    }, 5500);

    const canvas = canvasRef.current;
    if (!canvas) return () => window.clearTimeout(autoCloseTimer);

    const ctx = canvas.getContext('2d');
    if (!ctx) return () => window.clearTimeout(autoCloseTimer);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles: BurstParticle[] = [];

    const spawnFirework = (cx: number, cy: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.25;
        const speed = 2.4 + Math.random() * 6.5;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.2,
          color: COLORS[Math.floor(Math.random() * COLORS.length)],
          size: 3 + Math.random() * 4.5,
          life: 0,
          maxLife: 58 + Math.random() * 34,
          gravity: 0.11,
          isConfetti: i % 2 === 0,
          rotation: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.24,
        });
      }
    };

    const w0 = window.innerWidth;
    const h0 = window.innerHeight;
    spawnFirework(w0 * 0.25, h0 * 0.32, 42);
    spawnFirework(w0 * 0.75, h0 * 0.3, 42);
    spawnFirework(w0 * 0.5, h0 * 0.22, 48);

    const wave1 = window.setTimeout(() => {
      spawnFirework(window.innerWidth * 0.35, window.innerHeight * 0.42, 36);
      spawnFirework(window.innerWidth * 0.68, window.innerHeight * 0.38, 36);
    }, 550);

    const wave2 = window.setTimeout(() => {
      spawnFirework(window.innerWidth * 0.5, window.innerHeight * 0.28, 44);
    }, 1150);

    let rafId = 0;
    const animate = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity;
        p.vx *= 0.985;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.vr;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = p.color;
        if (p.isConfetti) {
          ctx.fillRect(-p.size * 0.6, -p.size * 0.32, p.size * 1.2, p.size * 0.64);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();

      if (particles.length > 0) {
        rafId = requestAnimationFrame(animate);
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      window.clearTimeout(autoCloseTimer);
      window.clearTimeout(wave1);
      window.clearTimeout(wave2);
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
    };
  }, [addedMB]);

  if (addedMB === null) return null;

  return (
    <div className="fixed inset-0 z-[80] pointer-events-none flex items-center justify-center p-4">
      <canvas ref={canvasRef} className="fixed inset-0 w-full h-full pointer-events-none" />

      <div
        role="alertdialog"
        aria-live="assertive"
        className="relative pointer-events-auto w-full max-w-md bg-[#121722]/98 border-2 border-emerald-400/70 rounded-2xl p-6 shadow-2xl shadow-emerald-950/70 flex flex-col items-center text-center gap-3"
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close celebration popup"
          className="absolute top-3 right-3 min-h-[32px] min-w-[32px] rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="w-14 h-14 rounded-2xl bg-emerald-500/20 border border-emerald-400/50 flex items-center justify-center text-emerald-300 shadow-lg shadow-emerald-950/50">
          <CheckCircle2 className="w-8 h-8" />
        </div>

        <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-300">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Deposit Credited</span>
          <Sparkles className="w-3.5 h-3.5" />
        </div>

        <p className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug">
          Your payment validated successfully - received{' '}
          <span className="font-mono text-emerald-400">{formatDataMB(addedMB)}</span>
        </p>

        <button
          type="button"
          onClick={onDismiss}
          className="mt-1 min-h-[42px] px-6 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer"
        >
          Awesome, Let&apos;s Fly!
        </button>
      </div>
    </div>
  );
}

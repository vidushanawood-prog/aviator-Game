import { useEffect, useRef, useState } from 'react';
import { AviatorPlane } from './AviatorPlane';
import { formatDataMB, formatMultiplier, getMultiplierTier, rawMultiplierAtElapsed } from '../utils/crashMath';

export type RoundPhase = 'WAITING' | 'FLYING' | 'CRASHED';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  hue: 'crimson' | 'amber';
}

interface Star {
  x: number;
  y: number;
  speed: number;
  size: number;
  alpha: number;
}

interface FlightCanvasProps {
  phase: RoundPhase;
  multiplier: number;
  rawMultiplier: number;
  elapsedSeconds: number;
  countdownRemaining: number;
  countdownTotal: number;
  crashPoint: number | null;
  roundId: number;
  totalActiveBet: number;
  totalCashedOutPayout: number;
  highestCashOutMult: number | null;
  hasUncashedBet: boolean;
  autoCashOutGuide: number | null;
  animationsEnabled: boolean;
}

export function FlightCanvas({
  phase,
  multiplier,
  rawMultiplier,
  elapsedSeconds,
  countdownRemaining,
  countdownTotal,
  crashPoint,
  roundId,
  totalActiveBet,
  totalCashedOutPayout,
  highestCashOutMult,
  hasUncashedBet,
  autoCashOutGuide,
  animationsEnabled,
}: FlightCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const planeRef = useRef<HTMLDivElement | null>(null);

  const particlesRef = useRef<Particle[]>([]);
  const starsRef = useRef<Star[]>(
    Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      speed: 0.25 + Math.random() * 0.75,
      size: 1 + Math.random() * 1.6,
      alpha: 0.15 + Math.random() * 0.45,
    }))
  );
  const prevPhaseRef = useRef<RoundPhase>(phase);
  const [resizeTick, setResizeTick] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setResizeTick((t) => t + 1));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (width === 0 || height === 0) return;

    if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, width, height);

    const padLeft = width < 480 ? 36 : 48;
    const padRight = width < 480 ? 28 : 42;
    const padTop = 26;
    const padBottom = width < 480 ? 28 : 34;

    const plotW = Math.max(80, width - padLeft - padRight);
    const plotH = Math.max(80, height - padTop - padBottom);
    const originX = padLeft;
    const originY = height - padBottom;

    // 1. Rotating Aviator Sunburst Radar Rays (behind grid)
    if (animationsEnabled) {
      ctx.save();
      const rayOriginX = originX;
      const rayOriginY = originY;
      const rayRadius = Math.hypot(width, height) * 1.1;
      const baseAngle =
        phase === 'FLYING'
          ? elapsedSeconds * 0.18
          : phase === 'WAITING'
            ? (Date.now() * 0.00012) % (Math.PI * 2)
            : elapsedSeconds * 0.18;
      const rayCount = 14;
      for (let i = 0; i < rayCount; i++) {
        if (i % 2 !== 0) continue;
        const a0 = baseAngle + (i / rayCount) * Math.PI * 2;
        const a1 = baseAngle + ((i + 0.65) / rayCount) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(rayOriginX, rayOriginY);
        ctx.arc(rayOriginX, rayOriginY, rayRadius, a0, a1);
        ctx.closePath();
        ctx.fillStyle =
          phase === 'CRASHED'
            ? 'rgba(225, 29, 72, 0.025)'
            : phase === 'FLYING'
              ? 'rgba(225, 29, 72, 0.048)'
              : 'rgba(148, 163, 184, 0.025)';
        ctx.fill();
      }
      ctx.restore();

      // 2. Parallax Speed Stars during flight (halted cleanly on crash)
      const speedBoost =
        phase === 'FLYING'
          ? 0.002 + Math.min(0.012, (rawMultiplier - 1) * 0.0018)
          : phase === 'WAITING'
            ? 0.0004
            : 0;
      for (const s of starsRef.current) {
        if (speedBoost > 0) {
          s.x -= speedBoost * s.speed;
          if (phase === 'FLYING') {
            s.y += speedBoost * s.speed * 0.25;
          }
          if (s.x < 0) s.x = 1;
          if (s.y > 1) s.y = 0;
        }

        const sx = s.x * width;
        const sy = s.y * height;
        ctx.fillStyle = `rgba(248, 250, 252, ${s.alpha})`;
        if (phase === 'FLYING' && rawMultiplier > 1.3) {
          ctx.fillRect(sx, sy, s.size * 3.5, s.size * 0.85);
        } else {
          ctx.beginPath();
          ctx.arc(sx, sy, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // 3. Subtle Radar Grid & Axes
    const maxTimeScale = Math.max(8, elapsedSeconds * 1.15);
    const maxMultScale = Math.max(2.2, rawMultiplier * 1.18);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.055)';
    ctx.lineWidth = 1;

    const yTicks = 4;
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    for (let i = 0; i <= yTicks; i++) {
      const ratio = i / yTicks;
      const yPos = originY - ratio * plotH;
      const tickVal = 1 + ratio * (maxMultScale - 1);

      ctx.beginPath();
      ctx.moveTo(originX, yPos);
      ctx.lineTo(width - padRight, yPos);
      ctx.stroke();

      ctx.fillText(`${tickVal.toFixed(1)}x`, originX - 6, yPos);
    }

    const xTicks = 5;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let i = 0; i <= xTicks; i++) {
      const ratio = i / xTicks;
      const xPos = originX + ratio * plotW;
      const secVal = ratio * maxTimeScale;

      ctx.beginPath();
      ctx.moveTo(xPos, padTop);
      ctx.lineTo(xPos, originY);
      ctx.stroke();

      if (i > 0) {
        ctx.fillText(`${secVal.toFixed(0)}s`, xPos, originY + 8);
      }
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(originX, padTop);
    ctx.lineTo(originX, originY);
    ctx.lineTo(width - padRight, originY);
    ctx.stroke();

    // Auto cash-out target guide line
    if (autoCashOutGuide !== null && autoCashOutGuide > 1 && autoCashOutGuide <= maxMultScale) {
      const targetRatio = (autoCashOutGuide - 1) / (maxMultScale - 1);
      const targetY = originY - targetRatio * plotH;
      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.5)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(originX, targetY);
      ctx.lineTo(width - padRight, targetY);
      ctx.stroke();
      ctx.fillStyle = 'rgba(52, 211, 153, 0.88)';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'bottom';
      ctx.fillText(`Auto ${autoCashOutGuide.toFixed(2)}x`, width - padRight - 4, targetY - 4);
      ctx.restore();
    }

    // 4. Trajectory Curve & Tip Coordinates
    let tipX = originX;
    let tipY = originY;
    let slopeAngle = -14;

    if ((phase === 'FLYING' || phase === 'CRASHED') && elapsedSeconds > 0.0001) {
      const steps = 64;
      const tEnd = elapsedSeconds;
      const points: { x: number; y: number }[] = [];

      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * tEnd;
        const m = rawMultiplierAtElapsed(t);
        const normX = Math.min(1, t / maxTimeScale);
        const normY = Math.min(1, Math.max(0, (m - 1) / (maxMultScale - 1)));
        const px = originX + Math.pow(normX, 0.92) * plotW;
        const py = originY - Math.pow(normY, 0.95) * plotH;
        points.push({ x: px, y: py });
      }

      const last = points[points.length - 1];
      const prev = points[Math.max(0, points.length - 4)];
      tipX = last.x;
      tipY = last.y;

      const dx = tipX - prev.x;
      const dy = tipY - prev.y;
      if (Math.hypot(dx, dy) > 0.5) {
        slopeAngle = (Math.atan2(dy, dx) * 180) / Math.PI;
      }

      const isCrashed = phase === 'CRASHED';

      const areaGrad = ctx.createLinearGradient(0, padTop, 0, originY);
      if (isCrashed) {
        areaGrad.addColorStop(0, 'rgba(225, 29, 72, 0.16)');
        areaGrad.addColorStop(1, 'rgba(225, 29, 72, 0.01)');
      } else {
        areaGrad.addColorStop(0, 'rgba(225, 29, 72, 0.42)');
        areaGrad.addColorStop(0.65, 'rgba(190, 18, 60, 0.14)');
        areaGrad.addColorStop(1, 'rgba(225, 29, 72, 0.01)');
      }

      ctx.beginPath();
      ctx.moveTo(originX, originY);
      for (const pt of points) {
        ctx.lineTo(pt.x, pt.y);
      }
      ctx.lineTo(tipX, originY);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        ctx.lineTo(points[i].x, points[i].y);
      }
      ctx.strokeStyle = isCrashed ? 'rgba(244, 63, 94, 0.55)' : '#E11D48';
      ctx.lineWidth = isCrashed ? 2.5 : 3.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (!isCrashed) {
        ctx.shadowColor = 'rgba(225, 29, 72, 0.85)';
        ctx.shadowBlur = 16;
      }
      ctx.stroke();
      ctx.restore();

      if (!isCrashed) {
        // Outer halo + crisp beacon dot under tail
        ctx.beginPath();
        ctx.arc(tipX, tipY, 9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(251, 113, 133, 0.28)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(tipX, tipY, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = '#FB7185';
        ctx.fill();
      }
    }

    // 5. Exhaust Trail Particles (when flying or just crashed)
    if (animationsEnabled) {
      if (phase === 'WAITING' && prevPhaseRef.current !== 'WAITING') {
        particlesRef.current = [];
      }
      if (phase === 'FLYING' && Math.random() < 0.72) {
        particlesRef.current.push({
          x: tipX - 10,
          y: tipY + 2,
          vx: -1.4 - Math.random() * 1.8,
          vy: 0.4 + Math.random() * 1.1,
          life: 1,
          maxLife: 18 + Math.random() * 14,
          size: 1.6 + Math.random() * 2.2,
          hue: Math.random() < 0.25 ? 'amber' : 'crimson',
        });
      }
      if (phase === 'CRASHED' && prevPhaseRef.current === 'FLYING') {
        for (let i = 0; i < 16; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 1 + Math.random() * 3.5;
          particlesRef.current.push({
            x: tipX,
            y: tipY,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 1,
            maxLife: 20 + Math.random() * 14,
            size: 2 + Math.random() * 2.5,
            hue: i % 3 === 0 ? 'amber' : 'crimson',
          });
        }
      }

      const nextParticles: Particle[] = [];
      for (const p of particlesRef.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.life += 1;
        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        if (alpha > 0.02) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
          ctx.fillStyle =
            p.hue === 'amber'
              ? `rgba(251, 191, 36, ${alpha * 0.75})`
              : `rgba(251, 113, 133, ${alpha * 0.8})`;
          ctx.fill();
          nextParticles.push(p);
        }
      }
      particlesRef.current = nextParticles.slice(-60);
    }
    prevPhaseRef.current = phase;

    ctx.restore();

    // 6. Sync Custom Aviator SVG Plane DOM Element
    const planeEl = planeRef.current;
    if (planeEl) {
      if (phase === 'WAITING') {
        const hoverBob = Math.sin(Date.now() * 0.005) * 2.5;
        planeEl.style.opacity = '1';
        planeEl.style.transform = `translate3d(${originX - 18}px, ${originY - 36 + hoverBob}px, 0) scale(0.92) rotate(-6deg)`;
      } else if (phase === 'FLYING') {
        const scaleFactor = Math.min(1.28, 0.94 + Math.log10(Math.max(1, rawMultiplier)) * 0.25);
        const bankJitter = Math.sin(elapsedSeconds * 9) * 1.4;
        // SVG plane naturally points horizontally right (0 deg); rotate slightly upward along slope
        const visualTilt = Math.max(-32, Math.min(-4, slopeAngle * 0.65 + bankJitter));
        planeEl.style.opacity = '1';
        planeEl.style.transform = `translate3d(${tipX - 38}px, ${tipY - 32}px, 0) scale(${scaleFactor.toFixed(3)}) rotate(${visualTilt.toFixed(1)}deg)`;
      } else {
        const scaleFactor = Math.min(1.28, 0.94 + Math.log10(Math.max(1, rawMultiplier)) * 0.25);
        const crashTilt = Math.max(-32, Math.min(-4, slopeAngle * 0.65));
        planeEl.style.opacity = '0.78';
        planeEl.style.transform = `translate3d(${tipX - 38}px, ${tipY - 32}px, 0) scale(${scaleFactor.toFixed(3)}) rotate(${crashTilt.toFixed(1)}deg)`;
      }
    }
  }, [phase, rawMultiplier, elapsedSeconds, countdownRemaining, autoCashOutGuide, animationsEnabled, resizeTick]);

  const tier = getMultiplierTier(multiplier);
  const multiplierColor =
    phase === 'CRASHED'
      ? 'text-rose-500'
      : totalCashedOutPayout > 0 && !hasUncashedBet
        ? 'text-emerald-400'
        : tier === 'high'
          ? 'text-amber-300'
          : tier === 'mid'
            ? 'text-rose-100'
            : 'text-white';

  const countdownRatio = Math.max(0, Math.min(100, (countdownRemaining / countdownTotal) * 100));

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-[270px] sm:h-[340px] lg:h-[395px] rounded-xl overflow-hidden border border-white/[0.08] bg-[#0E131D] select-none ${
        phase === 'CRASHED' ? 'animate-crash-shake' : ''
      }`}
    >
      {/* 1XBet-inspired Crimson Radial Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-300"
        style={{
          background:
            phase === 'CRASHED'
              ? 'radial-gradient(circle at 50% 45%, rgba(225, 29, 72, 0.26), rgba(14, 19, 29, 0.96) 72%)'
              : phase === 'FLYING'
                ? 'radial-gradient(circle at 65% 35%, rgba(190, 18, 60, 0.24), rgba(14, 19, 29, 0.96) 70%)'
                : 'radial-gradient(circle at 30% 75%, rgba(159, 18, 57, 0.16), rgba(14, 19, 29, 0.98) 72%)',
        }}
      />

      {/* Trajectory + Sunburst + Particle Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full block" />

      {/* Custom Aviator Crimson Propeller Plane */}
      <div
        ref={planeRef}
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 z-10 will-change-transform transition-[opacity] duration-300"
        style={{
          filter:
            phase === 'FLYING'
              ? 'drop-shadow(0 8px 18px rgba(225, 29, 72, 0.55))'
              : 'drop-shadow(0 4px 10px rgba(0, 0, 0, 0.6))',
        }}
      >
        <AviatorPlane spinningFast={phase === 'FLYING'} />
      </div>

      {/* Top Arena Metadata */}
      <div className="relative z-20 flex items-center justify-between px-4 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span>Round #{roundId}</span>
          {totalActiveBet > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-slate-200 font-semibold">
                Stake {formatDataMB(totalActiveBet)}
              </span>
            </>
          )}
        </div>
        {autoCashOutGuide !== null && (
          <div className="font-mono tabular-nums text-emerald-400 font-medium">
            Auto {autoCashOutGuide.toFixed(2)}x
          </div>
        )}
      </div>

      {/* Center Multiplier / Waiting Readout */}
      <div className="relative z-20 flex flex-col items-center justify-center h-[calc(100%-36px)] px-4 pointer-events-none text-center">
        {phase === 'WAITING' ? (
          <div className="w-full max-w-xs flex flex-col items-center">
            <span className="text-xs sm:text-sm font-medium tracking-wide text-rose-300/90 mb-1.5">
              Preparing next takeoff
            </span>
            <div className="font-display text-3xl sm:text-4xl font-bold tabular-nums text-white mb-3">
              {countdownRemaining.toFixed(1)}s
            </div>
            <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-rose-600 to-rose-400 transition-[width] duration-75 ease-linear"
                style={{ width: `${countdownRatio}%` }}
              />
            </div>
            {totalActiveBet > 0 && (
              <p className="mt-3 text-xs font-medium text-emerald-400">
                Total staked: {formatDataMB(totalActiveBet)}
              </p>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-center">
            {phase === 'CRASHED' && (
              <span className="text-sm sm:text-base font-bold tracking-wide text-rose-400 mb-1">
                FLEW AWAY!
              </span>
            )}
            <div
              className={`font-mono font-extrabold tabular-nums tracking-tight leading-none transition-colors duration-150 ${multiplierColor}`}
              style={{
                fontSize: 'clamp(2.85rem, 8vw, 5.25rem)',
                textShadow:
                  phase === 'CRASHED'
                    ? '0 4px 24px rgba(225, 29, 72, 0.4)'
                    : '0 4px 28px rgba(0, 0, 0, 0.65)',
              }}
            >
              {formatMultiplier(phase === 'CRASHED' && crashPoint !== null ? crashPoint : multiplier)}
            </div>

            {totalCashedOutPayout > 0 && highestCashOutMult !== null && (
              <div className="mt-3 px-3.5 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs sm:text-sm font-semibold tabular-nums">
                Cashed out @ {formatMultiplier(highestCashOutMult)} · +{formatDataMB(totalCashedOutPayout)}
              </div>
            )}

            {phase === 'CRASHED' && totalActiveBet > 0 && hasUncashedBet && (
              <div className="mt-3 px-3.5 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/35 text-rose-300 text-xs sm:text-sm font-semibold tabular-nums">
                Flew away before cash out
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

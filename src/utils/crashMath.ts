export type MultiplierTier = 'low' | 'mid' | 'high';

export interface CrashRoundRecord {
  id: number;
  crashPoint: number;
  timestamp: number;
}

export interface PlayerBetRecord {
  roundId: number;
  betAmount: number;
  cashOutMultiplier: number | null;
  crashPoint: number;
  payout: number;
  profit: number;
  status: 'won' | 'lost';
  timestamp: number;
}

export const HOUSE_EDGE = 0.03; // h in M = max(1.00, floor(100 * (1 - h) / (1 - U)) / 100)
export const GROWTH_RATE = 0.09; // k in C(t) = e^(kt)
export const HIGH_RISK_BALANCE_THRESHOLD_MB = 5000;

/**
 * Generates an independent cryptographically secure uniform random number U in (0, 1).
 */
export function secureRandomUnit(): number {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const buf = new Uint32Array(2);
    cryptoObj.getRandomValues(buf);
    // Full 53-bit uniform float strictly in (0, 1) so (1 - U) > 0
    const mantissa = (buf[0] >>> 5) * 0x4000000 + (buf[1] >>> 6);
    return (mantissa + 0.5) / 9007199254740992;
  }
  return Math.min(1 - 1e-12, Math.max(1e-12, Math.random()));
}

/**
 * Generates a fresh independent crash multiplier M per round:
 * - Below 5,000 MB: standard unpredictable 1XBet-style high-volatility CSPRNG curve
 *     U = SecureRandom(0, 1)
 *     M = max(1.00, floor(100 * (1 - h) / (1 - U)) / 100)
 * - 5,000+ MB: high-risk penalized mode where most rounds crash early (1.00x - 1.05x),
 *   with occasional ~2.5x rounds (2.15x - 2.79x) on a small fraction of flights
 */
export function generateCrashPoint(
  effectiveBalanceMB: number = 0,
  houseEdge: number = HOUSE_EDGE
): number {
  const u = secureRandomUnit();

  if (effectiveBalanceMB >= HIGH_RISK_BALANCE_THRESHOLD_MB) {
    if (u < 0.30) return 1.0;
    if (u < 0.85) {
      const ticks = Math.floor(secureRandomUnit() * 5) + 1; // 1..5 -> 1.01x..1.05x
      return Math.round((1 + ticks * 0.01) * 100) / 100;
    }
    if (u < 0.92) {
      const midTicks = Math.floor(secureRandomUnit() * 20) + 6; // 6..25 -> 1.06x..1.25x
      return Math.round((1 + midTicks * 0.01) * 100) / 100;
    }
    // ~8% of high-risk rounds climb around ~2.5x (2.15x - 2.79x)
    return Math.floor((2.15 + secureRandomUnit() * 0.65) * 100) / 100;
  }

  const denom = 1 - u;
  if (denom <= 0) return 1.0;
  const m = Math.floor((100 * (1 - houseEdge)) / denom) / 100;
  if (!Number.isFinite(m) || m < 1.0) return 1.0;
  return m;
}

/**
 * Display multiplier truncated to 2 decimals along C(t) = e^(kt), starting at 1.00x.
 */
export function multiplierAtElapsed(seconds: number): number {
  if (seconds <= 0) return 1.0;
  const val = Math.exp(GROWTH_RATE * seconds);
  return Math.floor(val * 100) / 100;
}

/**
 * Exact raw continuous multiplier (for smooth curve/plane interpolation).
 */
export function rawMultiplierAtElapsed(seconds: number): number {
  if (seconds <= 0) return 1.0;
  return Math.exp(GROWTH_RATE * seconds);
}

/**
 * Inverse function: elapsed seconds needed to reach a target multiplier.
 */
export function elapsedForMultiplier(multiplier: number): number {
  if (multiplier <= 1) return 0;
  return Math.log(multiplier) / GROWTH_RATE;
}

export function getMultiplierTier(multiplier: number): MultiplierTier {
  if (multiplier >= 10) return 'high';
  if (multiplier >= 2) return 'mid';
  return 'low';
}

export function formatMultiplier(multiplier: number): string {
  return `${multiplier.toFixed(2)}x`;
}

export function formatDataMB(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.005;
  const formatted = rounded.toLocaleString('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${formatted} MB`;
}

export const INITIAL_HISTORY: CrashRoundRecord[] = [
  { id: 101, crashPoint: 1.12, timestamp: Date.now() - 480000 },
  { id: 102, crashPoint: 1.05, timestamp: Date.now() - 420000 },
  { id: 103, crashPoint: 2.45, timestamp: Date.now() - 360000 },
  { id: 104, crashPoint: 1.28, timestamp: Date.now() - 300000 },
  { id: 105, crashPoint: 1.0, timestamp: Date.now() - 240000 },
  { id: 106, crashPoint: 1.19, timestamp: Date.now() - 180000 },
  { id: 107, crashPoint: 64.5, timestamp: Date.now() - 120000 },
  { id: 108, crashPoint: 1.08, timestamp: Date.now() - 90000 },
  { id: 109, crashPoint: 1.24, timestamp: Date.now() - 60000 },
  { id: 110, crashPoint: 1.14, timestamp: Date.now() - 30000 },
];

import { Minus, Plus } from 'lucide-react';
import { formatDataMB } from '../utils/crashMath';
import { RoundPhase } from './FlightCanvas';

export interface BetSlotState {
  id: 1 | 2;
  betInput: string;
  autoBetEnabled: boolean;
  autoCashOutEnabled: boolean;
  autoCashOutInput: string;
  activeBetAmount: number | null;
  queuedBetAmount: number | null;
  cashedOutAt: number | null;
  cashedOutPayout: number | null;
}

interface BetSlotCardProps {
  slot: BetSlotState;
  phase: RoundPhase;
  balance: number;
  currentMultiplier: number;
  onUpdateSlot: (patch: Partial<BetSlotState>) => void;
  onPlaceOrQueueBet: () => void;
  onCancelBet: () => void;
  onCashOut: () => void;
}

const QUICK_STAKES_MB = [10, 50, 100, 500];

function BetSlotCard({
  slot,
  phase,
  balance,
  currentMultiplier,
  onUpdateSlot,
  onPlaceOrQueueBet,
  onCancelBet,
  onCashOut,
}: BetSlotCardProps) {
  const parsedBet = Math.max(0, Number.parseFloat(slot.betInput) || 0);
  const parsedAuto = Number.parseFloat(slot.autoCashOutInput) || 2.0;

  const minStake = balance > 0 && balance < 1 ? balance : 1;

  const adjustBet = (delta: number) => {
    const maxCap = balance > 0 ? balance : 10000;
    const next = Math.max(minStake, Math.min(maxCap, Math.round((parsedBet + delta) * 100) / 100));
    onUpdateSlot({ betInput: next.toFixed(2).replace(/\.00$/, '') });
  };

  const scaleBet = (factor: number) => {
    const raw = factor === -1 ? balance : parsedBet * factor;
    const maxCap = balance > 0 ? balance : minStake;
    const clamped = Math.max(minStake, Math.min(maxCap, Math.floor(raw * 100) / 100));
    onUpdateSlot({ betInput: clamped.toFixed(2).replace(/\.00$/, '') });
  };

  const isInputLocked =
    (phase === 'WAITING' && slot.activeBetAmount !== null) ||
    (phase !== 'WAITING' && slot.queuedBetAmount !== null);

  let ctaLabel = `Place Bet ${formatDataMB(parsedBet)}`;
  let ctaSublabel = 'Locks in for upcoming takeoff';
  let ctaVariant: 'bet' | 'cashout' | 'cancel' | 'disabled' = 'bet';
  let ctaHandler = onPlaceOrQueueBet;
  let ctaDisabled = false;

  if (phase === 'FLYING' && slot.activeBetAmount !== null && slot.cashedOutAt === null) {
    const livePayout = Math.floor(slot.activeBetAmount * currentMultiplier * 100) / 100;
    ctaLabel = `Cash Out ${formatDataMB(livePayout)}`;
    ctaSublabel = `${currentMultiplier.toFixed(2)}x live data payout`;
    ctaVariant = 'cashout';
    ctaHandler = onCashOut;
  } else if (phase === 'WAITING' && slot.activeBetAmount !== null) {
    ctaLabel = `Cancel Bet (${formatDataMB(slot.activeBetAmount)})`;
    ctaSublabel = 'Tap to refund MB before takeoff';
    ctaVariant = 'cancel';
    ctaHandler = onCancelBet;
  } else if (phase !== 'WAITING' && slot.queuedBetAmount !== null) {
    ctaLabel = `Cancel Next (${formatDataMB(slot.queuedBetAmount)})`;
    ctaSublabel = 'Queued for next round';
    ctaVariant = 'cancel';
    ctaHandler = onCancelBet;
  } else if (phase !== 'WAITING') {
    ctaLabel = `Bet Next Round ${formatDataMB(parsedBet)}`;
    ctaSublabel =
      slot.cashedOutAt !== null && slot.cashedOutPayout !== null
        ? `Won +${formatDataMB(slot.cashedOutPayout)} @ ${slot.cashedOutAt.toFixed(2)}x · Queue next`
        : 'Queues automatically for next takeoff';
    ctaVariant = 'bet';
    ctaHandler = onPlaceOrQueueBet;
    if (parsedBet <= 0 || parsedBet > balance) {
      ctaDisabled = true;
      ctaVariant = 'disabled';
      ctaSublabel = parsedBet > balance ? 'Insufficient MB balance' : 'Enter a valid MB stake';
    }
  } else {
    if (parsedBet <= 0 || parsedBet > balance) {
      ctaDisabled = true;
      ctaVariant = 'disabled';
      ctaSublabel = parsedBet > balance ? 'Insufficient MB balance' : 'Enter a valid MB stake';
    }
  }

  const ctaClasses = {
    bet: 'bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white shadow-lg shadow-rose-950/50 border border-rose-400/30 active:scale-[0.99]',
    cashout:
      'bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 shadow-lg shadow-emerald-950/60 border border-emerald-300/40 active:scale-[0.99]',
    cancel:
      'bg-[#1D2432] hover:bg-[#252E3F] text-rose-300 border border-rose-500/40 active:scale-[0.99]',
    disabled: 'bg-slate-800/80 text-slate-500 border border-white/[0.06] cursor-not-allowed',
  }[ctaVariant];

  return (
    <div className="bg-[#121722] border border-white/[0.08] rounded-xl p-3.5 sm:p-4 flex flex-col gap-3">
      {/* Slot Header + Auto Bet Toggle */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/[0.06]">
        <span className="font-display text-xs font-bold uppercase tracking-wider text-slate-300">
          Bet Panel {slot.id}
        </span>

        <button
          type="button"
          role="switch"
          aria-checked={slot.autoBetEnabled}
          onClick={() => onUpdateSlot({ autoBetEnabled: !slot.autoBetEnabled })}
          className={`min-h-[26px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
            slot.autoBetEnabled
              ? 'bg-rose-500/20 text-rose-200 border-rose-500/45'
              : 'bg-white/[0.04] text-slate-400 border-white/[0.08] hover:text-slate-200'
          }`}
        >
          {slot.autoBetEnabled ? 'Auto Bet: On' : 'Auto Bet: Off'}
        </button>
      </div>

      {/* Stake Input (MB) */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 bg-[#0A0E16] border border-white/[0.1] rounded-lg p-1 focus-within:border-rose-500/60 transition-colors">
          <button
            type="button"
            disabled={isInputLocked}
            onClick={() => adjustBet(-10)}
            aria-label={`Decrease bet ${slot.id} by 10 MB`}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-40 text-slate-200 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <div className="relative flex-1 flex items-center">
            <input
              id={`bet-amount-input-${slot.id}`}
              type="number"
              inputMode="decimal"
              min="1"
              step="10"
              disabled={isInputLocked}
              value={slot.betInput}
              onChange={(e) => onUpdateSlot({ betInput: e.target.value })}
              className="w-full bg-transparent px-2.5 py-1.5 text-sm sm:text-base font-mono font-bold tabular-nums text-white focus:outline-none disabled:opacity-50"
            />
            <span className="pr-2 text-xs font-mono font-bold text-slate-400 select-none">MB</span>
          </div>

          <button
            type="button"
            disabled={isInputLocked}
            onClick={() => adjustBet(10)}
            aria-label={`Increase bet ${slot.id} by 10 MB`}
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-md bg-white/[0.04] hover:bg-white/[0.09] disabled:opacity-40 text-slate-200 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {QUICK_STAKES_MB.map((amt) => (
            <button
              key={amt}
              type="button"
              disabled={isInputLocked}
              onClick={() => onUpdateSlot({ betInput: String(amt) })}
              className="min-h-[32px] rounded-md bg-[#19202E] hover:bg-[#222B3D] disabled:opacity-40 border border-white/[0.06] text-[10px] sm:text-[11px] font-mono font-semibold tabular-nums text-slate-200 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
            >
              {amt}
            </button>
          ))}
          <button
            type="button"
            disabled={isInputLocked}
            onClick={() => scaleBet(0.5)}
            className="min-h-[32px] rounded-md bg-[#19202E] hover:bg-[#222B3D] disabled:opacity-40 border border-white/[0.06] text-[11px] font-mono font-semibold text-slate-300 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
          >
            ½
          </button>
          <button
            type="button"
            disabled={isInputLocked}
            onClick={() => scaleBet(2)}
            className="min-h-[32px] rounded-md bg-[#19202E] hover:bg-[#222B3D] disabled:opacity-40 border border-white/[0.06] text-[11px] font-mono font-semibold text-slate-300 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
          >
            2×
          </button>
          <button
            type="button"
            disabled={isInputLocked}
            onClick={() => scaleBet(-1)}
            className="min-h-[32px] rounded-md bg-[#19202E] hover:bg-[#222B3D] disabled:opacity-40 border border-white/[0.06] text-[11px] font-semibold text-rose-300 transition-colors cursor-pointer disabled:cursor-not-allowed touch-manipulation"
          >
            Max
          </button>
        </div>
      </div>

      {/* Auto Cash-Out Controls */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={slot.autoCashOutEnabled}
            onClick={() => onUpdateSlot({ autoCashOutEnabled: !slot.autoCashOutEnabled })}
            className={`min-h-[26px] px-2.5 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap touch-manipulation ${
              slot.autoCashOutEnabled
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                : 'bg-white/[0.05] text-slate-400 border-white/[0.08] hover:text-slate-200'
            }`}
          >
            {slot.autoCashOutEnabled ? 'Auto Cash-Out: On' : 'Auto Cash-Out: Off'}
          </button>

          <div
            className={`w-24 flex items-center bg-[#0A0E16] border rounded-md px-2 transition-colors ${
              slot.autoCashOutEnabled
                ? 'border-emerald-500/45 focus-within:border-emerald-400'
                : 'border-white/[0.1] opacity-75'
            }`}
          >
            <input
              id={`auto-cashout-input-${slot.id}`}
              type="number"
              inputMode="decimal"
              min="1.05"
              step="0.1"
              value={slot.autoCashOutInput}
              onChange={(e) => onUpdateSlot({ autoCashOutInput: e.target.value })}
              onBlur={() => {
                const raw = Number.parseFloat(slot.autoCashOutInput);
                const normalized = Number.isFinite(raw) ? Math.max(1.05, Math.floor(raw * 100) / 100) : 2.0;
                onUpdateSlot({ autoCashOutInput: normalized.toFixed(2) });
              }}
              aria-label={`Auto cash-out target for bet ${slot.id}`}
              className="w-full bg-transparent py-1 text-xs font-mono font-bold tabular-nums text-white focus:outline-none"
            />
            <span className="text-xs font-mono font-bold text-slate-400 select-none">x</span>
          </div>
        </div>

        <div className="grid grid-cols-4 gap-1">
          {[1.5, 2.0, 3.0, 5.0].map((target) => (
            <button
              key={target}
              type="button"
              onClick={() =>
                onUpdateSlot({
                  autoCashOutInput: target.toFixed(2),
                  autoCashOutEnabled: true,
                })
              }
              className={`min-h-[30px] rounded-md border text-[11px] font-mono font-semibold tabular-nums transition-colors cursor-pointer touch-manipulation ${
                slot.autoCashOutEnabled && Math.abs(parsedAuto - target) < 0.01
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#19202E] hover:bg-[#222B3D] border-white/[0.06] text-slate-300'
              }`}
            >
              {target.toFixed(1)}x
            </button>
          ))}
        </div>
      </div>

      {/* Primary Action CTA */}
      <button
        type="button"
        disabled={ctaDisabled}
        onClick={ctaHandler}
        className={`w-full min-h-[54px] rounded-xl px-4 py-2.5 flex flex-col items-center justify-center transition-all duration-150 cursor-pointer touch-manipulation select-none ${ctaClasses}`}
      >
        <span className="font-display text-base sm:text-lg font-bold tracking-tight tabular-nums whitespace-nowrap">
          {ctaLabel}
        </span>
        <span className="text-[11px] opacity-85 font-medium whitespace-nowrap">{ctaSublabel}</span>
      </button>
    </div>
  );
}

interface BettingPanelProps {
  slots: [BetSlotState, BetSlotState];
  phase: RoundPhase;
  balance: number;
  currentMultiplier: number;
  statusMessage: string | null;
  onUpdateSlot: (slotId: 1 | 2, patch: Partial<BetSlotState>) => void;
  onPlaceOrQueueBet: (slotId: 1 | 2) => void;
  onCancelBet: (slotId: 1 | 2) => void;
  onCashOut: (slotId: 1 | 2) => void;
}

export function BettingPanel({
  slots,
  phase,
  balance,
  currentMultiplier,
  statusMessage,
  onUpdateSlot,
  onPlaceOrQueueBet,
  onCancelBet,
  onCashOut,
}: BettingPanelProps) {
  return (
    <section aria-label="Dual betting controls" className="flex flex-col gap-3">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {slots.map((slot) => (
          <BetSlotCard
            key={slot.id}
            slot={slot}
            phase={phase}
            balance={balance}
            currentMultiplier={currentMultiplier}
            onUpdateSlot={(patch) => onUpdateSlot(slot.id, patch)}
            onPlaceOrQueueBet={() => onPlaceOrQueueBet(slot.id)}
            onCancelBet={() => onCancelBet(slot.id)}
            onCashOut={() => onCashOut(slot.id)}
          />
        ))}
      </div>

      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="text-xs text-center font-medium text-slate-300 bg-[#121722] border border-white/[0.08] rounded-lg px-3 py-2"
        >
          {statusMessage}
        </div>
      )}
    </section>
  );
}

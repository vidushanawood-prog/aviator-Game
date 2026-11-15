import { formatDataMB, formatMultiplier } from '../utils/crashMath';

export type LivePlayerStatus = 'betting' | 'won' | 'lost';

export interface LiveActivityEntry {
  id: string;
  username: string;
  stakeMB: number;
  targetMult: number;
  cashOutMult: number | null;
  payoutMB: number;
  status: LivePlayerStatus;
  joinDelayMs: number;
  roundId: number;
}

interface LiveActivityTickerProps {
  entries: LiveActivityEntry[];
  activePlayersCount: number;
}

export function LiveActivityTicker({ entries, activePlayersCount }: LiveActivityTickerProps) {
  return (
    <section
      aria-label="Live players activity"
      className="bg-[#121722] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/40 text-[10px] font-bold tracking-wider uppercase text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.28)]">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
            LIVE
          </span>
          <h2 className="font-display text-sm sm:text-base font-semibold text-white">
            Players Activity
          </h2>
        </div>

        <span className="text-[11px] font-mono tabular-nums text-slate-400">
          {activePlayersCount} in flight
        </span>
      </div>

      {entries.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          Waiting for players to enter the next flight...
        </div>
      ) : (
        <div className="flex flex-col gap-1.5 max-h-[250px] overflow-y-auto pr-0.5">
          {entries.map((item) => {
            const isWon = item.status === 'won';
            const isLost = item.status === 'lost';
            return (
              <div
                key={item.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border text-xs transition-colors ${
                  isWon
                    ? 'bg-emerald-500/[0.08] border-emerald-500/25'
                    : isLost
                    ? 'bg-rose-500/[0.06] border-rose-500/20'
                    : 'bg-[#0C1018] border-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                      isWon ? 'bg-emerald-400' : isLost ? 'bg-rose-400' : 'bg-amber-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-medium text-slate-200 truncate">{item.username}</div>
                    <div className="text-[11px] font-mono tabular-nums text-slate-400">
                      Bet {formatDataMB(item.stakeMB)}
                    </div>
                  </div>
                </div>

                <div className="text-right font-mono tabular-nums shrink-0">
                  {isWon && item.cashOutMult !== null ? (
                    <>
                      <div className="text-emerald-400 font-bold">
                        +{formatDataMB(item.payoutMB)}
                      </div>
                      <div className="text-[10px] text-emerald-300/80">
                        @ {formatMultiplier(item.cashOutMult)}
                      </div>
                    </>
                  ) : isLost ? (
                    <>
                      <div className="text-rose-400 font-semibold">
                        -{formatDataMB(item.stakeMB)}
                      </div>
                      <div className="text-[10px] text-rose-300/75">Flew away</div>
                    </>
                  ) : (
                    <>
                      <div className="text-amber-300 font-semibold">In Flight</div>
                      <div className="text-[10px] text-slate-500">Active bet</div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

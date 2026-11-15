import { PlayerBetRecord, formatDataMB, formatMultiplier } from '../utils/crashMath';

interface RoundLedgerProps {
  records: PlayerBetRecord[];
}

export function RoundLedger({ records }: RoundLedgerProps) {
  const totalBets = records.length;
  const wins = records.filter((r) => r.status === 'won').length;
  const netProfit = records.reduce((sum, r) => sum + r.profit, 0);
  const bestCashOut = records.reduce(
    (max, r) => (r.cashOutMultiplier && r.cashOutMultiplier > max ? r.cashOutMultiplier : max),
    0
  );

  return (
    <section
      aria-label="Your session bets"
      className="bg-[#121722] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-white">Your Bet History</h2>
        <div className="flex items-center gap-3 text-xs text-slate-400 font-mono tabular-nums">
          <span>
            {wins}/{totalBets} wins
          </span>
          <span aria-hidden="true">·</span>
          <span>Best {bestCashOut > 0 ? formatMultiplier(bestCashOut) : '—'}</span>
          <span aria-hidden="true">·</span>
          <span className={netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
            Net {netProfit >= 0 ? '+' : ''}
            {formatDataMB(netProfit)}
          </span>
        </div>
      </div>

      {records.length === 0 ? (
        <div className="py-8 text-center text-sm text-slate-400">
          Place an MB bet to track your round payouts and multipliers here.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs font-medium text-slate-400 border-b border-white/[0.06]">
                <th className="py-2 pr-3 font-medium">Round</th>
                <th className="py-2 px-3 font-medium">Stake</th>
                <th className="py-2 px-3 font-medium">Cash Out</th>
                <th className="py-2 px-3 font-medium">Crash</th>
                <th className="py-2 pl-3 font-medium text-right">Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs sm:text-sm font-mono tabular-nums">
              {records.map((rec, idx) => (
                <tr key={`${rec.roundId}-${rec.timestamp}-${idx}`} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3 text-slate-400">#{rec.roundId}</td>
                  <td className="py-2.5 px-3 text-slate-200">{formatDataMB(rec.betAmount)}</td>
                  <td className="py-2.5 px-3">
                    {rec.cashOutMultiplier !== null ? (
                      <span className="text-emerald-400 font-semibold">
                        {formatMultiplier(rec.cashOutMultiplier)}
                      </span>
                    ) : (
                      <span className="text-slate-500">Missed</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-slate-300">{formatMultiplier(rec.crashPoint)}</td>
                  <td
                    className={`py-2.5 pl-3 text-right font-semibold ${
                      rec.status === 'won' ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {rec.profit >= 0 ? '+' : ''}
                    {formatDataMB(rec.profit)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

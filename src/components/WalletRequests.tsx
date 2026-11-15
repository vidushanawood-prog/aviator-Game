import { DepositSubmission } from './DepositModal';
import { WithdrawalSubmission } from './WithdrawModal';
import { formatDataMB } from '../utils/crashMath';

interface WalletRequestsProps {
  deposits: DepositSubmission[];
  withdrawals: WithdrawalSubmission[];
  onOpenDeposit: () => void;
  onOpenWithdraw: () => void;
}

export function WalletRequests({
  deposits,
  withdrawals,
  onOpenDeposit,
  onOpenWithdraw,
}: WalletRequestsProps) {
  const combined = [
    ...deposits.map((d) => ({
      id: d.id,
      type: 'Deposit' as const,
      phoneNumber: d.phoneNumber,
      amountMB: d.amountMB,
      detail: `${d.uniqueId} · ${d.email}`,
      status: d.status,
      timestamp: d.timestamp,
    })),
    ...withdrawals.map((w) => ({
      id: w.id,
      type: 'Withdraw' as const,
      phoneNumber: w.phoneNumber,
      amountMB: w.amountMB,
      detail: w.id,
      status: w.status,
      timestamp: w.timestamp,
    })),
  ]
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 20);

  return (
    <section
      aria-label="Deposit and withdrawal requests"
      className="bg-[#121722] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col gap-3.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
        <h2 className="font-display text-base font-semibold text-white">Wallet Requests</h2>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onOpenDeposit}
            className="min-h-[30px] px-2.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-semibold cursor-pointer"
          >
            + Deposit
          </button>
          <button
            type="button"
            onClick={onOpenWithdraw}
            className="min-h-[30px] px-2.5 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 text-xs font-semibold cursor-pointer"
          >
            Withdraw
          </button>
        </div>
      </div>

      {combined.length === 0 ? (
        <div className="py-6 text-center text-xs text-slate-400">
          No deposit or withdrawal requests yet. Tap Deposit or Withdraw above for WhatsApp verification details.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs font-medium text-slate-400 border-b border-white/[0.06]">
                <th className="py-2 pr-2 font-medium">Type</th>
                <th className="py-2 px-2 font-medium">Phone / Detail</th>
                <th className="py-2 px-2 font-medium">Data</th>
                <th className="py-2 pl-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05] text-xs font-mono tabular-nums">
              {combined.map((item) => (
                <tr key={item.id} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-2">
                    <span
                      className={`font-sans font-bold ${
                        item.type === 'Deposit' ? 'text-rose-300' : 'text-emerald-300'
                      }`}
                    >
                      {item.type}
                    </span>
                  </td>
                  <td className="py-2.5 px-2">
                    <div className="text-slate-200">{item.phoneNumber}</div>
                    <div className="text-[11px] text-slate-500 truncate max-w-[140px]">{item.detail}</div>
                  </td>
                  <td className="py-2.5 px-2 text-white font-semibold">
                    {item.type === 'Deposit' ? '+' : '-'}
                    {formatDataMB(item.amountMB)}
                  </td>
                  <td className="py-2.5 pl-2 text-right font-sans text-amber-300 font-semibold whitespace-nowrap">
                    {item.status}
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

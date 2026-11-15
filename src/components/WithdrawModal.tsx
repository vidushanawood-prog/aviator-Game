import { useEffect, useRef } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import { formatDataMB } from '../utils/crashMath';

export interface WithdrawalSubmission {
  id: string;
  phoneNumber: string;
  amountMB: number;
  status: 'Pending Admin Processing';
  timestamp: number;
}

interface WithdrawModalProps {
  isOpen: boolean;
  balanceMB: number;
  onClose: () => void;
}

const WHATSAPP_NUMBER = '+94 78 437 4948';
const WHATSAPP_URL = 'https://wa.me/94784374948';

export function WithdrawModal({
  isOpen,
  balanceMB,
  onClose,
}: WithdrawModalProps) {
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="withdraw-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md max-h-[90vh] overflow-y-auto bg-[#121722] border border-white/[0.12] rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 id="withdraw-modal-title" className="font-display text-lg font-bold text-white">
              Withdraw Data (MB)
            </h2>
            <p className="text-xs text-slate-400">
              Send your withdrawal details to the agent&apos;s WhatsApp number
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close withdraw modal"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between bg-[#0B0F17] border border-white/[0.08] rounded-xl px-3.5 py-2.5 text-xs">
          <span className="text-slate-400">Available Data Balance</span>
          <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
            {formatDataMB(balanceMB)}
          </span>
        </div>

        <div className="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 rounded-xl px-3.5 py-2 text-xs">
          <span className="text-emerald-200 font-semibold">Withdrawal Limits</span>
          <span className="font-mono font-bold text-white tabular-nums">
            Min 8,000 MB · Max 10,000 MB
          </span>
        </div>

        <div className="rounded-xl px-3.5 py-2.5 bg-amber-500/10 border border-amber-500/35 text-xs flex flex-col gap-0.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-amber-300">Withdrawal Commission Fee</span>
            <span className="font-mono font-extrabold text-white">Rs. 300</span>
          </div>
          <p className="text-[11px] text-amber-100/85 leading-relaxed">
            A <strong className="text-white">Rs. 300 commission fee</strong> will be deducted from your payout when withdrawing data.
          </p>
        </div>

        {/* Direct WhatsApp Withdrawal Action (No In-App Submit Option) */}
        <div className="pt-1 border-t border-white/[0.08] flex flex-col gap-2.5">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[56px] px-4 py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg shadow-emerald-950/50 border border-emerald-300/40 flex items-center justify-center gap-2 text-center leading-snug transition-all"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Your Withdrawal amount and send it agents whatsapp number with your profile screenshot</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
          <p className="text-[11px] text-center font-mono text-emerald-300/90">
            Agent WhatsApp: {WHATSAPP_NUMBER}
          </p>
        </div>
      </div>
    </div>
  );
}

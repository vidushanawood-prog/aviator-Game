import { useEffect, useRef, useState } from 'react';
import { Check, Copy, ExternalLink, MessageCircle, PhoneCall, X } from 'lucide-react';
import { copyTextSafe } from '../utils/persistentVault';

export interface DepositSubmission {
  id: string;
  referenceNumber: string;
  uniqueId: string;
  email: string;
  phoneNumber: string;
  amountMB: number;
  status: 'Pending Approval';
  timestamp: number;
}

interface DepositModalProps {
  isOpen: boolean;
  fixedReference: string;
  defaultUniqueId: string;
  onClose: () => void;
}

const AGENT_NUMBER = '+94 76 051 2972';
const WHATSAPP_NUMBER = '+94 78 437 4948';
const WHATSAPP_URL = 'https://wa.me/94784374948';
const MIN_DEPOSIT_MB = 500;
const MAX_DEPOSIT_MB = 5000;

export function DepositModal({
  isOpen,
  fixedReference,
  defaultUniqueId,
  onClose,
}: DepositModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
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

  const handleCopy = async (key: string, text: string) => {
    const ok = await copyTextSafe(text);
    if (ok) {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="deposit-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto bg-[#121722] border border-white/[0.12] rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 id="deposit-modal-title" className="font-display text-lg font-bold text-white">
              Manual Data Deposit (MB)
            </h2>
            <p className="text-xs text-slate-400">
              Min {MIN_DEPOSIT_MB} MB · Max {MAX_DEPOSIT_MB.toLocaleString('en-US')} MB · Admin Verified Only
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close deposit modal"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Fixed Transaction Reference */}
        <div className="flex items-center justify-between gap-3 bg-[#0B0F17] border border-amber-500/35 rounded-xl px-3.5 py-2.5">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              Transaction Reference · ID {defaultUniqueId}
            </div>
            <div className="font-mono text-base font-extrabold text-white tracking-wider mt-0.5">
              {fixedReference}
            </div>
          </div>
          <button
            type="button"
            onClick={() => handleCopy('ref', fixedReference)}
            className="min-h-[34px] px-2.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-xs font-semibold text-slate-100 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            {copiedKey === 'ref' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedKey === 'ref' ? 'Copied' : 'Copy'}</span>
          </button>
        </div>

        {/* Deposit Instructions */}
        <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-3 text-xs text-slate-300 leading-relaxed">
          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-2.5">
              <span className="font-mono font-bold text-rose-400 shrink-0">Step 1:</span>
              <p>
                Send Data or Reload (<strong className="text-white">Min 500 MB – Max 5,000 MB</strong>) to the agent number:{' '}
                <strong className="font-mono text-white">{AGENT_NUMBER}</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('agent', AGENT_NUMBER)}
              className="min-h-[30px] px-2 rounded-md bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-[11px] font-semibold text-slate-100 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <PhoneCall className="w-3 h-3 text-rose-400" />
              <span>{copiedKey === 'agent' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex gap-2.5">
            <span className="font-mono font-bold text-rose-400 shrink-0">Step 2:</span>
            <p>
              Open <strong className="text-white">Menu → Profile</strong> and take a clear screenshot of your{' '}
              <strong className="text-white">Profile page</strong> showing your Email, Phone Number, Unique ID, and MB Balance.
            </p>
          </div>

          <div className="flex items-start justify-between gap-2">
            <div className="flex gap-2.5">
              <span className="font-mono font-bold text-emerald-400 shrink-0">Step 3:</span>
              <p>
                WhatsApp your <strong className="text-white">transfer receipt</strong> along with a{' '}
                <strong className="text-white">screenshot of your Profile page</strong> to:{' '}
                <strong className="font-mono text-emerald-300">{WHATSAPP_NUMBER}</strong>. Balance is added manually by admin after verification.
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('wa', WHATSAPP_NUMBER)}
              className="min-h-[30px] px-2 rounded-md bg-white/[0.07] hover:bg-white/[0.13] border border-white/[0.1] text-[11px] font-semibold text-slate-100 flex items-center gap-1 cursor-pointer shrink-0"
            >
              <MessageCircle className="w-3 h-3 text-emerald-400" />
              <span>{copiedKey === 'wa' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>

        {/* Direct WhatsApp Verification Action (No In-App Submit Option) */}
        <div className="pt-1 border-t border-white/[0.08] flex flex-col gap-2.5">
          <a
            href={WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[54px] px-4 py-3 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold shadow-lg shadow-emerald-950/50 border border-emerald-300/40 flex items-center justify-center gap-2 text-center leading-snug transition-all"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>Get screenshot of profile and your receipt, send it to WhatsApp number</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
          <p className="text-[11px] text-center font-mono text-emerald-300/90">
            WhatsApp: {WHATSAPP_NUMBER}
          </p>
        </div>
      </div>
    </div>
  );
}

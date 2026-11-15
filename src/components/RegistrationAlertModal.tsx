import { useState } from 'react';
import { Camera, Check, Copy, KeyRound, ShieldCheck } from 'lucide-react';
import { copyTextSafe } from '../utils/persistentVault';

export interface RegisteredCredentials {
  uniqueId: string;
  password: string;
  email: string;
  phoneNumber: string;
  maintenanceActive: boolean;
}

interface RegistrationAlertModalProps {
  credentials: RegisteredCredentials | null;
  onDismiss: () => void;
}

export function RegistrationAlertModal({ credentials, onDismiss }: RegistrationAlertModalProps) {
  const [copied, setCopied] = useState(false);

  if (!credentials) return null;

  const handleCopyCredentials = async () => {
    const ok = await copyTextSafe(
      `Aviator Login Credentials\nUnique ID: ${credentials.uniqueId}\nPassword: ${credentials.password}\nEmail: ${credentials.email}\nPhone: ${credentials.phoneNumber}`
    );
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/85 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reg-alert-title"
    >
      <div className="w-full max-w-md bg-gradient-to-b from-[#171E2E] to-[#0E131D] border-2 border-amber-400/70 rounded-2xl p-5 sm:p-6 flex flex-col gap-4 shadow-2xl shadow-amber-950/40">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/20 border border-amber-400/50 flex items-center justify-center text-amber-300 shrink-0">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              Registration Successful
            </div>
            <h2 id="reg-alert-title" className="font-display text-lg font-extrabold text-white leading-tight">
              Save Your Login Credentials
            </h2>
          </div>
        </div>

        <div
          role="alert"
          className="rounded-xl bg-amber-500/15 border border-amber-400/55 px-3.5 py-3 text-xs sm:text-sm font-extrabold text-amber-100 leading-snug"
        >
          Take a screenshot and save it! You will need this ID and password to log in.
        </div>

        <div className="bg-[#090D15] border border-white/[0.1] rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Unique ID</span>
            </div>
            <span className="font-mono text-lg font-extrabold tracking-wider text-rose-300 select-all">
              {credentials.uniqueId}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <KeyRound className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Password</span>
            </div>
            <span className="font-mono text-base font-extrabold text-emerald-300 select-all break-all">
              {credentials.password}
            </span>
          </div>

          <div className="flex flex-col gap-1 text-[11px] text-slate-400">
            <div className="flex justify-between gap-2">
              <span>Email:</span>
              <span className="font-mono text-slate-200 truncate">{credentials.email}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Phone:</span>
              <span className="font-mono text-slate-200">{credentials.phoneNumber}</span>
            </div>
          </div>
        </div>

        {credentials.maintenanceActive && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-200 leading-snug">
            Game access is currently closed for maintenance. Keep your saved screenshot ready to log in once the game reopens.
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopyCredentials}
            className="min-h-[44px] sm:px-4 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/[0.12] text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-300" />
                <span>Copy Details</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="flex-1 min-h-[44px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold cursor-pointer"
          >
            I Saved a Screenshot — Continue
          </button>
        </div>
      </div>
    </div>
  );
}

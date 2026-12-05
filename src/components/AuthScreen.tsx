import { FormEvent, useState } from 'react';
import { AlertTriangle, ExternalLink, Lock, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { validateRegistrationFields } from '../utils/validation';
import { PWAInstallButton } from './PWAInstallButton';

export interface AviatorUser {
  uniqueId: string;
  email: string;
  phoneNumber: string;
  password: string;
  balanceMB: number;
  createdAt: number;
}

interface AuthScreenProps {
  gameEnabled: boolean;
  onRegister: (
    email: string,
    password: string,
    phoneNumber: string
  ) => { ok: boolean; error?: string; info?: string };
  onLogin: (identifier: string, password: string) => { ok: boolean; error?: string };
  onLogoTap: () => void;
}

export function AuthScreen({ gameEnabled, onRegister, onLogin, onLogoTap }: AuthScreenProps) {
  const [mode, setMode] = useState<'register' | 'login'>('register');
  const [email, setEmail] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const liveValidation = validateRegistrationFields(email, phoneNumber);
  const showEmailError = mode === 'register' && emailTouched && !liveValidation.emailValid;
  const showPhoneError = mode === 'register' && phoneTouched && !liveValidation.phoneValid;
  const realtimeBannerError =
    mode === 'register' && (showEmailError || showPhoneError)
      ? 'Please enter a valid email and phone number'
      : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (mode === 'register') {
      setEmailTouched(true);
      setPhoneTouched(true);
      if (!liveValidation.emailValid || !liveValidation.phoneValid) {
        setError('Please enter a valid email and phone number');
        return;
      }

      const result = onRegister(email, password, phoneNumber);
      if (!result.ok) {
        setError(result.error || 'Unable to complete registration.');
      } else {
        setEmail('');
        setPhoneNumber('');
        setPassword('');
        setEmailTouched(false);
        setPhoneTouched(false);
        if (result.info) {
          setInfo(result.info);
        }
      }
    } else {
      const result = onLogin(loginIdentifier, password);
      if (!result.ok) {
        setError(result.error || 'Invalid credentials.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#090C12] text-slate-100 flex flex-col">
      <header className="h-14 bg-[#0D1119]/95 border-b border-white/[0.08] px-4 flex items-center justify-between">
        <button
          type="button"
          onClick={onLogoTap}
          className="font-display text-xl font-extrabold tracking-tight text-white whitespace-nowrap select-none cursor-pointer touch-manipulation bg-transparent border-0 p-0"
        >
          AVIA<span className="text-rose-500">-TOR</span>
        </button>
        <div className="flex items-center gap-2.5">
          <PWAInstallButton compact={true} />
          <span className="text-xs font-mono text-slate-400 hidden sm:inline">MB Data Flight Edition</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center p-4 gap-4">
        {!gameEnabled && (
          <div
            role="alert"
            className="w-full max-w-md rounded-2xl bg-gradient-to-br from-rose-950/90 via-[#1b1018] to-[#121722] border-2 border-rose-500/70 p-5 shadow-2xl shadow-rose-950/50 text-center flex flex-col items-center gap-2.5"
          >
            <div className="w-12 h-12 rounded-full bg-rose-500/20 border border-rose-400/50 flex items-center justify-center text-rose-400">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="font-display text-lg sm:text-xl font-extrabold text-white leading-snug">
              Under Maintenance - The game is temporarily closed. Please check back later.
            </h2>
            <p className="text-xs text-rose-200/85 leading-relaxed">
              Game access is currently paused by the administrator. New pilots may still register an account below while the cockpit is closed.
            </p>
          </div>
        )}

        <div className="w-full max-w-md bg-[#121722] border border-white/[0.1] rounded-2xl p-6 flex flex-col gap-5 shadow-2xl">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-2xl font-extrabold text-white tracking-tight">
              {mode === 'register' ? 'Create Aviator Account' : 'Sign In to Aviator'}
            </h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              {mode === 'register'
                ? 'Register with your Email, Password, and Phone Number to receive your unique AV-XXXX ID.'
                : gameEnabled
                  ? 'Sign in using your Email, Phone Number, or Unique ID (AV-XXXX).'
                  : 'Login is temporarily disabled while the game is under maintenance.'}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0E16] border border-white/[0.07]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'register'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Register
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setInfo(null);
              }}
              className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              Login
            </button>
          </div>

          <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
            {mode === 'register' ? (
              <>
                <div className="flex flex-col gap-1">
                  <label htmlFor="auth-email" className="text-xs font-medium text-slate-400">
                    Email Address
                  </label>
                  <div
                    className={`flex items-center gap-2 bg-[#0A0E16] border rounded-lg px-3 transition-colors ${
                      showEmailError
                        ? 'border-rose-500/80'
                        : emailTouched && liveValidation.emailValid
                          ? 'border-emerald-500/60'
                          : 'border-white/[0.1] focus-within:border-rose-500/65'
                    }`}
                  >
                    <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (!emailTouched && e.target.value.length > 0) setEmailTouched(true);
                        if (error) setError(null);
                      }}
                      onBlur={() => {
                        if (email.length > 0) setEmailTouched(true);
                      }}
                      placeholder="you@example.com"
                      className="w-full min-h-[42px] bg-transparent text-sm text-white outline-none"
                    />
                  </div>
                  {showEmailError && (
                    <span className="text-[11px] font-medium text-rose-400">
                      {liveValidation.emailError || 'Please enter a valid email address.'}
                    </span>
                  )}
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="auth-phone" className="text-xs font-medium text-slate-400">
                    Phone Number
                  </label>
                  <div
                    className={`flex items-center gap-2 bg-[#0A0E16] border rounded-lg px-3 transition-colors ${
                      showPhoneError
                        ? 'border-rose-500/80'
                        : phoneTouched && liveValidation.phoneValid
                          ? 'border-emerald-500/60'
                          : 'border-white/[0.1] focus-within:border-rose-500/65'
                    }`}
                  >
                    <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                    <input
                      id="auth-phone"
                      type="tel"
                      required
                      value={phoneNumber}
                      onChange={(e) => {
                        setPhoneNumber(e.target.value);
                        if (!phoneTouched && e.target.value.length > 0) setPhoneTouched(true);
                        if (error) setError(null);
                      }}
                      onBlur={() => {
                        if (phoneNumber.length > 0) setPhoneTouched(true);
                      }}
                      placeholder="+94 77 123 4567"
                      className="w-full min-h-[42px] bg-transparent text-sm font-mono text-white outline-none"
                    />
                  </div>
                  {showPhoneError && (
                    <span className="text-[11px] font-medium text-rose-400">
                      {liveValidation.phoneError || 'Please enter a valid mobile phone number.'}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="auth-identifier" className="text-xs font-medium text-slate-400">
                  Email, Phone Number, or Unique ID (AV-XXXX)
                </label>
                <div className="flex items-center gap-2 bg-[#0A0E16] border border-white/[0.1] focus-within:border-rose-500/65 rounded-lg px-3">
                  <ShieldCheck className="w-4 h-4 text-slate-500 shrink-0" />
                  <input
                    id="auth-identifier"
                    type="text"
                    required
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="AV-1234 or you@example.com"
                    className="w-full min-h-[42px] bg-transparent text-sm text-white outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label htmlFor="auth-pass" className="text-xs font-medium text-slate-400">
                Password
              </label>
              <div className="flex items-center gap-2 bg-[#0A0E16] border border-white/[0.1] focus-within:border-rose-500/65 rounded-lg px-3">
                <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                <input
                  id="auth-pass"
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 4 characters"
                  className="w-full min-h-[42px] bg-transparent text-sm text-white outline-none"
                />
              </div>
            </div>

            {(error || realtimeBannerError) && (
              <div
                role="alert"
                className="rounded-lg px-3 py-2 text-xs font-semibold bg-rose-500/15 border border-rose-500/40 text-rose-200"
              >
                {error || realtimeBannerError}
              </div>
            )}

            {info && (
              <div className="rounded-lg px-3 py-2 text-xs font-semibold bg-emerald-500/15 border border-emerald-500/40 text-emerald-200">
                {info}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] mt-1 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white text-sm font-extrabold shadow-lg shadow-rose-950/50 border border-rose-400/30 transition-all cursor-pointer"
            >
              {mode === 'register' ? 'Create Account & Assign Unique ID' : 'Login to Cockpit'}
            </button>
          </form>

          <div className="pt-3 border-t border-white/[0.08]">
            <a
              href="https://wa.me/94784374948"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[44px] px-4 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/45 text-emerald-200 hover:text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors"
            >
              <MessageCircle className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Agent WhatsApp Number (+94 78 437 4948)</span>
              <ExternalLink className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { BookOpen, Camera, Mail, Music, Phone, ShieldCheck, Sparkles, User, Volume2, VolumeX, Wallet, X } from 'lucide-react';
import { MUSIC_TRACKS, MusicTrackId } from '../utils/audio';
import { formatDataMB } from '../utils/crashMath';
import { AviatorUser } from './AuthScreen';
import { PWAInstallButton } from './PWAInstallButton';

interface GameMenuProps {
  isOpen: boolean;
  user: AviatorUser;
  balanceMB: number;
  onClose: () => void;
  musicEnabled: boolean;
  onToggleMusic: () => void;
  musicTrack: MusicTrackId;
  onSelectMusicTrack: (track: MusicTrackId) => void;
  musicVolume: number;
  onChangeMusicVolume: (volume: number) => void;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  animationsEnabled: boolean;
  onToggleAnimations: () => void;
  onSignOut: () => void;
}

export function GameMenu({
  isOpen,
  user,
  balanceMB,
  onClose,
  musicEnabled,
  onToggleMusic,
  musicTrack,
  onSelectMusicTrack,
  musicVolume,
  onChangeMusicVolume,
  sfxEnabled,
  onToggleSfx,
  animationsEnabled,
  onToggleAnimations,
  onSignOut,
}: GameMenuProps) {
  const [activeTab, setActiveTab] = useState<'profile' | 'menu'>('profile');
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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-menu-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#121722] border border-white/[0.12] rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <h2 id="game-menu-title" className="font-display text-lg font-bold text-white">
              Game Menu &amp; Profile
            </h2>
            <p className="text-xs text-slate-400">
              Account profile, background music, audio &amp; game rules
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game menu"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Menu Option Switcher: Profile | Audio & Rules */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0A0E16] border border-white/[0.08]">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'profile'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <User className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Profile</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('menu')}
            className={`min-h-[38px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              activeTab === 'menu'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Music &amp; Rules</span>
          </button>
        </div>

        {activeTab === 'profile' ? (
          /* User Profile View (Email, Phone Number, Unique ID, Current MB Balance) */
          <section aria-label="User profile" className="flex flex-col gap-3">
            <div className="bg-gradient-to-br from-[#151C2B] to-[#0B0F17] border border-rose-500/30 rounded-2xl p-4 flex flex-col gap-3.5 shadow-lg">
              <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center text-rose-300">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] uppercase tracking-wider font-semibold text-slate-400">
                      Aviator Player Profile
                    </div>
                    <div className="font-mono text-base font-extrabold text-rose-300 tracking-wide">
                      {user.uniqueId}
                    </div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] text-slate-400">MB Balance</div>
                  <div className="font-mono text-base font-extrabold text-emerald-400 tabular-nums">
                    {formatDataMB(balanceMB)}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 bg-[#090C12]/80 border border-white/[0.06] rounded-lg px-3 py-2.5">
                  <span className="flex items-center gap-2 text-slate-400">
                    <ShieldCheck className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    Unique ID
                  </span>
                  <span className="font-mono font-bold text-white">{user.uniqueId}</span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-[#090C12]/80 border border-white/[0.06] rounded-lg px-3 py-2.5">
                  <span className="flex items-center gap-2 text-slate-400">
                    <Mail className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    Email
                  </span>
                  <span className="font-mono font-semibold text-slate-100 truncate max-w-[230px]">
                    {user.email}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-[#090C12]/80 border border-white/[0.06] rounded-lg px-3 py-2.5">
                  <span className="flex items-center gap-2 text-slate-400">
                    <Phone className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    Phone Number
                  </span>
                  <span className="font-mono font-semibold text-slate-100">{user.phoneNumber}</span>
                </div>

                <div className="flex items-center justify-between gap-2 bg-[#090C12]/80 border border-white/[0.06] rounded-lg px-3 py-2.5">
                  <span className="flex items-center gap-2 text-slate-400">
                    <Wallet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    Current MB Balance
                  </span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    {formatDataMB(balanceMB)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/25 px-3 py-2 text-[11px] text-amber-200 leading-relaxed">
                <Camera className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>
                  Take a screenshot of this Profile page and WhatsApp it with your transfer receipt to{' '}
                  <strong className="font-mono text-white">+94 78 437 4948</strong> for admin MB verification.
                </span>
              </div>
            </div>
          </section>
        ) : (
          /* Music, SFX, FX & Rules View */
          <div className="flex flex-col gap-4">
            {/* Songs & Audio Section */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
                <Music className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Background Music &amp; Sound</span>
              </div>

              <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-3">
                {/* Background Music Mute/Unmute Toggle */}
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-white">Background Music</div>
                    <div className="text-xs text-slate-400">Seamless synthesized flight loop</div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={musicEnabled}
                    onClick={onToggleMusic}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      musicEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-300 hover:text-white'
                    }`}
                  >
                    {musicEnabled ? 'Unmuted (On)' : 'Muted (Off)'}
                  </button>
                </div>

                {/* Track Selection */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {MUSIC_TRACKS.map((track) => {
                    const selected = musicTrack === track.id;
                    return (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => onSelectMusicTrack(track.id)}
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          selected
                            ? 'bg-rose-500/15 border-rose-500/45 text-white'
                            : 'bg-[#131926] border-white/[0.06] text-slate-300 hover:bg-[#192132]'
                        }`}
                      >
                        <div className="text-xs font-bold truncate">{track.name}</div>
                        <div className="text-[11px] text-slate-400 truncate">{track.mood}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Volume Slider */}
                <div className="flex items-center gap-3 pt-1">
                  <span className="text-xs text-slate-400 whitespace-nowrap">Volume</span>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={Math.round(musicVolume * 100)}
                    onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                    aria-label="Music volume"
                    className="flex-1 accent-rose-500 cursor-pointer"
                  />
                  <span className="text-xs font-mono tabular-nums text-slate-300 w-9 text-right">
                    {Math.round(musicVolume * 100)}%
                  </span>
                </div>

                <div className="h-px bg-white/[0.07]" />

                {/* Sound Effects On/Off */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {sfxEnabled ? (
                      <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-500 shrink-0" />
                    )}
                    <div>
                      <div className="text-sm font-semibold text-white">Sound Effects (SFX)</div>
                      <div className="text-xs text-slate-400">Takeoff, cash-out chimes &amp; crash alerts</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={sfxEnabled}
                    onClick={onToggleSfx}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      sfxEnabled
                        ? 'bg-emerald-500/20 border-emerald-500/45 text-emerald-300'
                        : 'bg-white/[0.05] border-white/[0.1] text-slate-400 hover:text-white'
                    }`}
                  >
                    {sfxEnabled ? 'SFX: ON' : 'SFX: OFF'}
                  </button>
                </div>

                {/* Visual Effects On/Off */}
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Sparkles className={`w-4 h-4 shrink-0 ${animationsEnabled ? 'text-rose-400' : 'text-slate-500'}`} />
                    <div>
                      <div className="text-sm font-semibold text-white">Flight FX &amp; Trails</div>
                      <div className="text-xs text-slate-400">Exhaust sparks, radar beams &amp; speed stars</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={animationsEnabled}
                    onClick={onToggleAnimations}
                    className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                      animationsEnabled
                        ? 'bg-rose-500/20 border-rose-500/45 text-rose-200'
                        : 'bg-white/[0.05] border-white/[0.1] text-slate-400 hover:text-white'
                    }`}
                  >
                    {animationsEnabled ? 'FX: HIGH' : 'FX: LITE'}
                  </button>
                </div>
              </div>
            </section>

            {/* How to Play / Rules Section */}
            <section className="flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Game Rules — How to Play</span>
              </div>

              <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-2.5 text-xs text-slate-300 leading-relaxed">
                <div className="flex gap-2.5">
                  <span className="font-mono font-bold text-rose-400 shrink-0">01.</span>
                  <p>
                    <strong className="text-white">Place Your Bet:</strong> Enter your MB stake in Bet 1 or Bet 2 before takeoff, or queue a bet during flight.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <span className="font-mono font-bold text-rose-400 shrink-0">02.</span>
                  <p>
                    <strong className="text-white">Watch the Climb:</strong> Once airborne, the multiplier rises from <span className="font-mono text-white">1.00x</span> upwards.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <span className="font-mono font-bold text-emerald-400 shrink-0">03.</span>
                  <p>
                    <strong className="text-white">Cash Out in Time:</strong> Tap <strong className="text-emerald-300">Cash Out</strong> (or set Auto Cash-Out) before the plane flies away to lock in <span className="font-mono text-white">Stake MB × Multiplier</span>.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <span className="font-mono font-bold text-amber-400 shrink-0">04.</span>
                  <p>
                    <strong className="text-white">Cryptographic Exponential Engine:</strong> Each round generates an independent CSPRNG crash point <span className="font-mono text-white">M = max(1.00, floor(100×(1−h)/(1−U))/100)</span> while climbing continuously along <span className="font-mono text-white">C(t) = e^(kt)</span>.
                  </p>
                </div>
                <div className="flex gap-2.5">
                  <span className="font-mono font-bold text-rose-300 shrink-0">05.</span>
                  <p>
                    <strong className="text-white">Admin-Verified Deposits:</strong> Balance additions are performed strictly by the admin after verifying your deposit receipt and Profile screenshot (Min 500 MB – Max 5,000 MB).
                  </p>
                </div>
              </div>
            </section>
          </div>
        )}

        <PWAInstallButton compact={false} />

        {/* Account Footer (No self-add balance buttons) */}
        <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
          <div className="text-xs text-slate-400">
            Account ID: <span className="font-mono font-bold text-white">{user.uniqueId}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="min-h-[36px] px-3.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 text-xs font-bold transition-colors cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Smartphone, X, Share, PlusSquare, MoreVertical, Download } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../utils/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = true }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuideModal(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        title="Install AviatorX Android / Mobile App"
        className={
          compact
            ? 'min-h-[38px] px-2 sm:px-2.5 flex items-center gap-1 rounded-lg bg-rose-600/25 hover:bg-rose-600/40 border border-rose-400/50 text-rose-100 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'w-full min-h-[42px] px-3.5 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white text-xs font-extrabold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-lg shadow-rose-950/50'
        }
      >
        <Smartphone className="w-3.5 h-3.5 text-rose-300 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden md:inline' : ''}>Install App</span>
      </button>

      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#121722] border border-rose-500/40 p-5 flex flex-col gap-3.5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
              <div className="flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-rose-400 shrink-0" />
                <h3 id="pwa-install-guide-title" className="font-display text-sm font-bold text-white">
                  Install AviatorX App
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install guide"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="flex flex-col gap-2.5 text-xs text-slate-300 leading-relaxed">
                <p className="text-slate-200 font-medium">
                  Install AviatorX on your iPhone or iPad home screen for full-screen standalone play:
                </p>
                <div className="flex items-center gap-2.5 bg-[#0A0E16] border border-white/[0.08] rounded-xl p-2.5">
                  <Share className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    1. Tap the <strong className="text-white">Share</strong> button in your Safari toolbar.
                  </span>
                </div>
                <div className="flex items-center gap-2.5 bg-[#0A0E16] border border-white/[0.08] rounded-xl p-2.5">
                  <PlusSquare className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    2. Scroll down and tap <strong className="text-white">Add to Home Screen</strong>.
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5 text-xs text-slate-300 leading-relaxed">
                <p className="text-slate-200 font-medium">
                  {isAndroid
                    ? 'Install AviatorX directly onto your Android device:'
                    : 'Install AviatorX as a standalone app on your device:'}
                </p>
                <div className="flex items-center gap-2.5 bg-[#0A0E16] border border-white/[0.08] rounded-xl p-2.5">
                  <MoreVertical className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>
                    1. Open the browser menu (<strong className="text-white">⋮</strong> in Chrome) or address bar icon.
                  </span>
                </div>
                <div className="flex items-center gap-2.5 bg-[#0A0E16] border border-white/[0.08] rounded-xl p-2.5">
                  <Download className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    2. Select <strong className="text-white">Install app</strong> or{' '}
                    <strong className="text-white">Add to Home screen</strong>.
                  </span>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="w-full min-h-[40px] rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-xs font-bold text-white cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg bg-amber-500/95 px-3 py-1.5 text-xs font-bold text-slate-950 shadow-lg"
    >
      <span>Offline Mode — Playing from local Android cache</span>
    </div>
  );
};

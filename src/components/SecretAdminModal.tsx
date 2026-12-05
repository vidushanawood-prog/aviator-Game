import { FormEvent, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  FileCode2,
  HardDrive,
  KeyRound,
  MinusCircle,
  Package,
  Pencil,
  PlusCircle,
  Power,
  ShieldAlert,
  Smartphone,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CrashRoundRecord, formatDataMB } from '../utils/crashMath';
import { verifyAdminPasscode } from '../utils/persistentVault';
import {
  buildAndroidStudioProjectZip,
  DEFAULT_PLAY_STORE_CONFIG,
  generateDigitalAssetLinksJson,
} from '../utils/androidProjectGenerator';
import { AviatorUser } from './AuthScreen';
import { DepositSubmission } from './DepositModal';
import { WithdrawalSubmission } from './WithdrawModal';

interface SecretAdminModalProps {
  isOpen: boolean;
  gameEnabled: boolean;
  currentUserId: string | null;
  users: AviatorUser[];
  crashHistory: CrashRoundRecord[];
  deposits: DepositSubmission[];
  withdrawals: WithdrawalSubmission[];
  onClose: () => void;
  onToggleGameEnabled: (enabled: boolean) => void;
  onAdjustUserBalance: (
    identifier: string,
    deltaMB: number,
    note: string
  ) => { ok: boolean; message: string };
  onAddUser: (
    email: string,
    phoneNumber: string,
    password: string,
    initialMB: number
  ) => { ok: boolean; message: string; uniqueId?: string };
  onUpdateUser: (
    uniqueId: string,
    updates: { email: string; phoneNumber: string; password: string; balanceMB: number }
  ) => { ok: boolean; message: string };
  onDeleteUser: (uniqueId: string) => { ok: boolean; message: string };
}

export function SecretAdminModal({
  isOpen,
  gameEnabled,
  currentUserId,
  users,
  crashHistory,
  deposits,
  withdrawals,
  onClose,
  onToggleGameEnabled,
  onAdjustUserBalance,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
}: SecretAdminModalProps) {
  const [unlocked, setUnlocked] = useState(false);
  const [passInput, setPassInput] = useState('');
  const [passError, setPassError] = useState<string | null>(null);

  const [adminTab, setAdminTab] = useState<'balance' | 'users' | 'database' | 'playstore'>('balance');

  // Balance & Deposit verification state
  const [targetIdentifier, setTargetIdentifier] = useState('');
  const [amountInput, setAmountInput] = useState('500');
  const [noteInput, setNoteInput] = useState('WhatsApp +94784374948 receipt & Profile verified');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Add new user state
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newMB, setNewMB] = useState('0');
  const [userActionFeedback, setUserActionFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Selected user for Edit / Delete
  const [editingUid, setEditingUid] = useState<string | null>(null);
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPass, setEditPass] = useState('');
  const [editMB, setEditMB] = useState('0');
  const [backupFeedback, setBackupFeedback] = useState<string | null>(null);

  // Android / Google Play Store package state
  const [androidAppName, setAndroidAppName] = useState(DEFAULT_PLAY_STORE_CONFIG.appName);
  const [androidPackageName, setAndroidPackageName] = useState(DEFAULT_PLAY_STORE_CONFIG.packageName);
  const [androidVersionName, setAndroidVersionName] = useState(DEFAULT_PLAY_STORE_CONFIG.versionName);
  const [androidVersionCode, setAndroidVersionCode] = useState(String(DEFAULT_PLAY_STORE_CONFIG.versionCode));
  const [androidBuilding, setAndroidBuilding] = useState(false);
  const [androidFeedback, setAndroidFeedback] = useState<string | null>(null);

  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) {
      setUnlocked(false);
      setPassInput('');
      setPassError(null);
      return;
    }
    setUnlocked(false);
    setPassInput('');
    setPassError(null);
    setFeedback(null);
    setUserActionFeedback(null);
    setBackupFeedback(null);
    setEditingUid(null);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen]);

  if (!isOpen) return null;

  const liveOnlineCount = currentUserId && gameEnabled && users.some((u) => u.uniqueId === currentUserId) ? 1 : 0;
  const offlineCount = Math.max(0, users.length - liveOnlineCount);
  const totalSystemMB = users.reduce((sum, u) => sum + (Number(u.balanceMB) || 0), 0);

  const handleUnlockSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (verifyAdminPasscode(passInput)) {
      setUnlocked(true);
      setPassError(null);
      setPassInput('');
    } else {
      setPassError('Incorrect admin password.');
    }
  };

  const handleAdjust = (sign: 1 | -1) => {
    const cleanTarget = targetIdentifier.trim();
    const parsedMB = Math.floor((Number.parseFloat(amountInput) || 0) * 100) / 100;
    if (!cleanTarget) {
      setFeedback({ type: 'err', text: 'Enter a user Unique ID (AV-XXXX) or Phone Number.' });
      return;
    }
    if (parsedMB <= 0) {
      setFeedback({ type: 'err', text: 'Enter a valid MB data amount.' });
      return;
    }
    const res = onAdjustUserBalance(cleanTarget, sign * parsedMB, noteInput.trim());
    setFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
  };

  const handleSelectUserForEdit = (u: AviatorUser) => {
    setTargetIdentifier(u.uniqueId);
    setEditingUid(u.uniqueId);
    setEditEmail(u.email);
    setEditPhone(u.phoneNumber);
    setEditPass(u.password);
    setEditMB(String(u.balanceMB));
    setUserActionFeedback(null);
  };

  const handleCreateUserSubmit = (e: FormEvent) => {
    e.preventDefault();
    const initialMB = Math.max(0, Math.floor((Number.parseFloat(newMB) || 0) * 100) / 100);
    const res = onAddUser(newEmail, newPhone, newPass, initialMB);
    setUserActionFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    if (res.ok) {
      setNewEmail('');
      setNewPhone('');
      setNewPass('');
      setNewMB('0');
      if (res.uniqueId) setTargetIdentifier(res.uniqueId);
    }
  };

  const handleSaveUserEdit = (e: FormEvent) => {
    e.preventDefault();
    if (!editingUid) return;
    const balanceVal = Math.max(0, Math.floor((Number.parseFloat(editMB) || 0) * 100) / 100);
    const res = onUpdateUser(editingUid, {
      email: editEmail,
      phoneNumber: editPhone,
      password: editPass,
      balanceMB: balanceVal,
    });
    setUserActionFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
  };

  const handleDeleteSelectedUser = (uid: string) => {
    const res = onDeleteUser(uid);
    setUserActionFeedback({ type: res.ok ? 'ok' : 'err', text: res.message });
    if (res.ok && editingUid === uid) {
      setEditingUid(null);
    }
  };

  const handleDownloadDatabaseBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      gameEnabled,
      activeUserId: gameEnabled ? currentUserId : null,
      totalUsers: users.length,
      totalBalanceMB: Math.round(totalSystemMB * 100) / 100,
      users: users.map((u) => ({
        ...u,
        status: gameEnabled && currentUserId === u.uniqueId ? 'LIVE / LOGGED IN' : 'OFFLINE',
      })),
      crashHistory,
      deposits,
      withdrawals,
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `aviator-database-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupFeedback('Database JSON backup downloaded.');
  };

  const handleDownloadAndroidStudioBundle = async () => {
    setAndroidBuilding(true);
    setAndroidFeedback(null);
    try {
      const cleanPkg =
        androidPackageName.trim().replace(/[^a-zA-Z0-9._]/g, '') || 'com.aviatorx.crashgame';
      const zipBlob = await buildAndroidStudioProjectZip({
        appName: androidAppName.trim() || 'AviatorX',
        packageName: cleanPkg,
        versionName: androidVersionName.trim() || '1.0.0',
        versionCode: Math.max(1, Number.parseInt(androidVersionCode, 10) || 1),
      });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${cleanPkg}-android-playstore-project.zip`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      setAndroidFeedback(
        'Android Studio Play Store project (.zip) downloaded! Extract and open in Android Studio → Build → Generate Signed App Bundle (.aab).'
      );
    } catch {
      setAndroidFeedback('Could not generate Android bundle. Please try again.');
    } finally {
      setAndroidBuilding(false);
    }
  };

  const handleDownloadAssetLinks = () => {
    const cleanPkg =
      androidPackageName.trim().replace(/[^a-zA-Z0-9._]/g, '') || 'com.aviatorx.crashgame';
    const json = generateDigitalAssetLinksJson({
      appName: androidAppName.trim() || 'AviatorX',
      packageName: cleanPkg,
      versionName: androidVersionName.trim() || '1.0.0',
      versionCode: Math.max(1, Number.parseInt(androidVersionCode, 10) || 1),
    });
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'assetlinks.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAndroidFeedback('Downloaded assetlinks.json for TWA / Play Store verification.');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/84 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="secret-admin-title"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-2xl max-h-[92vh] overflow-y-auto bg-[#121722] border border-rose-500/40 rounded-t-2xl sm:rounded-2xl p-5 flex flex-col gap-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
            <div>
              <h2 id="secret-admin-title" className="font-display text-lg font-bold text-white">
                {unlocked ? 'Admin Panel, Database & Security' : 'Admin Access Verification'}
              </h2>
              <p className="text-xs text-slate-400">
                {unlocked
                  ? 'Manage users, monitor live sessions, verify WhatsApp (+94784374948) deposits & backup data'
                  : 'Enter the admin passcode to unlock management controls'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-slate-300 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unlocked ? (
          /* Password Prompt Gate */
          <form onSubmit={handleUnlockSubmit} className="flex flex-col gap-3 bg-[#0B0F17] border border-white/[0.08] rounded-xl p-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="admin-passcode" className="text-xs font-medium text-slate-300">
                Admin Password
              </label>
              <div className="flex items-center gap-2 bg-[#0A0E16] border border-white/[0.12] focus-within:border-rose-500/65 rounded-lg px-3">
                <KeyRound className="w-4 h-4 text-rose-400 shrink-0" />
                <input
                  id="admin-passcode"
                  type="password"
                  autoFocus
                  required
                  value={passInput}
                  onChange={(e) => setPassInput(e.target.value)}
                  placeholder="Enter admin password"
                  className="w-full min-h-[42px] bg-transparent text-sm text-white outline-none"
                />
              </div>
            </div>

            {passError && (
              <div className="rounded-lg px-3 py-2 text-xs font-semibold bg-rose-500/15 border border-rose-500/40 text-rose-200">
                {passError}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white text-sm font-extrabold cursor-pointer"
            >
              Unlock Admin Panel
            </button>
          </form>
        ) : (
          /* Unlocked Admin Controls */
          <>
            {/* Game ON / OFF Maintenance Switch */}
            <div
              className={`rounded-xl border p-3.5 flex items-center justify-between gap-3 ${
                gameEnabled
                  ? 'bg-emerald-500/10 border-emerald-500/35'
                  : 'bg-rose-500/15 border-rose-500/50'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <Power
                    className={`w-4 h-4 shrink-0 ${gameEnabled ? 'text-emerald-400' : 'text-rose-400'}`}
                  />
                  <span className="text-xs sm:text-sm font-extrabold text-white">
                    Game Status: {gameEnabled ? 'ON (Live)' : 'OFF (Maintenance)'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">
                  {gameEnabled
                    ? 'All registered users can log in and play. Toggle OFF to close access immediately.'
                    : 'Maintenance active: active players logged out & blocked; new registration remains open.'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={gameEnabled}
                onClick={() => onToggleGameEnabled(!gameEnabled)}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-extrabold border transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                  gameEnabled
                    ? 'bg-rose-600 hover:bg-rose-500 border-rose-400/50 text-white'
                    : 'bg-emerald-500 hover:bg-emerald-400 border-emerald-300/50 text-slate-950'
                }`}
              >
                {gameEnabled ? 'Turn Game OFF' : 'Turn Game ON'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#0A0E16] border border-white/[0.08]">
              <button
                type="button"
                onClick={() => setAdminTab('balance')}
                className={`min-h-[36px] rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  adminTab === 'balance' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Add / Deduct</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('users')}
                className={`min-h-[36px] rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  adminTab === 'users' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>Users ({users.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('database')}
                className={`min-h-[36px] rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  adminTab === 'database' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Database className="w-3.5 h-3.5 shrink-0" />
                <span>Database</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminTab('playstore')}
                className={`min-h-[36px] rounded-lg text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer ${
                  adminTab === 'playstore' ? 'bg-rose-600 text-white shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5 shrink-0" />
                <span>Play Store App</span>
              </button>
            </div>

            {adminTab === 'balance' ? (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAdjust(1);
                  }}
                  className="flex flex-col gap-3 bg-[#0B0F17] border border-white/[0.08] rounded-xl p-4"
                >
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="admin-target" className="text-xs font-medium text-slate-300">
                      User Unique ID (AV-XXXX) or Phone Number
                    </label>
                    <input
                      id="admin-target"
                      type="text"
                      value={targetIdentifier}
                      onChange={(e) => setTargetIdentifier(e.target.value)}
                      placeholder="e.g. AV-4829 or +94 77 123 4567"
                      className="w-full min-h-[42px] bg-[#0A0E16] border border-white/[0.12] focus:border-rose-500/65 rounded-lg px-3 text-sm font-mono text-white outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="admin-mb" className="text-xs font-medium text-slate-300">
                        Data Amount (MB)
                      </label>
                      <div className="flex items-center bg-[#0A0E16] border border-white/[0.12] focus-within:border-rose-500/65 rounded-lg px-3">
                        <input
                          id="admin-mb"
                          type="number"
                          inputMode="decimal"
                          min="1"
                          step="1"
                          value={amountInput}
                          onChange={(e) => setAmountInput(e.target.value)}
                          className="flex-1 min-h-[42px] bg-transparent text-sm font-mono font-bold text-white outline-none"
                        />
                        <span className="text-xs font-mono font-bold text-slate-400">MB</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="admin-note" className="text-xs font-medium text-slate-300">
                        Verification Note
                      </label>
                      <input
                        id="admin-note"
                        type="text"
                        value={noteInput}
                        onChange={(e) => setNoteInput(e.target.value)}
                        placeholder="WhatsApp receipt note"
                        className="w-full min-h-[42px] bg-[#0A0E16] border border-white/[0.12] focus:border-rose-500/65 rounded-lg px-3 text-xs text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => handleAdjust(1)}
                      className="min-h-[44px] rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" />
                      <span>Add MB</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAdjust(-1)}
                      className="min-h-[44px] rounded-xl bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <MinusCircle className="w-4 h-4" />
                      <span>Deduct MB</span>
                    </button>
                  </div>

                  {feedback && (
                    <div
                      className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                        feedback.type === 'ok'
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                          : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      {feedback.text}
                    </div>
                  )}
                </form>

                {/* Quick User Picker */}
                <div className="flex flex-col gap-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Registered Users ({users.length}) — Tap User ID to Target or Edit
                  </div>
                  {users.length === 0 ? (
                    <div className="text-xs text-slate-500 bg-[#0B0F17] border border-white/[0.06] rounded-xl p-3">
                      No registered users yet.
                    </div>
                  ) : (
                    <div className="max-h-36 overflow-y-auto divide-y divide-white/[0.06] bg-[#0B0F17] border border-white/[0.08] rounded-xl">
                      {users.map((u) => (
                        <div key={u.uniqueId} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.03]">
                          <button
                            type="button"
                            onClick={() => setTargetIdentifier(u.uniqueId)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-rose-300">{u.uniqueId}</span>
                              <span className="text-slate-400">·</span>
                              <span className="font-mono text-slate-200 truncate">{u.phoneNumber}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                              {formatDataMB(u.balanceMB)}
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                handleSelectUserForEdit(u);
                                setAdminTab('users');
                              }}
                              title="Edit profile & balance"
                              className="p-1.5 rounded-md bg-white/[0.06] hover:bg-white/[0.14] text-slate-300 hover:text-white cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent Deposit Claims */}
                {deposits.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                      Recent Deposit Claims — Tap to Load
                    </div>
                    <div className="max-h-32 overflow-y-auto divide-y divide-white/[0.06] bg-[#0B0F17] border border-white/[0.08] rounded-xl">
                      {deposits.slice(0, 8).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setTargetIdentifier(d.uniqueId || d.phoneNumber);
                            setAmountInput(String(d.amountMB));
                            setNoteInput(`Verified receipt + Profile (${d.email})`);
                          }}
                          className="w-full px-3 py-2 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-mono text-slate-200 truncate">
                              {d.uniqueId} · {d.phoneNumber} · {d.email}
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <span className="font-mono text-xs font-bold text-amber-300">
                              +{formatDataMB(d.amountMB)}
                            </span>
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : adminTab === 'users' ? (
              /* User Management Tab: Add New User, Click User ID to Edit/Update or Delete */
              <div className="flex flex-col gap-3.5">
                {userActionFeedback && (
                  <div
                    className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
                      userActionFeedback.type === 'ok'
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                    }`}
                  >
                    {userActionFeedback.text}
                  </div>
                )}

                {/* Edit Selected User Card */}
                {editingUid && (
                  <form
                    onSubmit={handleSaveUserEdit}
                    className="bg-[#0B0F17] border border-amber-500/40 rounded-xl p-3.5 flex flex-col gap-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300 font-mono">
                        Editing Profile: {editingUid}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingUid(null)}
                        className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="email"
                        required
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="Email"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs text-white outline-none"
                      />
                      <input
                        type="tel"
                        required
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                        placeholder="Phone Number"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs font-mono text-white outline-none"
                      />
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={editPass}
                        onChange={(e) => setEditPass(e.target.value)}
                        placeholder="Password"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs text-white outline-none"
                      />
                      <div className="flex items-center bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="1"
                          value={editMB}
                          onChange={(e) => setEditMB(e.target.value)}
                          placeholder="MB Balance"
                          className="flex-1 min-h-[38px] bg-transparent text-xs font-mono font-bold text-white outline-none"
                        />
                        <span className="text-[11px] font-mono text-slate-400">MB</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="submit"
                        className="flex-1 min-h-[38px] rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                      >
                        Save User Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSelectedUser(editingUid)}
                        className="min-h-[38px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/45 text-rose-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* User Directory (Click User ID to Edit / Delete) */}
                <div className="flex flex-col gap-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    All Users ({users.length}) — Click User ID to Edit or Delete
                  </div>
                  {users.length === 0 ? (
                    <div className="text-xs text-slate-500 bg-[#0B0F17] border border-white/[0.06] rounded-xl p-3">
                      No users registered yet.
                    </div>
                  ) : (
                    <div className="max-h-44 overflow-y-auto divide-y divide-white/[0.06] bg-[#0B0F17] border border-white/[0.08] rounded-xl">
                      {users.map((u) => (
                        <div key={u.uniqueId} className="px-3 py-2 flex items-center justify-between gap-2 hover:bg-white/[0.03]">
                          <button
                            type="button"
                            onClick={() => handleSelectUserForEdit(u)}
                            className="min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-mono font-bold text-rose-300 underline decoration-rose-500/40">
                                {u.uniqueId}
                              </span>
                              <span className="text-slate-500">·</span>
                              <span className="font-mono text-slate-200 truncate">{u.phoneNumber}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                          </button>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                              {formatDataMB(u.balanceMB)}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSelectedUser(u.uniqueId)}
                              aria-label={`Delete user ${u.uniqueId}`}
                              className="p-1.5 rounded-md bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Add New User Form */}
                <form
                  onSubmit={handleCreateUserSubmit}
                  className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-2.5"
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                    <UserPlus className="w-4 h-4 text-rose-400" />
                    <span>Add New User</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      required
                      value={newEmail}
                      onChange={(e) => setNewEmail(e.target.value)}
                      placeholder="Email Address"
                      className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs text-white outline-none"
                    />
                    <input
                      type="tel"
                      required
                      value={newPhone}
                      onChange={(e) => setNewPhone(e.target.value)}
                      placeholder="Phone Number"
                      className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs font-mono text-white outline-none"
                    />
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={newPass}
                      onChange={(e) => setNewPass(e.target.value)}
                      placeholder="Password (min 4 chars)"
                      className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs text-white outline-none"
                    />
                    <div className="flex items-center bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5">
                      <input
                        type="number"
                        inputMode="decimal"
                        min="0"
                        step="1"
                        value={newMB}
                        onChange={(e) => setNewMB(e.target.value)}
                        placeholder="Initial MB (0)"
                        className="flex-1 min-h-[38px] bg-transparent text-xs font-mono font-bold text-white outline-none"
                      />
                      <span className="text-[11px] font-mono text-slate-400">MB</span>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="min-h-[40px] rounded-lg bg-gradient-to-b from-rose-500 to-rose-700 hover:from-rose-400 hover:to-rose-600 text-white text-xs font-extrabold cursor-pointer"
                  >
                    Create User &amp; Assign AV-XXXX
                  </button>
                </form>
              </div>
            ) : adminTab === 'database' ? (
              /* Tab 3: Live Database Viewer & Admin-Only Backup / Download */
              <div className="flex flex-col gap-3.5">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Users</div>
                    <div className="font-mono text-base font-extrabold text-white mt-0.5 tabular-nums">{users.length}</div>
                  </div>
                  <div className="bg-[#0B0F17] border border-emerald-500/30 rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Live Online</div>
                    <div className="font-mono text-base font-extrabold text-emerald-400 mt-0.5 tabular-nums">{liveOnlineCount}</div>
                  </div>
                  <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Offline</div>
                    <div className="font-mono text-base font-extrabold text-slate-300 mt-0.5 tabular-nums">{offlineCount}</div>
                  </div>
                  <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-2.5">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">Vault Total</div>
                    <div className="font-mono text-sm font-extrabold text-amber-300 mt-0.5 tabular-nums truncate">
                      {formatDataMB(totalSystemMB)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0A0E16] border border-emerald-500/25 text-[11px] text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <HardDrive className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Permanent Storage: LocalStorage + IndexedDB Synced (Tamper-Signed)</span>
                  </div>
                  <span className="font-mono text-emerald-400 font-bold shrink-0">{crashHistory.length} rounds</span>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Registered Accounts &amp; Live Status ({users.length})
                  </div>
                  {users.length === 0 ? (
                    <div className="text-xs text-slate-500 bg-[#0B0F17] border border-white/[0.06] rounded-xl p-3">
                      Database is empty. Registered accounts and credentials will appear here permanently.
                    </div>
                  ) : (
                    <div className="max-h-60 overflow-y-auto divide-y divide-white/[0.06] bg-[#0B0F17] border border-white/[0.08] rounded-xl">
                      {users.map((u) => {
                        const isLive = gameEnabled && currentUserId === u.uniqueId;
                        return (
                          <div key={u.uniqueId} className="p-3 flex flex-col gap-1.5 hover:bg-white/[0.02]">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide uppercase border ${
                                    isLive
                                      ? 'bg-emerald-500/15 border-emerald-400/45 text-emerald-300'
                                      : 'bg-slate-800/80 border-white/[0.1] text-slate-400'
                                  }`}
                                >
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      isLive ? 'bg-emerald-400 animate-pulse' : 'bg-slate-500'
                                    }`}
                                  />
                                  {isLive ? 'Live / Logged In' : 'Offline'}
                                </span>
                                <span className="font-mono text-xs font-extrabold text-rose-300">
                                  {u.uniqueId}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-xs font-extrabold text-emerald-400 tabular-nums">
                                  {formatDataMB(u.balanceMB)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    handleSelectUserForEdit(u);
                                    setAdminTab('users');
                                  }}
                                  className="px-2 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.14] text-[10px] font-bold text-slate-200 cursor-pointer"
                                >
                                  Edit
                                </button>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] font-mono bg-[#080B12] border border-white/[0.05] rounded-lg px-2.5 py-2">
                              <div className="truncate text-slate-300" title={u.email}>
                                <span className="text-slate-500 font-sans">Email: </span>
                                {u.email}
                              </div>
                              <div className="truncate text-slate-300">
                                <span className="text-slate-500 font-sans">Phone: </span>
                                {u.phoneNumber}
                              </div>
                              <div className="truncate text-amber-300">
                                <span className="text-slate-500 font-sans">Pass: </span>
                                {u.password}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Admin-Only Download & Backup Data Section */}
                <div className="bg-[#0B0F17] border border-amber-500/35 rounded-xl p-3.5 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-200">
                      <Download className="w-4 h-4 text-amber-400" />
                      <span>Download / Backup Data (Admin-Only)</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">Protected Export</span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-snug">
                    Export the standalone single-file HTML game or download a complete JSON backup of all user credentials, balances, and round history.
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <a
                      href="/aviator.html"
                      download="aviator-crash-game.html"
                      className="min-h-[40px] px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <FileCode2 className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>Download Single HTML</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleDownloadDatabaseBackup}
                      className="min-h-[40px] px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/45 text-emerald-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4 text-emerald-300 shrink-0" />
                      <span>Backup Database (.json)</span>
                    </button>
                  </div>
                  {backupFeedback && (
                    <div className="text-[11px] font-semibold text-emerald-300">{backupFeedback}</div>
                  )}
                </div>
              </div>
            ) : (
              /* Tab 4: Google Play Store Android App (.AAB / .APK) Builder */
              <div className="flex flex-col gap-3.5">
                <div className="bg-[#0B0F17] border border-emerald-500/35 rounded-xl p-4 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span className="text-xs sm:text-sm font-extrabold text-white">
                        Android Studio &amp; Google Play Store Package (.AAB / .APK)
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-300">Target SDK 35</span>
                  </div>

                  <p className="text-xs text-slate-300 leading-relaxed">
                    Generate a ready-to-compile native <strong className="text-white">Android Studio Kotlin WebView project (.zip)</strong> with your sealed AviatorX game, 512×512 Play Store icon, offline database storage, and WhatsApp deep-linking pre-configured for <strong className="text-emerald-300">Google Play Console (.aab)</strong> upload.
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-400">Android App Name</label>
                      <input
                        type="text"
                        value={androidAppName}
                        onChange={(e) => setAndroidAppName(e.target.value)}
                        placeholder="AviatorX"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs text-white outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-400">Play Store Application ID</label>
                      <input
                        type="text"
                        value={androidPackageName}
                        onChange={(e) => setAndroidPackageName(e.target.value)}
                        placeholder="com.aviatorx.crashgame"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs font-mono text-white outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-400">Version Name</label>
                      <input
                        type="text"
                        value={androidVersionName}
                        onChange={(e) => setAndroidVersionName(e.target.value)}
                        placeholder="1.0.0"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs font-mono text-white outline-none"
                      />
                    </div>
                    <div className="flex flex-col gap-1">
                      <label className="text-[11px] font-medium text-slate-400">Version Code (Integer)</label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={androidVersionCode}
                        onChange={(e) => setAndroidVersionCode(e.target.value)}
                        placeholder="1"
                        className="min-h-[38px] bg-[#0A0E16] border border-white/[0.12] rounded-lg px-2.5 text-xs font-mono text-white outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={androidBuilding}
                      onClick={handleDownloadAndroidStudioBundle}
                      className="sm:col-span-2 min-h-[42px] px-3 rounded-xl bg-gradient-to-b from-emerald-400 to-emerald-600 hover:from-emerald-300 hover:to-emerald-500 text-slate-950 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <Download className="w-4 h-4 shrink-0" />
                      <span>
                        {androidBuilding
                          ? 'Packaging Android Project...'
                          : 'Download Android Studio Project (.ZIP)'}
                      </span>
                    </button>
                    <a
                      href="/pwa-512x512.png"
                      download="ic_launcher_playstore_512x512.png"
                      className="min-h-[42px] px-3 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/45 text-rose-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Smartphone className="w-4 h-4 text-rose-300 shrink-0" />
                      <span>512×512 Play Icon</span>
                    </a>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/[0.06]">
                    <span className="text-[11px] text-slate-400">
                      Using Trusted Web Activity (Bubblewrap / PWABuilder)?
                    </span>
                    <button
                      type="button"
                      onClick={handleDownloadAssetLinks}
                      className="text-xs font-bold text-amber-300 hover:text-amber-200 underline cursor-pointer"
                    >
                      Download assetlinks.json
                    </button>
                  </div>

                  {androidFeedback && (
                    <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 text-xs font-semibold text-emerald-200">
                      {androidFeedback}
                    </div>
                  )}
                </div>

                <div className="bg-[#0B0F17] border border-white/[0.08] rounded-xl p-3.5 flex flex-col gap-2 text-xs text-slate-300 leading-relaxed">
                  <div className="font-bold text-white">How to Upload to Google Play Console (3 Steps)</div>
                  <p>
                    <span className="font-mono font-bold text-rose-400">01.</span> Click <strong className="text-white">Download Android Studio Project (.ZIP)</strong> above and unzip it on your computer.
                  </p>
                  <p>
                    <span className="font-mono font-bold text-emerald-400">02.</span> Open the folder in <strong className="text-white">Android Studio</strong>, then choose <strong className="text-white">Build → Generate Signed App Bundle / APK → Android App Bundle (.aab)</strong> and sign with your upload keystore.
                  </p>
                  <p>
                    <span className="font-mono font-bold text-amber-400">03.</span> Upload <span className="font-mono text-white">app-release.aab</span> and the <strong className="text-white">512×512 Play Icon</strong> to your Google Play Console release track.
                  </p>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

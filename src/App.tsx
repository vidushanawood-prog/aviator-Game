import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Menu, MessageCircle, Volume2, VolumeX } from 'lucide-react';
import { AuthScreen, AviatorUser } from './components/AuthScreen';
import { BetSlotState, BettingPanel } from './components/BettingPanel';
import { CelebrationOverlay } from './components/CelebrationOverlay';
import { DepositModal, DepositSubmission } from './components/DepositModal';
import { FlightCanvas, RoundPhase } from './components/FlightCanvas';
import { GameMenu } from './components/GameMenu';
import { HistoryBar } from './components/HistoryBar';
import { LiveActivityEntry, LiveActivityTicker } from './components/LiveActivityTicker';
import { RoundLedger } from './components/RoundLedger';
import { RegisteredCredentials, RegistrationAlertModal } from './components/RegistrationAlertModal';
import { SecretAdminModal } from './components/SecretAdminModal';
import { WalletRequests } from './components/WalletRequests';
import { WithdrawModal, WithdrawalSubmission } from './components/WithdrawModal';
import { MusicTrackId, soundEngine } from './utils/audio';
import {
  CrashRoundRecord,
  INITIAL_HISTORY,
  PlayerBetRecord,
  elapsedForMultiplier,
  formatDataMB,
  formatMultiplier,
  generateCrashPoint,
  multiplierAtElapsed,
  rawMultiplierAtElapsed,
} from './utils/crashMath';
import {
  bindAntiTamperProtection,
  readVaultFromIndexedDB,
  saveStoredSignatures,
  sealEncryptedPayload,
  unsealEncryptedPayload,
  verifyAndSanitizeUsers,
  writeVaultToIndexedDB,
} from './utils/persistentVault';
import {
  isValidEmailStrict,
  isValidPhoneStrict,
  normalizePhone,
  validateRegistrationFields,
} from './utils/validation';

const COUNTDOWN_SECONDS = 4.0;
const CRASH_HOLD_MS = 2500;
const STORAGE_KEY_USERS = 'aviatorx_users_v1';
const STORAGE_KEY_CURRENT_UID = 'aviatorx_current_uid_v1';
const STORAGE_KEY_FIXED_REF = 'aviatorx_fixed_ref_v1';
const STORAGE_KEY_DEPOSITS = 'aviatorx_mb_deposits_v1';
const STORAGE_KEY_WITHDRAWALS = 'aviatorx_mb_withdrawals_v1';
const STORAGE_KEY_GAME_ENABLED = 'aviatorx_game_enabled_v1';
const STORAGE_KEY_HISTORY = 'aviatorx_history_v1';
const INITIAL_BALANCE = 0;

const SIM_USERNAMES = [
  'Kasun_94', 'Nethmi_SL', 'DilshanX', 'Sahan_77', 'Tharu_21',
  'KavinduM', 'Ravin_Pro', 'ImashaK', 'Chamara_88', 'Dilan_MB',
  'BhanukaX', 'Sanduni_K', 'Pasindu99', 'Malith_LK', 'Hiruni_X',
  'Nuwan_07', 'Chathura', 'Janani_M', 'Ashen_24', 'Lakmal_SL',
  'Isuru_K', 'Nipuni_S', 'Oshan_55', 'Dinithi', 'Pramod_R', 'Gayan_12',
];
const SIM_STAKES = [25, 50, 80, 100, 120, 150, 200, 250, 350, 500, 750, 1000, 1500];

function buildSimulatedRoster(roundId: number): LiveActivityEntry[] {
  const count = 6 + Math.floor(Math.random() * 4); // 6-9 simulated players per round
  const pool = [...SIM_USERNAMES].sort(() => Math.random() - 0.5).slice(0, count);
  return pool.map((username, idx) => {
    const stakeMB = SIM_STAKES[Math.floor(Math.random() * SIM_STAKES.length)];
    const r = Math.random();
    let targetMult = 1.25;
    if (r < 0.35) targetMult = 1.12 + Math.random() * 0.48;
    else if (r < 0.72) targetMult = 1.65 + Math.random() * 1.35;
    else if (r < 0.92) targetMult = 3.1 + Math.random() * 2.9;
    else targetMult = 6.2 + Math.random() * 8.0;

    return {
      id: `sim-${roundId}-${idx}-${username}`,
      username,
      stakeMB,
      targetMult: Math.floor(targetMult * 100) / 100,
      cashOutMult: null,
      payoutMB: 0,
      status: 'betting',
      joinDelayMs: idx < 2 ? 0 : 250 + Math.floor(Math.random() * 3000),
      roundId,
    };
  });
}

const createInitialSlot = (id: 1 | 2, defaultBet: string, defaultAuto: string): BetSlotState => ({
  id,
  betInput: defaultBet,
  autoBetEnabled: false,
  autoCashOutEnabled: false,
  autoCashOutInput: defaultAuto,
  activeBetAmount: null,
  queuedBetAmount: null,
  cashedOutAt: null,
  cashedOutPayout: null,
});

export default function App() {
  const [users, setUsers] = useState<AviatorUser[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_USERS);
      if (raw) {
        const res = unsealEncryptedPayload<AviatorUser[]>(raw);
        if (res.ok && Array.isArray(res.data)) {
          return verifyAndSanitizeUsers(res.data).users;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [gameEnabled, setGameEnabled] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_GAME_ENABLED);
      if (!raw) return true;
      if (raw === 'true') return true;
      if (raw === 'false') return false;
      const res = unsealEncryptedPayload<{ enabled?: boolean } | boolean>(raw);
      if (res.ok) {
        if (typeof res.data === 'boolean') return res.data;
        if (res.data && typeof res.data.enabled === 'boolean') {
          return res.data.enabled;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return true;
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      if (!gameEnabled) return null;
      const rawUid = localStorage.getItem(STORAGE_KEY_CURRENT_UID);
      if (!rawUid) return null;
      if (/^AV-\d+$/.test(rawUid)) return rawUid;
      const unsealed = unsealEncryptedPayload<string>(rawUid);
      if (unsealed.ok && typeof unsealed.data === 'string') {
        return unsealed.data;
      }
      return null;
    } catch {
      return null;
    }
  });

  const currentUser = users.find((u) => u.uniqueId === currentUserId) ?? null;

  const [balance, setBalance] = useState<number>(() => {
    if (currentUser && Number.isFinite(currentUser.balanceMB)) {
      return currentUser.balanceMB;
    }
    return INITIAL_BALANCE;
  });

  const [fixedReference] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_FIXED_REF);
      if (saved && /^AVX-\d{6}$/.test(saved)) return saved;
      const generated = `AVX-${Math.floor(100000 + Math.random() * 900000)}`;
      localStorage.setItem(STORAGE_KEY_FIXED_REF, generated);
      return generated;
    } catch {
      return 'AVX-764821';
    }
  });

  const [deposits] = useState<DepositSubmission[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_DEPOSITS);
      if (raw) {
        const res = unsealEncryptedPayload<DepositSubmission[]>(raw);
        if (res.ok && Array.isArray(res.data)) return res.data;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [withdrawals] = useState<WithdrawalSubmission[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_WITHDRAWALS);
      if (raw) {
        const res = unsealEncryptedPayload<WithdrawalSubmission[]>(raw);
        if (res.ok && Array.isArray(res.data)) return res.data;
      }
    } catch {
      // Ignore storage errors
    }
    return [];
  });

  const [menuOpen, setMenuOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [withdrawModalOpen, setWithdrawModalOpen] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);
  const [registeredCredentials, setRegisteredCredentials] = useState<RegisteredCredentials | null>(null);
  const [celebrationAddedMB, setCelebrationAddedMB] = useState<number | null>(null);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [musicTrack, setMusicTrack] = useState<MusicTrackId>('lounge');
  const [musicVolume, setMusicVolume] = useState(0.4);
  const [sfxEnabled, setSfxEnabled] = useState(true);
  const [animationsEnabled, setAnimationsEnabled] = useState(true);

  const [roundId, setRoundId] = useState(111);
  const [phase, setPhase] = useState<RoundPhase>('WAITING');
  const [multiplier, setMultiplier] = useState(1.0);
  const [rawMultiplier, setRawMultiplier] = useState(1.0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [countdownRemaining, setCountdownRemaining] = useState(COUNTDOWN_SECONDS);
  const [crashPoint, setCrashPoint] = useState<number | null>(null);

  const [slots, setSlots] = useState<[BetSlotState, BetSlotState]>([
    createInitialSlot(1, '100', '2.00'),
    createInitialSlot(2, '50', '3.00'),
  ]);
  const [statusMessage, setStatusMessage] = useState<string | null>(
    'Place an MB bet in Panel 1 or 2 before takeoff — or tap Deposit / Withdraw to manage data.'
  );

  const [history, setHistory] = useState<CrashRoundRecord[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (raw) {
        const unsealed = unsealEncryptedPayload<CrashRoundRecord[]>(raw);
        if (unsealed.ok && Array.isArray(unsealed.data) && unsealed.data.length > 0) {
          return unsealed.data;
        }
      }
    } catch {
      // Ignore storage errors
    }
    return INITIAL_HISTORY;
  });
  const [ledger, setLedger] = useState<PlayerBetRecord[]>([]);
  const [liveFeed, setLiveFeed] = useState<LiveActivityEntry[]>([]);
  const [livePlayersCount, setLivePlayersCount] = useState<number>(28);

  // Refs for accurate 60fps animation loop without stale closures
  const phaseRef = useRef<RoundPhase>('WAITING');
  const roundIdRef = useRef(111);
  const crashPointRef = useRef<number | null>(null);
  const countdownStartRef = useRef<number>(performance.now());
  const flightStartRef = useRef<number>(performance.now());
  const crashTimeRef = useRef<number>(performance.now());
  const displayedMultiplierRef = useRef<number>(1.0);
  const balanceRef = useRef<number>(balance);
  const slotsRef = useRef<[BetSlotState, BetSlotState]>(slots);
  const simRosterRef = useRef<LiveActivityEntry[]>([]);
  const simRevealedCountRef = useRef<number>(0);

  const logoTapTimestampsRef = useRef<number[]>([]);
  const idbHydratedRef = useRef<boolean>(false);

  useEffect(() => {
    soundEngine.bindAutoStart();
    return bindAntiTamperProtection();
  }, []);

  // Restore permanent records from IndexedDB if LocalStorage was cleared
  useEffect(() => {
    let active = true;
    readVaultFromIndexedDB().then(({ payload: vault }) => {
      if (!active || !vault) return;
      idbHydratedRef.current = true;

      if (Array.isArray(vault.users) && vault.users.length > 0) {
        const sanitized = verifyAndSanitizeUsers(vault.users);
        setUsers((prev) => (prev.length > 0 ? prev : sanitized.users));
      }
      if (typeof vault.gameEnabled === 'boolean') {
        try {
          if (!localStorage.getItem(STORAGE_KEY_GAME_ENABLED)) {
            setGameEnabled(vault.gameEnabled);
            if (!vault.gameEnabled) {
              setCurrentUserId(null);
            }
          }
        } catch {
          // Ignore storage errors
        }
      }
      if (Array.isArray(vault.history) && vault.history.length > 0) {
        setHistory((prev) => (prev.length <= INITIAL_HISTORY.length ? vault.history : prev));
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const signedMap = saveStoredSignatures(users);
    try {
      localStorage.setItem(STORAGE_KEY_USERS, sealEncryptedPayload(users));
      localStorage.setItem(STORAGE_KEY_HISTORY, sealEncryptedPayload(history.slice(0, 30)));
    } catch {
      // Ignore storage errors
    }
    if (idbHydratedRef.current || users.length > 0) {
      writeVaultToIndexedDB({
        users,
        sigs: signedMap.sigs,
        verifiedBalances: signedMap.verifiedBalances,
        history: history.slice(0, 30),
        deposits: deposits.slice(0, 30),
        withdrawals: withdrawals.slice(0, 30),
        gameEnabled,
        updatedAt: Date.now(),
      });
    }
  }, [users, history, deposits, withdrawals, gameEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_GAME_ENABLED, sealEncryptedPayload({ enabled: gameEnabled }));
    } catch {
      // Ignore storage errors
    }
  }, [gameEnabled]);

  useEffect(() => {
    try {
      if (currentUserId && gameEnabled) {
        localStorage.setItem(STORAGE_KEY_CURRENT_UID, sealEncryptedPayload(currentUserId));
      } else {
        localStorage.removeItem(STORAGE_KEY_CURRENT_UID);
      }
    } catch {
      // Ignore storage errors
    }
  }, [currentUserId, gameEnabled]);

  useEffect(() => {
    balanceRef.current = balance;
    if (!currentUserId) return;
    setUsers((prev) => {
      const idx = prev.findIndex((u) => u.uniqueId === currentUserId);
      if (idx === -1 || prev[idx].balanceMB === balance) return prev;
      return prev.map((u, i) => (i === idx ? { ...u, balanceMB: balance } : u));
    });
  }, [balance, currentUserId]);

  useEffect(() => {
    try {
      if (deposits.length > 0) {
        localStorage.setItem(STORAGE_KEY_DEPOSITS, sealEncryptedPayload(deposits.slice(0, 30)));
      }
    } catch {
      // Ignore storage errors
    }
  }, [deposits]);

  useEffect(() => {
    try {
      if (withdrawals.length > 0) {
        localStorage.setItem(STORAGE_KEY_WITHDRAWALS, sealEncryptedPayload(withdrawals.slice(0, 30)));
      }
    } catch {
      // Ignore storage errors
    }
  }, [withdrawals]);

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  const updateSlot = useCallback((slotId: 1 | 2, patch: Partial<BetSlotState>) => {
    const prev = slotsRef.current;
    const next: [BetSlotState, BetSlotState] = [
      slotId === 1 ? { ...prev[0], ...patch } : prev[0],
      slotId === 2 ? { ...prev[1], ...patch } : prev[1],
    ];
    slotsRef.current = next;
    setSlots(next);
  }, []);

  const executeCashOut = useCallback((slotId: 1 | 2, cashMultiplier: number) => {
    const idx = slotId - 1;
    const slot = slotsRef.current[idx];
    if (slot.activeBetAmount === null || slot.cashedOutAt !== null) return;

    const stake = slot.activeBetAmount;
    const cleanMult = Math.max(1.0, Math.floor(cashMultiplier * 100) / 100);
    const payout = Math.floor(stake * cleanMult * 100) / 100;
    const profit = Math.round((payout - stake) * 100) / 100;

    updateSlot(slotId, { cashedOutAt: cleanMult, cashedOutPayout: payout });
    const nextBalance = Math.round((balanceRef.current + payout) * 100) / 100;
    balanceRef.current = nextBalance;
    setBalance(nextBalance);
    setStatusMessage(
      `Bet ${slotId} cashed out at ${formatMultiplier(cleanMult)} — won ${formatDataMB(payout)} (+${formatDataMB(profit)})!`
    );
    soundEngine.playCashOut();

    const currentRound = roundIdRef.current;
    const currentCrash = crashPointRef.current ?? cleanMult;
    setLedger((prev) => [
      {
        roundId: currentRound,
        betAmount: stake,
        cashOutMultiplier: cleanMult,
        crashPoint: currentCrash,
        payout,
        profit,
        status: 'won',
        timestamp: Date.now() + slotId,
      },
      ...prev.slice(0, 29),
    ]);
  }, [updateSlot]);

  // Main real-time 60fps game loop (active only when signed in and game is ON)
  useEffect(() => {
    if (!currentUserId || !gameEnabled) return;

    phaseRef.current = 'WAITING';
    countdownStartRef.current = performance.now();
    setPhase('WAITING');
    setMultiplier(1.0);
    setRawMultiplier(1.0);
    setElapsedSeconds(0);
    setCrashPoint(null);
    setCountdownRemaining(COUNTDOWN_SECONDS);

    const initialRoster = buildSimulatedRoster(roundIdRef.current);
    simRosterRef.current = initialRoster;
    const immediateCount = initialRoster.filter((p) => p.joinDelayMs === 0).length;
    simRevealedCountRef.current = immediateCount;
    setLiveFeed(initialRoster.slice(0, immediateCount));
    setLivePlayersCount(22 + Math.floor(Math.random() * 19));

    let rafId = 0;

    const getEffectiveRoundBalance = (): number => {
      const roundActiveStake = slotsRef.current.reduce(
        (sum, s) => sum + (s.activeBetAmount ?? 0),
        0
      );
      return Math.round((balanceRef.current + roundActiveStake) * 100) / 100;
    };

    const step = (now: number) => {
      const currentPhase = phaseRef.current;

      if (currentPhase === 'WAITING') {
        const elapsedWait = (now - countdownStartRef.current) / 1000;
        const elapsedWaitMs = elapsedWait * 1000;
        const remaining = Math.max(0, COUNTDOWN_SECONDS - elapsedWait);
        setCountdownRemaining(remaining);

        // Reveal staggered simulated players joining during waiting phase
        const readyRoster = simRosterRef.current.filter((p) => elapsedWaitMs >= p.joinDelayMs);
        if (readyRoster.length !== simRevealedCountRef.current) {
          simRevealedCountRef.current = readyRoster.length;
          setLiveFeed((prev) => {
            const pastRounds = prev.filter((item) => item.roundId !== roundIdRef.current);
            return [...readyRoster, ...pastRounds].slice(0, 14);
          });
        }

        if (remaining <= 0) {
          // Reveal all remaining simulated players for takeoff
          if (simRevealedCountRef.current < simRosterRef.current.length) {
            simRevealedCountRef.current = simRosterRef.current.length;
            setLiveFeed((prev) => {
              const pastRounds = prev.filter((item) => item.roundId !== roundIdRef.current);
              return [...simRosterRef.current, ...pastRounds].slice(0, 14);
            });
          }

          const nextCrash = generateCrashPoint(getEffectiveRoundBalance());
          crashPointRef.current = nextCrash;
          flightStartRef.current = now;
          displayedMultiplierRef.current = 1.0;
          phaseRef.current = 'FLYING';

          setPhase('FLYING');
          setCrashPoint(null);
          setMultiplier(1.0);
          setRawMultiplier(1.0);
          setElapsedSeconds(0);

          const hasAnyActive = slotsRef.current.some((s) => s.activeBetAmount !== null);
          setStatusMessage(
            hasAnyActive
              ? 'Aviator airborne — hit Cash Out before it flies away!'
              : 'Flight in progress. Queue a bet for the next round.'
          );
          soundEngine.playTakeoff();
        }
      } else if (currentPhase === 'FLYING') {
        const elapsed = Math.max(0, (now - flightStartRef.current) / 1000);
        const rawM = rawMultiplierAtElapsed(elapsed);
        if (crashPointRef.current === null) {
          crashPointRef.current = generateCrashPoint(getEffectiveRoundBalance());
        }
        const targetCrash = crashPointRef.current;
        const displayM = Math.min(targetCrash, multiplierAtElapsed(elapsed));

        // Deterministic Auto Cash-Out check for both bet slots
        for (const slot of slotsRef.current) {
          const autoTarget = Math.floor((Number.parseFloat(slot.autoCashOutInput) || 2.0) * 100) / 100;
          if (
            slot.activeBetAmount !== null &&
            slot.cashedOutAt === null &&
            slot.autoCashOutEnabled &&
            autoTarget >= 1.05 &&
            autoTarget <= targetCrash &&
            rawM >= autoTarget &&
            targetCrash > 1.0
          ) {
            executeCashOut(slot.id, autoTarget);
          }
        }

        // Simulate live players cashing out as the multiplier climbs
        let simChanged = false;
        const updatedRoster = simRosterRef.current.map((p) => {
          if (
            p.status === 'betting' &&
            targetCrash > 1.0 &&
            p.targetMult <= targetCrash &&
            rawM >= p.targetMult
          ) {
            simChanged = true;
            return {
              ...p,
              status: 'won' as const,
              cashOutMult: p.targetMult,
              payoutMB: Math.floor(p.stakeMB * p.targetMult * 100) / 100,
            };
          }
          return p;
        });
        if (simChanged) {
          simRosterRef.current = updatedRoster;
          setLiveFeed((prev) => {
            const pastRounds = prev.filter((item) => item.roundId !== roundIdRef.current);
            const sortedCurrent = [...updatedRoster].sort((a, b) => {
              if (a.status === 'won' && b.status !== 'won') return -1;
              if (b.status === 'won' && a.status !== 'won') return 1;
              return 0;
            });
            return [...sortedCurrent, ...pastRounds].slice(0, 14);
          });
        }

        // Stop plane animation & display exact crash multiplier M when C(t) reaches M
        if (rawM >= targetCrash || targetCrash <= 1.0) {
          const exactCrashElapsed = elapsedForMultiplier(targetCrash);
          phaseRef.current = 'CRASHED';
          crashTimeRef.current = now;
          displayedMultiplierRef.current = targetCrash;

          // Mark uncashed simulated bets as lost on crash
          const settledSim = simRosterRef.current.map((p) =>
            p.status === 'betting' ? { ...p, status: 'lost' as const } : p
          );
          simRosterRef.current = settledSim;
          setLiveFeed((prev) => {
            const pastRounds = prev.filter((item) => item.roundId !== roundIdRef.current);
            return [...settledSim, ...pastRounds].slice(0, 14);
          });

          setPhase('CRASHED');
          setElapsedSeconds(exactCrashElapsed);
          setCrashPoint(targetCrash);
          setMultiplier(targetCrash);
          setRawMultiplier(targetCrash);
          soundEngine.playCrash();

          const finishedRoundId = roundIdRef.current;
          setHistory((prev) => [
            { id: finishedRoundId, crashPoint: targetCrash, timestamp: Date.now() },
            ...prev.slice(0, 24),
          ]);

          const lostEntries: PlayerBetRecord[] = [];
          for (const slot of slotsRef.current) {
            if (slot.activeBetAmount !== null && slot.cashedOutAt === null) {
              lostEntries.push({
                roundId: finishedRoundId,
                betAmount: slot.activeBetAmount,
                cashOutMultiplier: null,
                crashPoint: targetCrash,
                payout: 0,
                profit: -slot.activeBetAmount,
                status: 'lost',
                timestamp: Date.now() + slot.id,
              });
            }
          }

          if (lostEntries.length > 0) {
            const totalLost = lostEntries.reduce((sum, e) => sum + e.betAmount, 0);
            setStatusMessage(
              `Plane flew away at ${formatMultiplier(targetCrash)}. Stake of ${formatDataMB(totalLost)} lost.`
            );
            setLedger((prev) => [...lostEntries, ...prev].slice(0, 30));
          } else {
            const anyWon = slotsRef.current.some((s) => s.cashedOutAt !== null);
            if (!anyWon) {
              setStatusMessage(`Round #${finishedRoundId} flew away at ${formatMultiplier(targetCrash)}.`);
            }
          }
        } else {
          displayedMultiplierRef.current = displayM;
          setElapsedSeconds(elapsed);
          setRawMultiplier(rawM);
          setMultiplier(displayM);
        }
      } else if (currentPhase === 'CRASHED') {
        if (now - crashTimeRef.current >= CRASH_HOLD_MS) {
          const nextId = roundIdRef.current + 1;
          roundIdRef.current = nextId;
          crashPointRef.current = null;
          countdownStartRef.current = now;
          phaseRef.current = 'WAITING';

          // Seed next round simulated players
          const nextSimRoster = buildSimulatedRoster(nextId);
          simRosterRef.current = nextSimRoster;
          const nextImmediate = nextSimRoster.filter((p) => p.joinDelayMs === 0).length;
          simRevealedCountRef.current = nextImmediate;
          setLivePlayersCount(20 + Math.floor(Math.random() * 24));
          setLiveFeed((prev) => [...nextSimRoster.slice(0, nextImmediate), ...prev].slice(0, 14));

          // Promote queued bets & trigger Auto Bet if enabled and balance allows
          let availableBal = balanceRef.current;
          const promotedSlots = slotsRef.current.map((slot) => {
            let nextActive = slot.queuedBetAmount;
            if (nextActive === null && slot.autoBetEnabled) {
              const autoStake = Math.floor((Number.parseFloat(slot.betInput) || 0) * 100) / 100;
              if (autoStake > 0 && autoStake <= availableBal) {
                availableBal = Math.round((availableBal - autoStake) * 100) / 100;
                nextActive = autoStake;
              }
            }
            return {
              ...slot,
              activeBetAmount: nextActive,
              queuedBetAmount: null,
              cashedOutAt: null,
              cashedOutPayout: null,
            };
          }) as [BetSlotState, BetSlotState];

          if (availableBal !== balanceRef.current) {
            balanceRef.current = availableBal;
            setBalance(availableBal);
          }

          slotsRef.current = promotedSlots;
          setSlots(promotedSlots);
          setRoundId(nextId);
          setPhase('WAITING');
          setMultiplier(1.0);
          setRawMultiplier(1.0);
          setElapsedSeconds(0);
          setCrashPoint(null);
          setCountdownRemaining(COUNTDOWN_SECONDS);

          const totalStaked = promotedSlots.reduce((sum, s) => sum + (s.activeBetAmount ?? 0), 0);
          if (totalStaked > 0) {
            setStatusMessage(`${formatDataMB(totalStaked)} active for Round #${nextId}.`);
          } else {
            setStatusMessage('Place your MB bet before takeoff.');
          }
        }
      }

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [currentUserId, gameEnabled, executeCashOut]);

  const handlePlaceOrQueueBet = useCallback((slotId: 1 | 2) => {
    const slot = slotsRef.current[slotId - 1];
    const isWaiting = phaseRef.current === 'WAITING';
    if (isWaiting && slot.activeBetAmount !== null) return;
    if (!isWaiting && slot.queuedBetAmount !== null) return;

    const parsed = Math.floor((Number.parseFloat(slot.betInput) || 0) * 100) / 100;
    if (parsed <= 0 || parsed > balanceRef.current) {
      setStatusMessage('Enter a valid MB bet within your available data balance.');
      return;
    }

    soundEngine.playBetClick();
    const nextBalance = Math.round((balanceRef.current - parsed) * 100) / 100;
    balanceRef.current = nextBalance;
    setBalance(nextBalance);

    if (isWaiting) {
      updateSlot(slotId, { activeBetAmount: parsed });
      setStatusMessage(`Bet ${slotId} placed: ${formatDataMB(parsed)} for Round #${roundIdRef.current}.`);
    } else {
      updateSlot(slotId, { queuedBetAmount: parsed });
      setStatusMessage(`Bet ${slotId} queued (${formatDataMB(parsed)}) for Round #${roundIdRef.current + 1}.`);
    }
  }, [updateSlot]);

  const handleCancelBet = useCallback((slotId: 1 | 2) => {
    const slot = slotsRef.current[slotId - 1];
    soundEngine.playBetClick();
    if (phaseRef.current === 'WAITING' && slot.activeBetAmount !== null) {
      const refund = slot.activeBetAmount;
      updateSlot(slotId, { activeBetAmount: null });
      const nextBalance = Math.round((balanceRef.current + refund) * 100) / 100;
      balanceRef.current = nextBalance;
      setBalance(nextBalance);
      setStatusMessage(`Bet ${slotId} canceled — ${formatDataMB(refund)} refunded.`);
    } else if (phaseRef.current !== 'WAITING' && slot.queuedBetAmount !== null) {
      const refund = slot.queuedBetAmount;
      updateSlot(slotId, { queuedBetAmount: null });
      const nextBalance = Math.round((balanceRef.current + refund) * 100) / 100;
      balanceRef.current = nextBalance;
      setBalance(nextBalance);
      setStatusMessage(`Next-round Bet ${slotId} canceled — ${formatDataMB(refund)} refunded.`);
    }
  }, [updateSlot]);

  const handleManualCashOut = useCallback((slotId: 1 | 2) => {
    if (phaseRef.current !== 'FLYING') return;
    const slot = slotsRef.current[slotId - 1];
    if (slot.activeBetAmount === null || slot.cashedOutAt !== null) return;
    const targetCrash = crashPointRef.current;
    if (targetCrash === null || targetCrash <= 1.0) return;

    const liveElapsed = Math.max(0, (performance.now() - flightStartRef.current) / 1000);
    if (rawMultiplierAtElapsed(liveElapsed) >= targetCrash) return;

    const currentMult = Math.min(targetCrash, Math.max(1.0, displayedMultiplierRef.current));
    executeCashOut(slotId, currentMult);
  }, [executeCashOut]);

  // Spacebar shortcut for Bet Panel 1
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!currentUserId || !gameEnabled) return;
      if (
        e.code !== 'Space' ||
        menuOpen ||
        depositModalOpen ||
        withdrawModalOpen ||
        adminModalOpen ||
        registeredCredentials !== null ||
        celebrationAddedMB !== null
      ) {
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();

      const slot1 = slotsRef.current[0];
      if (phaseRef.current === 'FLYING' && slot1.activeBetAmount !== null && slot1.cashedOutAt === null) {
        handleManualCashOut(1);
      } else if (phaseRef.current === 'WAITING' && slot1.activeBetAmount === null) {
        handlePlaceOrQueueBet(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentUserId,
    gameEnabled,
    menuOpen,
    depositModalOpen,
    withdrawModalOpen,
    adminModalOpen,
    registeredCredentials,
    celebrationAddedMB,
    handleManualCashOut,
    handlePlaceOrQueueBet,
  ]);

  const handleToggleMusic = () => {
    const next = !musicEnabled;
    setMusicEnabled(next);
    soundEngine.setMusicEnabled(next);
  };

  const handleSelectMusicTrack = (track: MusicTrackId) => {
    setMusicTrack(track);
    soundEngine.setMusicTrack(track);
    if (!musicEnabled) {
      setMusicEnabled(true);
      soundEngine.setMusicEnabled(true);
    }
  };

  const handleChangeMusicVolume = (vol: number) => {
    setMusicVolume(vol);
    soundEngine.setMusicVolume(vol);
  };

  const handleToggleSfx = () => {
    const next = !sfxEnabled;
    setSfxEnabled(next);
    soundEngine.setSfxEnabled(next);
  };

  const handleLogoTap = useCallback(() => {
    const now = Date.now();
    const recent = logoTapTimestampsRef.current.filter((t) => now - t <= 2500);
    recent.push(now);
    if (recent.length >= 5) {
      logoTapTimestampsRef.current = [];
      setAdminModalOpen(true);
    } else {
      logoTapTimestampsRef.current = recent;
    }
  }, []);

  const handleRegisterUser = (
    emailRaw: string,
    passwordRaw: string,
    phoneRaw: string
  ): { ok: boolean; error?: string; info?: string } => {
    const email = emailRaw.trim().toLowerCase();
    const phone = phoneRaw.trim();
    const password = passwordRaw;

    const validation = validateRegistrationFields(email, phone);
    if (!validation.emailValid || !validation.phoneValid) {
      return { ok: false, error: 'Please enter a valid email and phone number' };
    }
    if (password.length < 4) {
      return { ok: false, error: 'Password must be at least 4 characters.' };
    }

    const normPhone = normalizePhone(phone);
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, error: 'An account with this email already exists. Please log in.' };
    }
    if (users.some((u) => normalizePhone(u.phoneNumber) === normPhone)) {
      return { ok: false, error: 'An account with this phone number already exists. Please log in.' };
    }

    let uniqueId = `AV-${Math.floor(1000 + Math.random() * 9000)}`;
    const existingIds = new Set(users.map((u) => u.uniqueId));
    while (existingIds.has(uniqueId)) {
      uniqueId = `AV-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const newUser: AviatorUser = {
      uniqueId,
      email,
      phoneNumber: phone,
      password,
      balanceMB: INITIAL_BALANCE,
      createdAt: Date.now(),
    };

    setUsers((prev) => [newUser, ...prev]);
    setRegisteredCredentials({
      uniqueId,
      password,
      email,
      phoneNumber: phone,
      maintenanceActive: !gameEnabled,
    });

    if (!gameEnabled) {
      return {
        ok: true,
        info: `Account created! Your Unique ID is ${uniqueId}. Game is currently under maintenance — please check back later to log in.`,
      };
    }

    setCurrentUserId(uniqueId);
    balanceRef.current = INITIAL_BALANCE;
    setBalance(INITIAL_BALANCE);
    setStatusMessage(`Welcome! Assigned Unique ID ${uniqueId} with ${formatDataMB(INITIAL_BALANCE)}.`);
    return { ok: true };
  };

  const handleLoginUser = (identifierRaw: string, passwordRaw: string): { ok: boolean; error?: string } => {
    if (!gameEnabled) {
      return {
        ok: false,
        error: 'Under Maintenance - The game is temporarily closed. Please check back later.',
      };
    }

    const cleanId = identifierRaw.trim().toLowerCase();
    const normPhone = normalizePhone(identifierRaw);
    const found = users.find(
      (u) =>
        u.uniqueId.toLowerCase() === cleanId ||
        u.email.toLowerCase() === cleanId ||
        normalizePhone(u.phoneNumber) === normPhone
    );

    if (!found || found.password !== passwordRaw) {
      return { ok: false, error: 'Invalid Unique ID / Email / Phone or Password.' };
    }

    setCurrentUserId(found.uniqueId);
    balanceRef.current = found.balanceMB;
    setBalance(found.balanceMB);
    setLedger([]);
    setSlots([
      createInitialSlot(1, '100', '2.00'),
      createInitialSlot(2, '50', '3.00'),
    ]);
    setStatusMessage(`Signed in as ${found.uniqueId} (${formatDataMB(found.balanceMB)}).`);
    return { ok: true };
  };

  const closeMenu = useCallback(() => setMenuOpen(false), []);
  const closeDepositModal = useCallback(() => setDepositModalOpen(false), []);
  const closeWithdrawModal = useCallback(() => setWithdrawModalOpen(false), []);
  const closeAdminModal = useCallback(() => setAdminModalOpen(false), []);

  const handleSignOut = useCallback(() => {
    phaseRef.current = 'WAITING';
    crashPointRef.current = null;
    balanceRef.current = 0;
    setBalance(0);
    setCurrentUserId(null);
    setMenuOpen(false);
    setDepositModalOpen(false);
    setWithdrawModalOpen(false);
    setLedger([]);
    setSlots([
      createInitialSlot(1, '100', '2.00'),
      createInitialSlot(2, '50', '3.00'),
    ]);
  }, []);

  const handleToggleGameEnabled = useCallback(
    (nextEnabled: boolean) => {
      setGameEnabled(nextEnabled);
      if (!nextEnabled) {
        handleSignOut();
      }
    },
    [handleSignOut]
  );

  const handleAdjustUserBalance = (
    identifierRaw: string,
    deltaMB: number,
    note: string
  ): { ok: boolean; message: string } => {
    const clean = identifierRaw.trim().toLowerCase();
    const normPhone = normalizePhone(identifierRaw);
    const target = users.find(
      (u) => u.uniqueId.toLowerCase() === clean || normalizePhone(u.phoneNumber) === normPhone
    );

    if (!target) {
      return { ok: false, message: `No user found matching "${identifierRaw}".` };
    }

    const nextMB = Math.max(0, Math.round((target.balanceMB + deltaMB) * 100) / 100);
    setUsers((prev) =>
      prev.map((u) => (u.uniqueId === target.uniqueId ? { ...u, balanceMB: nextMB } : u))
    );

    if (currentUserId === target.uniqueId) {
      balanceRef.current = nextMB;
      setBalance(nextMB);
      setStatusMessage(
        `Wallet updated by admin (${deltaMB >= 0 ? '+' : '-'}${formatDataMB(Math.abs(deltaMB))}) — New balance: ${formatDataMB(nextMB)}.`
      );
      if (deltaMB > 0) {
        soundEngine.playValidationSuccess();
        setCelebrationAddedMB(deltaMB);
      }
    }

    return {
      ok: true,
      message: `${target.uniqueId} (${target.phoneNumber}) ${deltaMB >= 0 ? 'credited' : 'deducted'} ${formatDataMB(Math.abs(deltaMB))}. New balance: ${formatDataMB(nextMB)}${note ? ` · ${note}` : ''}`,
    };
  };

  const handleAdminAddUser = (
    emailRaw: string,
    phoneRaw: string,
    passwordRaw: string,
    initialMB: number
  ): { ok: boolean; message: string; uniqueId?: string } => {
    const email = emailRaw.trim().toLowerCase();
    const phone = phoneRaw.trim();
    if (!isValidEmailStrict(email) || !isValidPhoneStrict(phone)) {
      return { ok: false, message: 'Please enter a valid email and phone number' };
    }
    if (passwordRaw.length < 4) {
      return { ok: false, message: 'Password must be at least 4 characters.' };
    }
    const normPhone = normalizePhone(phone);
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return { ok: false, message: 'A user with this email already exists.' };
    }
    if (users.some((u) => normalizePhone(u.phoneNumber) === normPhone)) {
      return { ok: false, message: 'A user with this phone number already exists.' };
    }

    let uniqueId = `AV-${Math.floor(1000 + Math.random() * 9000)}`;
    const existingIds = new Set(users.map((u) => u.uniqueId));
    while (existingIds.has(uniqueId)) {
      uniqueId = `AV-${Math.floor(1000 + Math.random() * 9000)}`;
    }

    const created: AviatorUser = {
      uniqueId,
      email,
      phoneNumber: phone,
      password: passwordRaw,
      balanceMB: Math.max(0, initialMB),
      createdAt: Date.now(),
    };
    setUsers((prev) => [created, ...prev]);
    return {
      ok: true,
      uniqueId,
      message: `Created user ${uniqueId} (${email}) with ${formatDataMB(created.balanceMB)}.`,
    };
  };

  const handleAdminUpdateUser = (
    uniqueId: string,
    updates: { email: string; phoneNumber: string; password: string; balanceMB: number }
  ): { ok: boolean; message: string } => {
    const target = users.find((u) => u.uniqueId === uniqueId);
    if (!target) return { ok: false, message: `User ${uniqueId} not found.` };

    const cleanEmail = updates.email.trim().toLowerCase();
    const cleanPhone = updates.phoneNumber.trim();
    if (!isValidEmailStrict(cleanEmail) || !isValidPhoneStrict(cleanPhone)) {
      return { ok: false, message: 'Please enter a valid email and phone number' };
    }
    if (updates.password.length < 4) {
      return { ok: false, message: 'Password must be at least 4 characters.' };
    }
    if (users.some((u) => u.uniqueId !== uniqueId && u.email.toLowerCase() === cleanEmail)) {
      return { ok: false, message: 'Another user already uses this email.' };
    }
    const normPhone = normalizePhone(cleanPhone);
    if (users.some((u) => u.uniqueId !== uniqueId && normalizePhone(u.phoneNumber) === normPhone)) {
      return { ok: false, message: 'Another user already uses this phone number.' };
    }

    const nextMB = Math.max(0, Math.round(updates.balanceMB * 100) / 100);
    const addedDelta = Math.round((nextMB - target.balanceMB) * 100) / 100;

    setUsers((prev) =>
      prev.map((u) =>
        u.uniqueId === uniqueId
          ? { ...u, email: cleanEmail, phoneNumber: cleanPhone, password: updates.password, balanceMB: nextMB }
          : u
      )
    );

    if (currentUserId === uniqueId) {
      balanceRef.current = nextMB;
      setBalance(nextMB);
      if (addedDelta > 0) {
        soundEngine.playValidationSuccess();
        setCelebrationAddedMB(addedDelta);
      }
    }

    return { ok: true, message: `Updated profile for ${uniqueId} (${formatDataMB(nextMB)}).` };
  };

  const handleAdminDeleteUser = (uniqueId: string): { ok: boolean; message: string } => {
    const target = users.find((u) => u.uniqueId === uniqueId);
    if (!target) return { ok: false, message: `User ${uniqueId} not found.` };
    setUsers((prev) => prev.filter((u) => u.uniqueId !== uniqueId));
    if (currentUserId === uniqueId) {
      handleSignOut();
    }
    return { ok: true, message: `Deleted user profile ${uniqueId}.` };
  };

  const dismissCelebration = useCallback(() => setCelebrationAddedMB(null), []);

  const totalActiveBet = slots.reduce((sum, s) => sum + (s.activeBetAmount ?? 0), 0);
  const totalCashedOutPayout = slots.reduce((sum, s) => sum + (s.cashedOutPayout ?? 0), 0);
  const highestCashOutMult = slots.reduce<number | null>(
    (best, s) => (s.cashedOutAt !== null && (best === null || s.cashedOutAt > best) ? s.cashedOutAt : best),
    null
  );
  const hasUncashedBet = slots.some((s) => s.activeBetAmount !== null && s.cashedOutAt === null);

  const autoGuides = slots
    .filter((s) => s.autoCashOutEnabled)
    .map((s) => Number.parseFloat(s.autoCashOutInput) || 2.0)
    .filter((n) => n >= 1.05);
  const autoCashOutGuide = autoGuides.length > 0 ? Math.min(...autoGuides) : null;

  if (!currentUser || !gameEnabled) {
    return (
      <>
        <AuthScreen
          gameEnabled={gameEnabled}
          onRegister={handleRegisterUser}
          onLogin={handleLoginUser}
          onLogoTap={handleLogoTap}
        />
        <RegistrationAlertModal
          credentials={registeredCredentials}
          onDismiss={() => setRegisteredCredentials(null)}
        />
        <SecretAdminModal
          isOpen={adminModalOpen}
          gameEnabled={gameEnabled}
          currentUserId={currentUserId}
          users={users}
          crashHistory={history}
          deposits={deposits}
          withdrawals={withdrawals}
          onClose={closeAdminModal}
          onToggleGameEnabled={handleToggleGameEnabled}
          onAdjustUserBalance={handleAdjustUserBalance}
          onAddUser={handleAdminAddUser}
          onUpdateUser={handleAdminUpdateUser}
          onDeleteUser={handleAdminDeleteUser}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#090C12] text-slate-100 flex flex-col">
      {/* Compact Sticky Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-[#0D1119]/95 backdrop-blur-md border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto h-full px-3 sm:px-6 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLogoTap}
              className="font-display text-lg sm:text-xl font-extrabold tracking-tight text-white whitespace-nowrap select-none cursor-pointer touch-manipulation bg-transparent border-0 p-0"
            >
              AVIA<span className="text-rose-500">-TOR</span>
            </button>
          </div>

          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            <div className="flex items-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-lg bg-[#141A26] border border-white/[0.08]">
              <span className="font-mono text-[11px] sm:text-xs font-bold text-rose-300 whitespace-nowrap">
                {currentUser.uniqueId}
              </span>
              <span className="text-slate-600" aria-hidden="true">|</span>
              <span className="font-mono text-xs sm:text-sm md:text-base font-bold tabular-nums text-emerald-400 whitespace-nowrap">
                {formatDataMB(balance)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setDepositModalOpen(true)}
              title="Manual Data Deposit (MB)"
              className="min-h-[38px] px-2 sm:px-2.5 flex items-center gap-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-200 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowDownLeft className="w-3.5 h-3.5 text-rose-400" aria-hidden="true" />
              <span>Deposit</span>
            </button>

            <button
              type="button"
              onClick={() => setWithdrawModalOpen(true)}
              title="Manual Data Withdrawal (MB)"
              className="min-h-[38px] px-2 sm:px-2.5 flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-200 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowUpRight className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">Withdraw</span>
            </button>

            <a
              href="https://wa.me/94784374948"
              target="_blank"
              rel="noopener noreferrer"
              title="Agent WhatsApp Number (+94 78 437 4948)"
              className="min-h-[38px] px-2 sm:px-2.5 flex items-center gap-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-400/50 text-emerald-200 hover:text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
              <span className="hidden sm:inline">Agent WhatsApp</span>
            </a>

            <button
              type="button"
              onClick={handleToggleMusic}
              aria-label={musicEnabled ? 'Mute background music' : 'Unmute background music'}
              title={musicEnabled ? 'Music: ON (tap to mute)' : 'Music: MUTED (tap to unmute)'}
              className={`min-h-[38px] px-2 sm:px-2.5 flex items-center gap-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                musicEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#141A26] hover:bg-[#1C2434] border-white/[0.08] text-slate-300 hover:text-white'
              }`}
            >
              {musicEnabled ? (
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden lg:inline">{musicEnabled ? 'Music On' : 'Muted'}</span>
            </button>

            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open rules and audio menu"
              className="min-h-[38px] px-2 sm:px-3 flex items-center gap-1.5 rounded-lg bg-[#19202E] hover:bg-[#232C3F] border border-white/[0.1] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Menu className="w-4 h-4 text-rose-400" aria-hidden="true" />
              <span className="hidden sm:inline">Menu</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Responsive Arena */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3 sm:px-6 py-3 sm:py-5 flex flex-col gap-3 sm:gap-4">
        {/* Horizontal Scrolling History Bar */}
        <HistoryBar history={history} />

        {/* Primary Game Grid: Flight Deck + Dual Betting Console + Session Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4 items-start">
          <div className="lg:col-span-8 flex flex-col gap-3 sm:gap-4">
            <FlightCanvas
              phase={phase}
              multiplier={multiplier}
              rawMultiplier={rawMultiplier}
              elapsedSeconds={elapsedSeconds}
              countdownRemaining={countdownRemaining}
              countdownTotal={COUNTDOWN_SECONDS}
              crashPoint={crashPoint}
              roundId={roundId}
              totalActiveBet={totalActiveBet}
              totalCashedOutPayout={totalCashedOutPayout}
              highestCashOutMult={highestCashOutMult}
              hasUncashedBet={hasUncashedBet}
              autoCashOutGuide={autoCashOutGuide}
              animationsEnabled={animationsEnabled}
            />

            <BettingPanel
              slots={slots}
              phase={phase}
              balance={balance}
              currentMultiplier={multiplier}
              statusMessage={statusMessage}
              onUpdateSlot={updateSlot}
              onPlaceOrQueueBet={handlePlaceOrQueueBet}
              onCancelBet={handleCancelBet}
              onCashOut={handleManualCashOut}
            />
          </div>

          <div className="lg:col-span-4 flex flex-col gap-3 sm:gap-4">
            <LiveActivityTicker entries={liveFeed} activePlayersCount={livePlayersCount} />
            <RoundLedger records={ledger} />
            <WalletRequests
              deposits={deposits}
              withdrawals={withdrawals}
              onOpenDeposit={() => setDepositModalOpen(true)}
              onOpenWithdraw={() => setWithdrawModalOpen(true)}
            />
          </div>
        </div>
      </main>

      <GameMenu
        isOpen={menuOpen}
        user={currentUser}
        balanceMB={balance}
        onClose={closeMenu}
        musicEnabled={musicEnabled}
        onToggleMusic={handleToggleMusic}
        musicTrack={musicTrack}
        onSelectMusicTrack={handleSelectMusicTrack}
        musicVolume={musicVolume}
        onChangeMusicVolume={handleChangeMusicVolume}
        sfxEnabled={sfxEnabled}
        onToggleSfx={handleToggleSfx}
        animationsEnabled={animationsEnabled}
        onToggleAnimations={() => setAnimationsEnabled((prev) => !prev)}
        onSignOut={handleSignOut}
      />

      <DepositModal
        isOpen={depositModalOpen}
        fixedReference={fixedReference}
        defaultUniqueId={currentUser.uniqueId}
        onClose={closeDepositModal}
      />

      <WithdrawModal
        isOpen={withdrawModalOpen}
        balanceMB={balance}
        onClose={closeWithdrawModal}
      />

      <SecretAdminModal
        isOpen={adminModalOpen}
        gameEnabled={gameEnabled}
        currentUserId={currentUserId}
        users={users}
        crashHistory={history}
        deposits={deposits}
        withdrawals={withdrawals}
        onClose={closeAdminModal}
        onToggleGameEnabled={handleToggleGameEnabled}
        onAdjustUserBalance={handleAdjustUserBalance}
        onAddUser={handleAdminAddUser}
        onUpdateUser={handleAdminUpdateUser}
        onDeleteUser={handleAdminDeleteUser}
      />

      <RegistrationAlertModal
        credentials={registeredCredentials}
        onDismiss={() => setRegisteredCredentials(null)}
      />

      <CelebrationOverlay addedMB={celebrationAddedMB} onDismiss={dismissCelebration} />
    </div>
  );
}

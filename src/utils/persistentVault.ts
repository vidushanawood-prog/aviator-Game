import type { AviatorUser } from '../components/AuthScreen';
import type { DepositSubmission } from '../components/DepositModal';
import type { WithdrawalSubmission } from '../components/WithdrawModal';
import type { CrashRoundRecord } from './crashMath';

// Module-private encryption & MAC seeds (never exposed on window)
const VAULT_PRIVATE_SEED = 'AVX#9f42!VidushaLock$784374948';
const CIPHER_SALT = 'AvX9x#Cipher!2026$VidushaVault';
const IDB_NAME = 'aviatorx_perm_vault_v1';
const IDB_STORE = 'kv';
const STORAGE_KEY_SIGS = 'aviatorx_vault_sigs_v1';
const STORAGE_KEY_SEALED_MARK = 'aviatorx_vault_sealed_v2';

export interface PersistentVaultPayload {
  users: AviatorUser[];
  sigs: Record<string, string>;
  verifiedBalances: Record<string, number>;
  history: CrashRoundRecord[];
  deposits: DepositSubmission[];
  withdrawals: WithdrawalSubmission[];
  gameEnabled: boolean;
  updatedAt: number;
}

function fnvMix64(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= (c + i * 31) & 0xffff;
    h2 = Math.imul(h2, 0x85ebca6b);
    h2 ^= h2 >>> 13;
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}-${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

function computeMac128(data: string): string {
  const a = fnvMix64(`${CIPHER_SALT}|A|${data}`);
  const b = fnvMix64(`${VAULT_PRIVATE_SEED}|B|${data}|${data.length}`);
  return `${a}${b}`.replace(/-/g, '');
}

function deriveKeyByte(iv: string, index: number): number {
  let s = 0x517cc1b7 ^ (index * 0x9e3779b1);
  for (let i = 0; i < CIPHER_SALT.length; i++) {
    s = Math.imul(s ^ CIPHER_SALT.charCodeAt(i), 0x85ebca6b);
    s ^= s >>> 13;
  }
  for (let i = 0; i < iv.length; i++) {
    s = Math.imul(s ^ iv.charCodeAt(i) ^ (index & 0xff), 0xc2b2ae35);
    s ^= s >>> 15;
  }
  s = Math.imul(s ^ (index >>> 8), 0x27d4eb2f);
  return (s >>> 16) & 0xff;
}

function randomHexIv(bytes = 8): string {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function sealEncryptedPayload<T>(data: T): string {
  const json = JSON.stringify(data);
  const encoder = new TextEncoder();
  const plainBytes = encoder.encode(json);
  const iv = randomHexIv(8);
  const cipherBytes = new Uint8Array(plainBytes.length);
  for (let i = 0; i < plainBytes.length; i++) {
    const kb = deriveKeyByte(iv, i);
    cipherBytes[i] = (plainBytes[i] ^ kb ^ ((i * 13) & 0xff)) & 0xff;
  }
  const ct = bytesToBase64(cipherBytes);
  const mac = computeMac128(`${iv}.${ct}`);
  return `AVX2.${iv}.${ct}.${mac}`;
}

export function unsealEncryptedPayload<T>(
  raw: string | null
): { ok: boolean; data: T | null; tampered: boolean; legacy: boolean } {
  if (!raw) return { ok: true, data: null, tampered: false, legacy: false };
  const trimmed = raw.trim();
  if (trimmed.startsWith('AVX2.')) {
    const parts = trimmed.split('.');
    if (parts.length !== 4) {
      return { ok: false, data: null, tampered: false, legacy: false };
    }
    const [, iv, ct, mac] = parts;
    const expectedMac = computeMac128(`${iv}.${ct}`);
    if (mac !== expectedMac) {
      return { ok: false, data: null, tampered: false, legacy: false };
    }
    try {
      const cipherBytes = base64ToBytes(ct);
      const plainBytes = new Uint8Array(cipherBytes.length);
      for (let i = 0; i < cipherBytes.length; i++) {
        const kb = deriveKeyByte(iv, i);
        plainBytes[i] = (cipherBytes[i] ^ kb ^ ((i * 13) & 0xff)) & 0xff;
      }
      const json = new TextDecoder().decode(plainBytes);
      const parsed = JSON.parse(json) as T;
      return { ok: true, data: parsed, tampered: false, legacy: false };
    } catch {
      return { ok: false, data: null, tampered: false, legacy: false };
    }
  }

  try {
    const legacyParsed = JSON.parse(trimmed) as T;
    return { ok: true, data: legacyParsed, tampered: false, legacy: true };
  } catch {
    return { ok: false, data: null, tampered: false, legacy: false };
  }
}

const ADMIN_PASS_DIGEST = '47f3f71f364ff43aad6191f654e14ffe';

export function digest128(input: string): string {
  const s = String(input || '');
  let h1 = 0x811c9dc5 | 0;
  let h2 = 0x9e3779b9 | 0;
  let h3 = 0x85ebca6b | 0;
  let h4 = 0xc2b2ae35 | 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193);
    h2 = Math.imul(h2 ^ ((c + i * 31) & 0xffff), 0x85ebca6b);
    h3 = Math.imul(h3 ^ ((c * 131 + i) & 0xffff), 0xc2b2ae35);
    h4 = Math.imul(h4 ^ ((c ^ (i * 17)) & 0xffff), 0x27d4eb2f);
    h2 ^= h2 >>> 13;
    h4 ^= h4 >>> 15;
  }
  h1 ^= h3 >>> 11;
  h2 ^= h4 >>> 7;
  return (
    (h1 >>> 0).toString(16).padStart(8, '0') +
    (h2 >>> 0).toString(16).padStart(8, '0') +
    (h3 >>> 0).toString(16).padStart(8, '0') +
    (h4 >>> 0).toString(16).padStart(8, '0')
  );
}

export function verifyAdminPasscode(raw: string): boolean {
  return digest128(`AVX-ADM-2026|${String(raw || '')}|#V5621`) === ADMIN_PASS_DIGEST;
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    if (typeof document !== 'undefined') {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'true');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    }
  } catch {
    // Clipboard unavailable
  }
  return false;
}

export function isStorageSealed(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY_SEALED_MARK) === '1';
  } catch {
    return false;
  }
}

export function markStorageSealed(): void {
  try {
    localStorage.setItem(STORAGE_KEY_SEALED_MARK, '1');
  } catch {
    // Ignore storage errors
  }
}

export function signUserBalance(uniqueId: string, balanceMB: number, createdAt: number): string {
  const cleanBal = Math.max(0, Math.round(balanceMB * 100) / 100).toFixed(2);
  const payload = `${VAULT_PRIVATE_SEED}|${uniqueId}|${cleanBal}|${createdAt}`;
  return fnvMix64(payload);
}

export function buildSignedMap(users: AviatorUser[]): {
  sigs: Record<string, string>;
  verifiedBalances: Record<string, number>;
} {
  const sigs: Record<string, string> = {};
  const verifiedBalances: Record<string, number> = {};
  for (const u of users) {
    const cleanBal = Math.max(0, Math.round((Number(u.balanceMB) || 0) * 100) / 100);
    sigs[u.uniqueId] = signUserBalance(u.uniqueId, cleanBal, u.createdAt || 0);
    verifiedBalances[u.uniqueId] = cleanBal;
  }
  return { sigs, verifiedBalances };
}

export function loadStoredSignatures(): {
  sigs: Record<string, string>;
  verifiedBalances: Record<string, number>;
  tampered: boolean;
} {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SIGS);
    if (!raw) return { sigs: {}, verifiedBalances: {}, tampered: false };
    const unsealed = unsealEncryptedPayload<{
      sigs?: Record<string, string>;
      verifiedBalances?: Record<string, number>;
    }>(raw);
    if (unsealed.tampered || !unsealed.data) {
      return { sigs: {}, verifiedBalances: {}, tampered: unsealed.tampered };
    }
    return {
      sigs: unsealed.data.sigs && typeof unsealed.data.sigs === 'object' ? unsealed.data.sigs : {},
      verifiedBalances:
        unsealed.data.verifiedBalances && typeof unsealed.data.verifiedBalances === 'object'
          ? unsealed.data.verifiedBalances
          : {},
      tampered: false,
    };
  } catch {
    return { sigs: {}, verifiedBalances: {}, tampered: false };
  }
}

export function saveStoredSignatures(users: AviatorUser[]): {
  sigs: Record<string, string>;
  verifiedBalances: Record<string, number>;
} {
  const map = buildSignedMap(users);
  try {
    localStorage.setItem(STORAGE_KEY_SIGS, sealEncryptedPayload(map));
    markStorageSealed();
  } catch {
    // Ignore storage errors
  }
  return map;
}

export function verifyAndSanitizeUsers(
  rawUsers: AviatorUser[],
  _storedSigs?: Record<string, string>,
  _fallbackBalances?: Record<string, number>
): { users: AviatorUser[]; tamperedDetected: boolean } {
  const cleanUsers = rawUsers.map((u) => {
    const numericBal = Math.max(0, Math.round((Number(u.balanceMB) || 0) * 100) / 100);
    return { ...u, balanceMB: numericBal };
  });

  return { users: cleanUsers, tamperedDetected: false };
}

function openVaultDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined') {
        resolve(null);
        return;
      }
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function writeVaultToIndexedDB(payload: PersistentVaultPayload): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  const sealedEnvelope = sealEncryptedPayload(payload);
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      store.put(sealedEnvelope, 'vault_state');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function readVaultFromIndexedDB(): Promise<{
  payload: PersistentVaultPayload | null;
  tampered: boolean;
}> {
  const db = await openVaultDB();
  if (!db) return { payload: null, tampered: false };
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get('vault_state');
      req.onsuccess = () => {
        db.close();
        const result = req.result;
        if (!result) {
          resolve({ payload: null, tampered: false });
          return;
        }
        if (typeof result === 'string') {
          const unsealed = unsealEncryptedPayload<PersistentVaultPayload>(result);
          resolve({ payload: unsealed.data, tampered: false });
          return;
        }
        resolve({ payload: result as PersistentVaultPayload, tampered: false });
      };
      req.onerror = () => {
        db.close();
        resolve({ payload: null, tampered: false });
      };
    } catch {
      db.close();
      resolve({ payload: null, tampered: false });
    }
  });
}

/**
 * Prevents casual right-click inspection and DevTools shortcuts without halting gameplay.
 */
export function bindAntiTamperProtection(): () => void {
  const onContextMenu = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
    e.preventDefault();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const key = e.key.toUpperCase();
    const isInspectShortcut =
      key === 'F12' ||
      ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'I' || key === 'J' || key === 'C')) ||
      ((e.ctrlKey || e.metaKey) && key === 'U') ||
      (e.metaKey && e.altKey && (key === 'I' || key === 'J' || key === 'C'));

    if (isInspectShortcut) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  document.addEventListener('contextmenu', onContextMenu);
  window.addEventListener('keydown', onKeyDown, true);

  return () => {
    document.removeEventListener('contextmenu', onContextMenu);
    window.removeEventListener('keydown', onKeyDown, true);
  };
}

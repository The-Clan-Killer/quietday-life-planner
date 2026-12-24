import type { AppLockConfig, SoftHourState, ThemeId } from '../types/softhour';
import { STORAGE_KEY } from '../types/softhour';
import { decryptJsonPayload, encryptJsonPayload, isValidHex, LOCK_IV_HEX_LEN } from './lockCrypto';

const DB_NAME = 'quietday_planner_db';
const DB_VERSION = 1;
const STORE_NAME = 'planner_state';
const RECORD_KEY = 'primary';
const GUARD_KEY = 'lock_guard';
const LOCK_GUARD_STORAGE_KEY = 'quietday.lockguard.v1';
const BOOT_LOCK_STORAGE_KEY = 'quietday.bootlock.v1';

export interface StoredPlannerRecord {
  id: string;
  schemaVersion: number;
  updatedAt: number;
  state: SoftHourState;
}

export interface EncryptedPlannerRecord {
  id: string;
  schemaVersion: 4;
  updatedAt: number;
  encrypted: true;
  theme: ThemeId;
  appLock: AppLockConfig;
  iv: string;
  ciphertext: string;
}

export interface LockGuardState {
  failures: number;
  blockedUntil: number;
}

export interface BootLockHint {
  enabled: boolean;
  theme: ThemeId;
  hint: string;
}

export type LoadedPlannerEnvelope =
  | { kind: 'plain'; state: SoftHourState }
  | { kind: 'encrypted'; record: EncryptedPlannerRecord };

let dbPromise: Promise<IDBDatabase> | null = null;

function openPlannerDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error || new Error('Could not open QuietDay IndexedDB.'));
    };
  });
  return dbPromise;
}

function isEncryptedPlannerRecord(rec: unknown): rec is EncryptedPlannerRecord {
  if (!rec || typeof rec !== 'object') return false;
  const r = rec as Partial<EncryptedPlannerRecord>;
  return (
    r.encrypted === true &&
    typeof r.ciphertext === 'string' &&
    r.ciphertext.length > 0 &&
    isValidHex(r.iv, LOCK_IV_HEX_LEN, LOCK_IV_HEX_LEN) &&
    Boolean(r.appLock) &&
    typeof r.appLock === 'object'
  );
}

export async function loadPlannerEnvelopeFromIDB(): Promise<LoadedPlannerEnvelope | null> {
  try {
    const db = await openPlannerDb();
    return await new Promise<LoadedPlannerEnvelope | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        const rec = req.result;
        if (!rec || typeof rec !== 'object') {
          resolve(null);
          return;
        }
        if (isEncryptedPlannerRecord(rec)) {
          resolve({ kind: 'encrypted', record: rec });
          return;
        }
        const plain = rec as Partial<StoredPlannerRecord>;
        if (plain.state && typeof plain.state === 'object') {
          resolve({ kind: 'plain', state: plain.state });
          return;
        }
        resolve(null);
      };
      req.onerror = () => reject(req.error || new Error('Failed to read planner state.'));
    });
  } catch {
    return null;
  }
}

export async function decryptPlannerRecord(
  record: EncryptedPlannerRecord,
  key: CryptoKey
): Promise<SoftHourState> {
  return decryptJsonPayload<SoftHourState>(record.iv, record.ciphertext, key);
}

export async function savePlannerStateToIDB(
  state: SoftHourState,
  encryptionKey: CryptoKey | null = null
): Promise<boolean> {
  try {
    const db = await openPlannerDb();
    if (state.appLock?.enabled && encryptionKey) {
      const { iv, ciphertext } = await encryptJsonPayload(state, encryptionKey);
      const record: EncryptedPlannerRecord = {
        id: RECORD_KEY,
        schemaVersion: 4,
        updatedAt: Date.now(),
        encrypted: true,
        theme: state.theme,
        appLock: state.appLock,
        iv,
        ciphertext,
      };
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error('Failed to persist encrypted planner state.'));
      });
      clearLegacyLocalStorage();
      writeBootLockHint({
        enabled: true,
        theme: state.theme,
        hint: state.appLock.hint || '',
      });
      return true;
    }

    // Never overwrite an encrypted vault with plaintext if the key is missing while locked
    if (state.appLock?.enabled) {
      return false;
    }

    const record: StoredPlannerRecord = {
      id: RECORD_KEY,
      schemaVersion: 3,
      updatedAt: Date.now(),
      state,
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to persist planner state.'));
    });
    clearBootLockHint();
    return true;
  } catch {
    return false;
  }
}

export async function clearPlannerStateFromIDB(): Promise<void> {
  try {
    const db = await openPlannerDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(RECORD_KEY);
      tx.objectStore(STORE_NAME).delete(GUARD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear planner state.'));
    });
  } catch {
    // Ignore cleanup errors when clearing
  }
}

export function readBootLockHint(): BootLockHint | null {
  try {
    const raw = localStorage.getItem(BOOT_LOCK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BootLockHint>;
    if (parsed && parsed.enabled === true) {
      return {
        enabled: true,
        theme: parsed.theme || 'light',
        hint: typeof parsed.hint === 'string' ? parsed.hint : '',
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function writeBootLockHint(hint: BootLockHint): void {
  try {
    localStorage.setItem(BOOT_LOCK_STORAGE_KEY, JSON.stringify(hint));
  } catch {
    // Ignore storage quota errors
  }
}

export function clearBootLockHint(): void {
  try {
    localStorage.removeItem(BOOT_LOCK_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

function normalizeLockGuard(raw: unknown): LockGuardState {
  if (!raw || typeof raw !== 'object') return { failures: 0, blockedUntil: 0 };
  const r = raw as Partial<LockGuardState>;
  const failures =
    typeof r.failures === 'number' && Number.isFinite(r.failures) && r.failures >= 0
      ? Math.min(100, Math.trunc(r.failures))
      : 0;
  const blockedUntil =
    typeof r.blockedUntil === 'number' && Number.isFinite(r.blockedUntil) && r.blockedUntil >= 0
      ? Math.trunc(r.blockedUntil)
      : 0;
  return { failures, blockedUntil };
}

export function readLockGuardSync(): LockGuardState {
  try {
    const raw = localStorage.getItem(LOCK_GUARD_STORAGE_KEY);
    if (!raw) return { failures: 0, blockedUntil: 0 };
    return normalizeLockGuard(JSON.parse(raw));
  } catch {
    return { failures: 0, blockedUntil: 0 };
  }
}

export async function loadLockGuard(): Promise<LockGuardState> {
  const fromLs = readLockGuardSync();
  try {
    const db = await openPlannerDb();
    const fromIdb = await new Promise<LockGuardState>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(GUARD_KEY);
      req.onsuccess = () => resolve(normalizeLockGuard(req.result));
      req.onerror = () => resolve({ failures: 0, blockedUntil: 0 });
    });
    return {
      failures: Math.max(fromLs.failures, fromIdb.failures),
      blockedUntil: Math.max(fromLs.blockedUntil, fromIdb.blockedUntil),
    };
  } catch {
    return fromLs;
  }
}

export async function saveLockGuard(guard: LockGuardState): Promise<void> {
  const clean = normalizeLockGuard(guard);
  try {
    localStorage.setItem(LOCK_GUARD_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore localStorage failures
  }
  try {
    const db = await openPlannerDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({ id: GUARD_KEY, ...clean });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to save lock guard.'));
    });
  } catch {
    // Ignore IDB guard write failures
  }
}

export async function clearLockGuard(): Promise<void> {
  try {
    localStorage.removeItem(LOCK_GUARD_STORAGE_KEY);
  } catch {
    // Ignore
  }
  try {
    const db = await openPlannerDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(GUARD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear lock guard.'));
    });
  } catch {
    // Ignore
  }
}

/**
 * Safely reads any legacy localStorage snapshot for synchronous first paint
 * when App Lock is not enabled.
 */
export function readLegacyLocalStorage(): SoftHourState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SoftHourState) : null;
  } catch {
    return null;
  }
}

export function clearLegacyLocalStorage(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function writeLegacyLocalStorageFallback(state: SoftHourState): void {
  if (state.appLock?.enabled) {
    clearLegacyLocalStorage();
    return;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota exceeded when IndexedDB holds the primary copy
  }
}

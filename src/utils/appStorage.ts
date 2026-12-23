import type { SoftHourState } from '../types/softhour';
import { STORAGE_KEY } from '../types/softhour';

const DB_NAME = 'quietday_planner_db';
const DB_VERSION = 1;
const STORE_NAME = 'planner_state';
const RECORD_KEY = 'primary';

export interface StoredPlannerRecord {
  id: string;
  schemaVersion: number;
  updatedAt: number;
  state: SoftHourState;
}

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

export async function loadPlannerStateFromIDB(): Promise<SoftHourState | null> {
  try {
    const db = await openPlannerDb();
    return await new Promise<SoftHourState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(RECORD_KEY);
      req.onsuccess = () => {
        const rec = req.result as StoredPlannerRecord | undefined;
        resolve(rec?.state && typeof rec.state === 'object' ? rec.state : null);
      };
      req.onerror = () => reject(req.error || new Error('Failed to read planner state.'));
    });
  } catch {
    return null;
  }
}

export async function savePlannerStateToIDB(state: SoftHourState): Promise<boolean> {
  try {
    const db = await openPlannerDb();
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
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Failed to clear planner state.'));
    });
  } catch {
    // Ignore cleanup errors when clearing
  }
}

/**
 * Safely reads any legacy localStorage snapshot for synchronous first paint
 * and automatic one-time migration into IndexedDB.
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

export function writeLegacyLocalStorageFallback(state: SoftHourState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota exceeded when IndexedDB holds the primary copy
  }
}

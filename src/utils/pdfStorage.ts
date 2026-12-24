import { decryptBytesPayload, encryptBytesPayload, isValidHex, LOCK_IV_HEX_LEN } from './lockCrypto';

const DB_NAME = 'quietday_pdf_books';
const DB_VERSION = 1;
const STORE_NAME = 'pdfs';

export interface StoredPdfRecord {
  id: string;
  name: string;
  size: number;
  updatedAt: number;
  blob?: Blob;
  encrypted?: boolean;
  iv?: string;
  cipherBytes?: ArrayBuffer;
}

export interface DecryptedPdfRecord {
  id: string;
  name: string;
  size: number;
  updatedAt: number;
  blob: Blob;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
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
      reject(req.error || new Error('Failed to open local PDF storage.'));
    };
  });
  return dbPromise;
}

export async function savePdfBlob(
  id: string,
  file: Blob,
  name: string,
  encryptionKey: CryptoKey | null = null
): Promise<void> {
  const db = await openDb();
  let record: StoredPdfRecord;
  if (encryptionKey) {
    const plainBuf = await file.arrayBuffer();
    const { iv, cipherBytes } = await encryptBytesPayload(plainBuf, encryptionKey);
    record = {
      id,
      name: 'Encrypted PDF',
      size: file.size,
      updatedAt: Date.now(),
      encrypted: true,
      iv,
      cipherBytes,
    };
  } else {
    record = {
      id,
      name,
      size: file.size,
      updatedAt: Date.now(),
      blob: file,
    };
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save PDF locally.'));
  });
}

export async function getPdfBlob(
  id: string,
  decryptionKey: CryptoKey | null = null
): Promise<DecryptedPdfRecord | null> {
  try {
    const db = await openDb();
    const rec = await new Promise<StoredPdfRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as StoredPdfRecord) || null);
      req.onerror = () => reject(req.error || new Error('Could not read stored PDF.'));
    });
    if (!rec) return null;
    if (rec.encrypted) {
      if (
        !decryptionKey ||
        !rec.cipherBytes ||
        !isValidHex(rec.iv, LOCK_IV_HEX_LEN, LOCK_IV_HEX_LEN)
      ) {
        return null;
      }
      const plainBuf = await decryptBytesPayload(rec.iv, rec.cipherBytes, decryptionKey);
      return {
        id: rec.id,
        name: rec.name,
        size: rec.size,
        updatedAt: rec.updatedAt,
        blob: new Blob([plainBuf], { type: 'application/pdf' }),
      };
    }
    if (!rec.blob) return null;
    return {
      id: rec.id,
      name: rec.name,
      size: rec.size,
      updatedAt: rec.updatedAt,
      blob: rec.blob,
    };
  } catch {
    return null;
  }
}

export async function rekeyAllPdfBlobs(
  fromKey: CryptoKey | null,
  toKey: CryptoKey | null
): Promise<void> {
  const db = await openDb();
  const records = await new Promise<StoredPdfRecord[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as StoredPdfRecord[]) || []);
    req.onerror = () => reject(req.error || new Error('Could not read stored PDFs.'));
  });

  if (records.length === 0) return;

  const updatedRecords: StoredPdfRecord[] = [];
  for (const rec of records) {
    let plainBuf: ArrayBuffer | null = null;
    if (rec.encrypted) {
      if (fromKey && rec.cipherBytes && isValidHex(rec.iv, LOCK_IV_HEX_LEN, LOCK_IV_HEX_LEN)) {
        plainBuf = await decryptBytesPayload(rec.iv, rec.cipherBytes, fromKey);
      }
    } else if (rec.blob) {
      plainBuf = await rec.blob.arrayBuffer();
    }
    if (!plainBuf) continue;

    if (toKey) {
      const { iv, cipherBytes } = await encryptBytesPayload(plainBuf, toKey);
      updatedRecords.push({
        id: rec.id,
        name: 'Encrypted PDF',
        size: rec.size,
        updatedAt: Date.now(),
        encrypted: true,
        iv,
        cipherBytes,
      });
    } else {
      updatedRecords.push({
        id: rec.id,
        name: rec.name === 'Encrypted PDF' ? 'book.pdf' : rec.name,
        size: rec.size,
        updatedAt: Date.now(),
        blob: new Blob([plainBuf], { type: 'application/pdf' }),
      });
    }
  }

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const nextRec of updatedRecords) {
      store.put(nextRec);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not re-encrypt stored PDFs.'));
  });
}

export async function deletePdfBlob(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not delete stored PDF.'));
    });
  } catch {
    // Ignore storage cleanup errors when removing metadata
  }
}

export async function clearAllPdfBlobs(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Could not clear stored PDFs.'));
    });
  } catch {
    // Ignore storage cleanup errors when resetting local data
  }
}

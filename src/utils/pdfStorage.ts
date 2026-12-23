const DB_NAME = 'quietday_pdf_books';
const DB_VERSION = 1;
const STORE_NAME = 'pdfs';

export interface StoredPdfRecord {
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

export async function savePdfBlob(id: string, file: Blob, name: string): Promise<void> {
  const db = await openDb();
  const record: StoredPdfRecord = {
    id,
    name,
    size: file.size,
    updatedAt: Date.now(),
    blob: file,
  };
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Could not save PDF locally.'));
  });
}

export async function getPdfBlob(id: string): Promise<StoredPdfRecord | null> {
  try {
    const db = await openDb();
    return await new Promise<StoredPdfRecord | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => resolve((req.result as StoredPdfRecord) || null);
      req.onerror = () => reject(req.error || new Error('Could not read stored PDF.'));
    });
  } catch {
    return null;
  }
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

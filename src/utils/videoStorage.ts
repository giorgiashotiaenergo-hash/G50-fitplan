/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const DB_NAME = 'fitplan_videos_db';
const DB_VERSION = 1;
const STORE_NAME = 'videos';

function openVideoDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB not supported'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export interface StoredVideoRecord {
  id: string;
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: number;
}

export async function saveLocalVideo(
  storageKey: string,
  file: File | Blob,
  fileName = 'ვარჯიშის ვიდეო'
): Promise<string> {
  const db = await openVideoDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);

    const record: StoredVideoRecord = {
      id: storageKey,
      blob: file,
      fileName,
      mimeType: file.type || 'video/mp4',
      sizeBytes: file.size,
      uploadedAt: Date.now(),
    };

    const req = store.put(record);
    req.onsuccess = () => resolve(storageKey);
    req.onerror = () => reject(req.error);
  });
}

export async function getLocalVideoBlob(storageKey: string): Promise<Blob | null> {
  try {
    const db = await openVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(storageKey);

      req.onsuccess = () => {
        const result = req.result as StoredVideoRecord | undefined;
        resolve(result?.blob || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get local video blob:', err);
    return null;
  }
}

export async function getLocalVideoRecord(storageKey: string): Promise<StoredVideoRecord | null> {
  try {
    const db = await openVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(storageKey);

      req.onsuccess = () => {
        const result = req.result as StoredVideoRecord | undefined;
        resolve(result || null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to get local video record:', err);
    return null;
  }
}

export async function deleteLocalVideo(storageKey: string): Promise<void> {
  try {
    const db = await openVideoDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(storageKey);

      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.error('Failed to delete local video:', err);
  }
}

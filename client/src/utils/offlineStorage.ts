import { openDB, DBSchema } from 'idb';

interface QueuedSale {
  idempotencyKey: string;
  payload: any;
  createdAt: number;
  status: 'PENDING' | 'SYNCED' | 'FAILED';
  errorMessage?: string;
}

interface ShopTrackDB extends DBSchema {
  queuedSales: {
    key: string;
    value: QueuedSale;
    indexes: { 'by-status': string };
  };
  cachedItems: {
    key: string;
    value: any;
  };
}

const DB_NAME = 'shoptrack_offline_db';
const DB_VERSION = 1;

export async function getDB() {
  return openDB<ShopTrackDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('queuedSales')) {
        const salesStore = db.createObjectStore('queuedSales', {
          keyPath: 'idempotencyKey',
        });
        salesStore.createIndex('by-status', 'status');
      }
      if (!db.objectStoreNames.contains('cachedItems')) {
        db.createObjectStore('cachedItems', { keyPath: 'id' });
      }
    },
  });
}

export async function queueOfflineSale(idempotencyKey: string, payload: any) {
  const db = await getDB();
  await db.put('queuedSales', {
    idempotencyKey,
    payload,
    createdAt: Date.now(),
    status: 'PENDING',
  });
}

export async function getPendingOfflineSales() {
  const db = await getDB();
  return db.getAllFromIndex('queuedSales', 'by-status', 'PENDING');
}

export async function markSaleSynced(idempotencyKey: string) {
  const db = await getDB();
  const item = await db.get('queuedSales', idempotencyKey);
  if (item) {
    item.status = 'SYNCED';
    await db.put('queuedSales', item);
  }
}

export async function markSaleFailed(idempotencyKey: string, errorMessage: string) {
  const db = await getDB();
  const item = await db.get('queuedSales', idempotencyKey);
  if (item) {
    item.status = 'FAILED';
    item.errorMessage = errorMessage;
    await db.put('queuedSales', item);
  }
}

export async function cacheCatalogItems(items: any[]) {
  const db = await getDB();
  const tx = db.transaction('cachedItems', 'readwrite');
  for (const item of items) {
    await tx.store.put(item);
  }
  await tx.done;
}

export async function getCachedCatalogItems() {
  const db = await getDB();
  return db.getAll('cachedItems');
}

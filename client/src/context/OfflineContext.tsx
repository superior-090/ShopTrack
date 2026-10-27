import React, { createContext, useContext, useState, useEffect } from 'react';
import { getPendingOfflineSales, markSaleSynced, markSaleFailed } from '../utils/offlineStorage';
import { salesApi } from '../api';

interface OfflineContextType {
  isOnline: boolean;
  pendingSyncCount: number;
  syncPendingSales: () => Promise<void>;
  isSyncing: boolean;
}

const OfflineContext = createContext<OfflineContextType | undefined>(undefined);

export const OfflineProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);

  const refreshPendingCount = async () => {
    try {
      const pending = await getPendingOfflineSales();
      setPendingSyncCount(pending.length);
    } catch {
      // IndexedDB might not be available
    }
  };

  const syncPendingSales = async () => {
    if (!navigator.onLine || isSyncing) return;

    try {
      setIsSyncing(true);
      const pending = await getPendingOfflineSales();

      for (const item of pending) {
        try {
          await salesApi.create({
            ...item.payload,
            idempotencyKey: item.idempotencyKey,
          });
          await markSaleSynced(item.idempotencyKey);
        } catch (err: any) {
          // If already created or conflict, mark synced
          if (err.response?.status === 409 || err.response?.data?.data?.invoiceNo) {
            await markSaleSynced(item.idempotencyKey);
          } else {
            await markSaleFailed(item.idempotencyKey, err.message || 'Sync failed');
          }
        }
      }

      await refreshPendingCount();
    } finally {
      setIsSyncing(false);
    }
  };

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingSales();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    refreshPendingCount();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return (
    <OfflineContext.Provider
      value={{
        isOnline,
        pendingSyncCount,
        syncPendingSales,
        isSyncing,
      }}
    >
      {children}
    </OfflineContext.Provider>
  );
};

export const useOffline = () => {
  const context = useContext(OfflineContext);
  if (!context) {
    throw new Error('useOffline must be used within an OfflineProvider');
  }
  return context;
};

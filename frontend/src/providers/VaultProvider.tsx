import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import {
  changeVaultPhrase,
  createVault,
  migrateLegacyVault,
  saveVaultContents,
  unlockVaultWithPhrase,
  validateSecretPhrase,
  wipeBytes,
  type MultiVaultCatalog,
  type VaultStoredEntry,
} from '@cypher-mind/shared';
import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { CryptoService } from '../services/cryptoService';
import { clearLegacyVault, loadLegacyVault } from '../services/localVaultStore';
import type { VaultEntry, VaultEntrySecret } from '../types';
import { AUTO_LOCK_KEY, DEFAULT_AUTO_LOCK_MINUTES } from '../utils/constants';
import { useAuth } from './AuthProvider';

interface VaultContextValue {
  entries: VaultEntry[];
  deletedEntries: VaultEntry[];
  isUnlocked: boolean;
  isBusy: boolean;
  error: string | null;
  needsVaultSetup: boolean;
  autoLockMinutes: number;
  setAutoLockMinutes: (minutes: number) => void;
  unlock: (secretPhrase: string) => Promise<void>;
  setupVault: (secretPhrase: string, masterPassword?: string) => Promise<void>;
  createAdditionalVault: (secretPhrase: string) => Promise<void>;
  changeSecretPhrase: (nextPhrase: string) => Promise<void>;
  lock: () => void;
  refresh: () => Promise<void>;
  createEntry: (secret: VaultEntrySecret, meta: { category?: string; favourite?: boolean }) => Promise<void>;
  updateEntry: (
    entry: VaultEntry,
    secret: VaultEntrySecret,
    meta: { category?: string; favourite?: boolean },
  ) => Promise<void>;
  deleteEntry: (entry: VaultEntry) => Promise<void>;
  restoreEntry: (entry: VaultEntry) => Promise<void>;
  toggleFavourite: (entry: VaultEntry) => Promise<void>;
  changeMasterPassword: (currentPassword: string, nextPassword: string) => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | undefined>(undefined);

function toVaultEntry(entry: VaultStoredEntry): VaultEntry {
  return { ...entry };
}

export function VaultProvider({ children }: { children: ReactNode }) {
  const { isAuthenticated, hasCatalogSession, getCatalog, commitCatalog, changeMasterPassword: rewrapProfile } =
    useAuth();
  const vaultKeyRef = useRef<Uint8Array | null>(null);
  const vaultIdRef = useRef<string | null>(null);
  const contentsRef = useRef<VaultStoredEntry[]>([]);
  const [entries, setEntries] = useState<VaultEntry[]>([]);
  const [deletedEntries, setDeletedEntries] = useState<VaultEntry[]>([]);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVaultSetup, setNeedsVaultSetup] = useState(false);
  const [autoLockMinutes, setAutoLockMinutesState] = useState(() => {
    const stored = Number(localStorage.getItem(AUTO_LOCK_KEY));
    return Number.isFinite(stored) && stored > 0 ? stored : DEFAULT_AUTO_LOCK_MINUTES;
  });
  const idleTimer = useRef<number | null>(null);

  const publishContents = useCallback((records: VaultStoredEntry[]) => {
    contentsRef.current = records;
    setEntries(records.filter((entry) => !entry.deleted_flag).map(toVaultEntry));
    setDeletedEntries(records.filter((entry) => entry.deleted_flag).map(toVaultEntry));
  }, []);

  const lock = useCallback(() => {
    wipeBytes(vaultKeyRef.current);
    vaultKeyRef.current = null;
    vaultIdRef.current = null;
    contentsRef.current = [];
    setEntries([]);
    setDeletedEntries([]);
    setIsUnlocked(false);
    setError(null);
  }, []);

  const setAutoLockMinutes = useCallback((minutes: number) => {
    setAutoLockMinutesState(minutes);
    localStorage.setItem(AUTO_LOCK_KEY, String(minutes));
  }, []);

  const refreshSetupState = useCallback(async () => {
    if (!hasCatalogSession) {
      setNeedsVaultSetup(false);
      return;
    }
    const catalog = getCatalog();
    const legacy = await loadLegacyVault();
    setNeedsVaultSetup(catalog.vaults.length === 0 || Boolean(legacy));
  }, [getCatalog, hasCatalogSession]);

  const persistContents = useCallback(
    async (records: VaultStoredEntry[]) => {
      const vaultKey = vaultKeyRef.current;
      const vaultId = vaultIdRef.current;
      if (!vaultKey || !vaultId) {
        throw new Error('Vault is locked');
      }
      const nextCatalog = await saveVaultContents(getCatalog(), vaultId, vaultKey, { entries: records });
      await commitCatalog(nextCatalog);
      publishContents(records);
    },
    [commitCatalog, getCatalog, publishContents],
  );

  const refresh = useCallback(async () => {
    if (!vaultKeyRef.current) {
      return;
    }
    publishContents(contentsRef.current);
  }, [publishContents]);

  const openUnlockedVault = useCallback(
    (vaultId: string, vaultKey: Uint8Array, records: VaultStoredEntry[]) => {
      wipeBytes(vaultKeyRef.current);
      vaultKeyRef.current = vaultKey;
      vaultIdRef.current = vaultId;
      publishContents(records);
      setIsUnlocked(true);
      setNeedsVaultSetup(false);
    },
    [publishContents],
  );

  const unlock = useCallback(
    async (secretPhrase: string) => {
      setIsBusy(true);
      setError(null);
      try {
        const opened = await unlockVaultWithPhrase(getCatalog(), secretPhrase);
        if (!opened) {
          throw new Error('Unable to unlock the vault');
        }
        openUnlockedVault(opened.vaultId, opened.vaultKey, opened.contents.entries);
      } catch {
        lock();
        setError('Unable to unlock the vault. Check your secret phrase.');
        throw new Error('Unable to unlock the vault');
      } finally {
        setIsBusy(false);
      }
    },
    [getCatalog, lock, openUnlockedVault],
  );

  const setupVault = useCallback(
    async (secretPhrase: string, masterPassword?: string) => {
      setIsBusy(true);
      setError(null);
      try {
        const phraseError = validateSecretPhrase(secretPhrase);
        if (phraseError) {
          throw new Error(phraseError);
        }
        const catalog = getCatalog();
        const legacy = await loadLegacyVault();
        let nextCatalog: MultiVaultCatalog;
        let vaultId: string;
        let vaultKey: Uint8Array;
        const records: VaultStoredEntry[] = [];

        if (legacy && catalog.vaults.length === 0) {
          if (!masterPassword) {
            throw new Error('Master password is required to migrate the existing vault');
          }
          const legacyKey = await CryptoService.unlockVaultKey(masterPassword, legacy.header);
          for (const record of legacy.entries) {
            const secret = await CryptoService.decryptSecret(legacyKey, record.cipher_payload);
            records.push({
              ...secret,
              id: record.id,
              favourite: record.favourite,
              category: record.category,
              created_at: record.created_at,
              updated_at: record.updated_at,
              version: record.version,
              deleted_flag: record.deleted_flag,
            });
          }
          const migrated = await migrateLegacyVault(catalog, secretPhrase, { entries: records });
          nextCatalog = migrated.catalog;
          vaultId = migrated.vaultId;
          vaultKey = migrated.vaultKey;
          await clearLegacyVault();
        } else {
          const created = await createVault(catalog, secretPhrase, { entries: [] });
          nextCatalog = created.catalog;
          vaultId = created.vaultId;
          vaultKey = created.vaultKey;
        }

        await commitCatalog(nextCatalog);
        openUnlockedVault(vaultId, vaultKey, records);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to create the vault');
        throw err;
      } finally {
        setIsBusy(false);
      }
    },
    [commitCatalog, getCatalog, openUnlockedVault],
  );

  const createAdditionalVault = useCallback(
    async (secretPhrase: string) => {
      const phraseError = validateSecretPhrase(secretPhrase);
      if (phraseError) {
        throw new Error(phraseError);
      }
      const created = await createVault(getCatalog(), secretPhrase, { entries: [] });
      wipeBytes(created.vaultKey);
      await commitCatalog(created.catalog);
    },
    [commitCatalog, getCatalog],
  );

  const changeSecretPhrase = useCallback(
    async (nextPhrase: string) => {
      const vaultKey = vaultKeyRef.current;
      const vaultId = vaultIdRef.current;
      if (!vaultKey || !vaultId) {
        throw new Error('Vault is locked');
      }
      const phraseError = validateSecretPhrase(nextPhrase);
      if (phraseError) {
        throw new Error(phraseError);
      }
      const nextCatalog = await changeVaultPhrase(getCatalog(), vaultId, vaultKey, nextPhrase);
      await commitCatalog(nextCatalog);
    },
    [commitCatalog, getCatalog],
  );

  const createEntry = useCallback(
    async (secret: VaultEntrySecret, meta: { category?: string; favourite?: boolean }) => {
      const now = new Date().toISOString();
      await persistContents([
        ...contentsRef.current,
        {
          ...secret,
          id: crypto.randomUUID(),
          favourite: meta.favourite ?? false,
          category: meta.category,
          created_at: now,
          updated_at: now,
          version: 1,
          deleted_flag: false,
        },
      ]);
    },
    [persistContents],
  );

  const updateEntry = useCallback(
    async (entry: VaultEntry, secret: VaultEntrySecret, meta: { category?: string; favourite?: boolean }) => {
      await persistContents(
        contentsRef.current.map((record) =>
          record.id === entry.id
            ? {
                ...record,
                ...secret,
                category: meta.category,
                favourite: meta.favourite ?? entry.favourite,
                updated_at: new Date().toISOString(),
                version: record.version + 1,
              }
            : record,
        ),
      );
    },
    [persistContents],
  );

  const deleteEntry = useCallback(
    async (entry: VaultEntry) => {
      await persistContents(
        contentsRef.current.map((record) =>
          record.id === entry.id
            ? { ...record, deleted_flag: true, updated_at: new Date().toISOString(), version: record.version + 1 }
            : record,
        ),
      );
    },
    [persistContents],
  );

  const restoreEntry = useCallback(
    async (entry: VaultEntry) => {
      await persistContents(
        contentsRef.current.map((record) =>
          record.id === entry.id
            ? { ...record, deleted_flag: false, updated_at: new Date().toISOString(), version: record.version + 1 }
            : record,
        ),
      );
    },
    [persistContents],
  );

  const toggleFavourite = useCallback(
    async (entry: VaultEntry) => {
      await persistContents(
        contentsRef.current.map((record) =>
          record.id === entry.id
            ? { ...record, favourite: !record.favourite, updated_at: new Date().toISOString(), version: record.version + 1 }
            : record,
        ),
      );
    },
    [persistContents],
  );

  const changeMasterPassword = useCallback(
    async (currentPassword: string, nextPassword: string) => {
      await rewrapProfile(currentPassword, nextPassword);
    },
    [rewrapProfile],
  );

  useEffect(() => {
    if (!isAuthenticated) {
      lock();
    }
  }, [isAuthenticated, lock]);

  useEffect(() => {
    void refreshSetupState();
  }, [refreshSetupState]);

  useEffect(() => {
    if (!isUnlocked) {
      return undefined;
    }
    const resetIdle = () => {
      if (idleTimer.current) {
        window.clearTimeout(idleTimer.current);
      }
      idleTimer.current = window.setTimeout(() => lock(), autoLockMinutes * 60 * 1000);
    };
    const events: Array<keyof WindowEventMap> = ['click', 'keydown', 'touchstart', 'mousemove'];
    events.forEach((event) => window.addEventListener(event, resetIdle));
    resetIdle();
    return () => {
      events.forEach((event) => window.removeEventListener(event, resetIdle));
      if (idleTimer.current) {
        window.clearTimeout(idleTimer.current);
      }
    };
  }, [autoLockMinutes, isUnlocked, lock]);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return undefined;
    }
    const handle = App.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) {
        lock();
      }
    });
    return () => {
      void handle.then((listener) => listener.remove());
    };
  }, [lock]);

  useEffect(() => {
    if (!isAuthenticated) {
      return undefined;
    }
    window.addEventListener('beforeunload', lock);
    return () => window.removeEventListener('beforeunload', lock);
  }, [isAuthenticated, lock]);

  const value = useMemo<VaultContextValue>(
    () => ({
      entries,
      deletedEntries,
      isUnlocked,
      isBusy,
      error,
      needsVaultSetup,
      autoLockMinutes,
      setAutoLockMinutes,
      unlock,
      setupVault,
      createAdditionalVault,
      changeSecretPhrase,
      lock,
      refresh,
      createEntry,
      updateEntry,
      deleteEntry,
      restoreEntry,
      toggleFavourite,
      changeMasterPassword,
    }),
    [
      entries,
      deletedEntries,
      isUnlocked,
      isBusy,
      error,
      needsVaultSetup,
      autoLockMinutes,
      setAutoLockMinutes,
      unlock,
      setupVault,
      createAdditionalVault,
      changeSecretPhrase,
      lock,
      refresh,
      createEntry,
      updateEntry,
      deleteEntry,
      restoreEntry,
      toggleFavourite,
      changeMasterPassword,
    ],
  );

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const context = useContext(VaultContext);
  if (!context) {
    throw new Error('useVault must be used within a VaultProvider');
  }
  return context;
}

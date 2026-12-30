import {
  authenticateLocalProfile,
  createLocalProfile,
  encryptJson,
  reencryptCatalog,
  serializeBlob,
  validateMasterPassword,
  validateUsername,
  wipeBytes,
  type MultiVaultCatalog,
  type VaultCatalog,
} from '@cypher-mind/shared';
import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  clearSessionUsername,
  loadLocalProfile,
  loadSessionUsername,
  saveLocalProfile,
  saveSessionUsername,
} from '../services/localProfileStore';
import type { UserProfile } from '../types';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isReady: boolean;
  hasCatalogSession: boolean;
  login: (username: string, masterPassword: string) => Promise<void>;
  register: (username: string, masterPassword: string) => Promise<void>;
  logout: () => Promise<void>;
  restoreCatalog: (masterPassword: string) => Promise<void>;
  getCatalog: () => MultiVaultCatalog;
  commitCatalog: (catalog: MultiVaultCatalog) => Promise<void>;
  changeMasterPassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function toUser(username: string): UserProfile {
  return {
    id: username,
    email: '',
    username,
    vault_initialized: true,
    created_at: new Date().toISOString(),
  };
}

function asMultiVaultCatalog(catalog: VaultCatalog): MultiVaultCatalog {
  return {
    version: 2,
    vaults: catalog.vaults.map((vault) => ({
      vaultId: vault.vaultId,
      kdfSalt: vault.kdfSalt,
      wrappedVaultKey: vault.wrappedVaultKey,
      kdf: vault.kdf ?? { memorySize: 19_456, iterations: 2, parallelism: 1, hashLength: 32 },
    })),
    payloads: catalog.payloads ?? {},
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isReady, setIsReady] = useState(false);
  const [hasCatalogSession, setHasCatalogSession] = useState(false);
  const catalogKeyRef = useRef<Uint8Array | null>(null);
  const catalogRef = useRef<MultiVaultCatalog | null>(null);

  const clearCatalogSession = useCallback(() => {
    wipeBytes(catalogKeyRef.current);
    catalogKeyRef.current = null;
    catalogRef.current = null;
    setHasCatalogSession(false);
  }, []);

  const logout = useCallback(async () => {
    clearSessionUsername();
    clearCatalogSession();
    setUser(null);
  }, [clearCatalogSession]);

  useEffect(() => {
    void (async () => {
      const profile = await loadLocalProfile();
      const sessionUser = loadSessionUsername();
      if (profile && sessionUser === profile.username) {
        setUser(toUser(profile.username));
      }
      setIsReady(true);
    })();
  }, []);

  const rememberCatalog = useCallback((catalogKey: Uint8Array, catalog: VaultCatalog) => {
    wipeBytes(catalogKeyRef.current);
    catalogKeyRef.current = catalogKey;
    catalogRef.current = asMultiVaultCatalog(catalog);
    setHasCatalogSession(true);
  }, []);

  const register = useCallback(
    async (username: string, masterPassword: string) => {
      const usernameError = validateUsername(username);
      if (usernameError) {
        throw new Error(usernameError);
      }
      const passwordError = validateMasterPassword(masterPassword);
      if (passwordError) {
        throw new Error(passwordError);
      }
      if (await loadLocalProfile()) {
        throw new Error('A local profile already exists on this device');
      }
      const profile = await createLocalProfile(username, masterPassword);
      const opened = await authenticateLocalProfile(profile, masterPassword);
      if (!opened.ok) {
        throw new Error('Unable to open the new profile');
      }
      await saveLocalProfile(opened.profile);
      rememberCatalog(opened.catalogKey, opened.catalog);
      saveSessionUsername(profile.username);
      setUser(toUser(profile.username));
    },
    [rememberCatalog],
  );

  const login = useCallback(
    async (username: string, masterPassword: string) => {
      const profile = await loadLocalProfile();
      if (!profile || profile.username !== username.trim()) {
        throw new Error('Invalid credentials');
      }
      const result = await authenticateLocalProfile(profile, masterPassword);
      await saveLocalProfile(result.profile);
      if (!result.ok) {
        throw new Error(result.reason === 'locked' ? 'Profile temporarily locked. Try again later.' : 'Invalid credentials');
      }
      rememberCatalog(result.catalogKey, result.catalog);
      saveSessionUsername(profile.username);
      setUser(toUser(profile.username));
    },
    [rememberCatalog],
  );

  const restoreCatalog = useCallback(
    async (masterPassword: string) => {
      const profile = await loadLocalProfile();
      if (!profile) {
        throw new Error('No local profile found');
      }
      const result = await authenticateLocalProfile(profile, masterPassword);
      await saveLocalProfile(result.profile);
      if (!result.ok) {
        throw new Error(result.reason === 'locked' ? 'Profile temporarily locked. Try again later.' : 'Invalid credentials');
      }
      rememberCatalog(result.catalogKey, result.catalog);
    },
    [rememberCatalog],
  );

  const getCatalog = useCallback(() => {
    if (!catalogRef.current) {
      throw new Error('Catalog is locked');
    }
    return catalogRef.current;
  }, []);

  const commitCatalog = useCallback(async (catalog: MultiVaultCatalog) => {
    const profile = await loadLocalProfile();
    const catalogKey = catalogKeyRef.current;
    if (!profile || !catalogKey) {
      throw new Error('Catalog is locked');
    }
    const encryptedCatalog = serializeBlob(await encryptJson(catalogKey, catalog));
    await saveLocalProfile({ ...profile, encryptedCatalog });
    catalogRef.current = catalog;
  }, []);

  const changeMasterPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const passwordError = validateMasterPassword(newPassword);
      if (passwordError) {
        throw new Error(passwordError);
      }
      const profile = await loadLocalProfile();
      if (!profile) {
        throw new Error('No local profile found');
      }
      const auth = await authenticateLocalProfile(profile, currentPassword);
      if (!auth.ok) {
        await saveLocalProfile(auth.profile);
        throw new Error('Invalid credentials');
      }
      const nextProfile = await createLocalProfile(profile.username, newPassword);
      const rewritten = await reencryptCatalog(newPassword, nextProfile, asMultiVaultCatalog(auth.catalog));
      wipeBytes(auth.catalogKey);
      await saveLocalProfile({ ...rewritten, createdAt: profile.createdAt });
      const reopened = await authenticateLocalProfile(rewritten, newPassword);
      if (!reopened.ok) {
        throw new Error('Unable to reopen the profile');
      }
      rememberCatalog(reopened.catalogKey, reopened.catalog);
    },
    [rememberCatalog],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isReady,
      hasCatalogSession,
      login,
      register,
      logout,
      restoreCatalog,
      getCatalog,
      commitCatalog,
      changeMasterPassword,
    }),
    [
      user,
      isReady,
      hasCatalogSession,
      login,
      register,
      logout,
      restoreCatalog,
      getCatalog,
      commitCatalog,
      changeMasterPassword,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

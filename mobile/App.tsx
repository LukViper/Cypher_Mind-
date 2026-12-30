import { verifyCrypto } from './src/polyfill';
import {
  authenticateLocalProfile,
  changeVaultPhrase,
  createEncryptedBackup,
  createLocalProfile,
  createVault,
  DEFAULT_ARGON2_PARAMS,
  encryptJson,
  parseBackup,
  randomId,
  restoreEncryptedBackup,
  saveVaultContents,
  serializeBackup,
  serializeBlob,
  unlockVaultWithPhrase,
  wipeBytes,
  type LocalProfileRecord,
  type MultiVaultCatalog,
  type VaultCatalog,
  type VaultEntrySecret,
  type VaultStoredEntry,
} from '@cypher-mind/shared';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StatusBar as RNStatusBar, Text, View } from 'react-native';
import { requireNative } from './src/native';
import { EntryDetail, EntryForm, VaultList } from './src/screens/EntryScreens';
import { GeneratorScreen } from './src/screens/GeneratorScreen';
import { RestoreForm, SettingsScreen, type Run } from './src/screens/SettingsScreen';
import { clearMobileProfile, loadBiometricGate, loadMobileProfile, saveBiometricGate, saveMobileProfile } from './src/secureStorage';
import { Button, Card, colors, Copy, Field, styles } from './src/ui';

type Screen = 'boot' | 'broken' | 'fatal' | 'register' | 'login' | 'unlock' | 'vault' | 'detail' | 'form' | 'generate' | 'settings';

const IDLE_MS = 5 * 60 * 1000;
const TOP = Platform.OS === 'android' ? (RNStatusBar.currentHeight ?? 24) + 16 : 64;
const BOTTOM = Platform.OS === 'android' ? 48 : 28;

const TITLES: Record<Screen, string> = {
  boot: 'Welcome',
  broken: 'Vault unavailable',
  fatal: 'Cannot start',
  register: 'Create your profile',
  login: 'Welcome back',
  unlock: 'Open a vault',
  vault: 'Your vault',
  detail: 'Credential',
  form: 'Credential',
  generate: 'Generator',
  settings: 'Settings',
};

function toCatalog(catalog: VaultCatalog): MultiVaultCatalog {
  return {
    version: 2,
    vaults: catalog.vaults.map((vault) => ({ ...vault, kdf: vault.kdf ?? DEFAULT_ARGON2_PARAMS })),
    payloads: catalog.payloads ?? {},
  };
}

function confirm(title: string, message: string, action: string): Promise<boolean> {
  return new Promise((resolve) =>
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        { text: action, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

interface Session {
  profile: LocalProfileRecord | null;
  catalog: MultiVaultCatalog | null;
  catalogKey: Uint8Array | null;
  vaultId: string | null;
  vaultKey: Uint8Array | null;
  entries: VaultStoredEntry[];
  epoch: number;
}

export default function App() {
  const session = useRef<Session>({ profile: null, catalog: null, catalogKey: null, vaultId: null, vaultKey: null, entries: [], epoch: 0 });
  const busyRef = useRef(false);
  const idle = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [screen, setScreen] = useState<Screen>('boot');
  const [entries, setEntries] = useState<VaultStoredEntry[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [username, setUsername] = useState('');
  const [secret, setSecret] = useState('');
  const [secretAgain, setSecretAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [biometricGate, setBiometricGate] = useState(false);
  const [showRestore, setShowRestore] = useState(false);

  const go = useCallback((next: Screen) => {
    setScreen(next);
    setSecret('');
    setSecretAgain('');
    setShowRestore(false);
  }, []);

  const dropVault = useCallback(() => {
    const s = session.current;
    s.epoch += 1;
    wipeBytes(s.vaultKey);
    s.vaultKey = null;
    s.vaultId = null;
    s.entries = [];
    setEntries([]);
    setSelected(null);
    setNotice(null);
    if (idle.current) clearTimeout(idle.current);
  }, []);

  const lockVault = useCallback(() => {
    if (!session.current.vaultKey) return;
    dropVault();
    go('unlock');
  }, [dropVault, go]);

  const signOut = useCallback(() => {
    const s = session.current;
    dropVault();
    wipeBytes(s.catalogKey);
    s.catalogKey = null;
    s.catalog = null;
    go(s.profile ? 'login' : 'register');
  }, [dropVault, go]);

  const touch = useCallback(() => {
    if (idle.current) clearTimeout(idle.current);
    if (session.current.vaultKey) idle.current = setTimeout(lockVault, IDLE_MS);
  }, [lockVault]);

  useEffect(() => {
    ScreenCapture.preventScreenCaptureAsync().catch(() => undefined);
    (async () => {
      try {
        await verifyCrypto();
      } catch (err) {
        setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Encryption is unavailable.' });
        setScreen('fatal');
        return;
      }
      try {
        const [hardware, enrolled] = await Promise.all([LocalAuthentication.hasHardwareAsync(), LocalAuthentication.isEnrolledAsync()]);
        setBiometricAvailable(hardware && enrolled);
        setBiometricGate(await loadBiometricGate());
      } catch {
        setBiometricAvailable(false);
      }
      try {
        session.current.profile = await loadMobileProfile();
        setScreen(session.current.profile ? 'login' : 'register');
      } catch (err) {
        setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Unable to read the vault.' });
        setScreen('broken');
      }
    })();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') lockVault();
    });
    return () => subscription.remove();
  }, [lockVault]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen === 'form' && selected) go('detail');
      else if (['detail', 'form', 'generate', 'settings'].includes(screen)) go('vault');
      else return false;
      setNotice(null);
      return true;
    });
    return () => subscription.remove();
  }, [screen, selected, go]);

  const run: Run = async (task) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setNotice(null);
    touch();
    try {
      const message = await task();
      if (message) setNotice({ tone: 'ok', text: message });
    } catch (err) {
      setNotice({ tone: 'error', text: err instanceof Error ? err.message : 'Something went wrong.' });
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const storeProfile = async (profile: LocalProfileRecord) => {
    await saveMobileProfile(profile);
    session.current.profile = profile;
  };

  /** Encrypts with copies so a concurrent lock cannot alter the keys mid-write. */
  const persist = async (build: (catalog: MultiVaultCatalog, vaultKey: Uint8Array) => Promise<MultiVaultCatalog>) => {
    const s = session.current;
    if (!s.profile || !s.catalog || !s.catalogKey) throw new Error('Sign in again to continue.');
    const epoch = s.epoch;
    const catalogKey = new Uint8Array(s.catalogKey);
    const vaultKey = new Uint8Array(s.vaultKey ?? []);
    try {
      const next = await build(s.catalog, vaultKey);
      const encryptedCatalog = serializeBlob(await encryptJson(catalogKey, next));
      await storeProfile({ ...s.profile, encryptedCatalog });
      if (s.catalogKey) s.catalog = next;
      return epoch === s.epoch;
    } finally {
      wipeBytes(catalogKey);
      wipeBytes(vaultKey);
    }
  };

  const openVault = (vaultId: string, vaultKey: Uint8Array, list: VaultStoredEntry[]) => {
    if (AppState.currentState === 'background') {
      wipeBytes(vaultKey);
      return;
    }
    Object.assign(session.current, { vaultId, vaultKey, entries: list });
    setEntries(list);
    go('vault');
    touch();
  };

  const signIn = async (profile: LocalProfileRecord) => {
    const opened = await authenticateLocalProfile(profile, secret);
    await storeProfile(opened.profile);
    if (!opened.ok) {
      throw new Error(opened.reason === 'locked' ? 'Too many attempts. Try again in 30 seconds.' : 'Incorrect master password.');
    }
    session.current.catalogKey = opened.catalogKey;
    session.current.catalog = toCatalog(opened.catalog);
    go('unlock');
  };

  const requireBiometrics = async (promptMessage: string) => {
    const result = await LocalAuthentication.authenticateAsync({ promptMessage });
    if (!result.success) throw new Error('Biometric confirmation was not completed.');
  };

  const register = () =>
    run(async () => {
      if (secret !== secretAgain) throw new Error('Master passwords do not match.');
      await signIn(await createLocalProfile(username, secret));
    });

  const login = () =>
    run(async () => {
      const profile = session.current.profile;
      if (!profile) throw new Error('No profile found.');
      if (!secret) throw new Error('Enter your master password.');
      if (biometricGate && biometricAvailable) await requireBiometrics('Confirm it is you');
      await signIn(profile);
    });

  const firstVault = session.current.catalog?.vaults.length === 0;

  const unlock = () =>
    run(async () => {
      const s = session.current;
      if (!s.catalog) throw new Error('Sign in again to continue.');
      const epoch = s.epoch;
      if (firstVault) {
        if (secret !== secretAgain) throw new Error('Secret phrases do not match.');
        const created = await createVault(s.catalog, secret);
        try {
          await persist(async () => created.catalog);
        } catch (err) {
          wipeBytes(created.vaultKey);
          throw err;
        }
        openVault(created.vaultId, created.vaultKey, []);
        return;
      }
      const opened = await unlockVaultWithPhrase(s.catalog, secret);
      if (!opened) throw new Error('Unable to unlock the vault. Check your secret phrase.');
      if (epoch !== s.epoch) {
        wipeBytes(opened.vaultKey);
        return;
      }
      openVault(opened.vaultId, opened.vaultKey, opened.contents.entries);
    });

  const saveEntries = (next: VaultStoredEntry[], then?: Screen) =>
    run(async () => {
      const s = session.current;
      const vaultId = s.vaultId;
      if (!vaultId) throw new Error('Vault is locked');
      if (await persist((catalog, key) => saveVaultContents(catalog, vaultId, key, { entries: next }))) {
        s.entries = next;
        setEntries(next);
        if (then) go(then);
      }
    });

  const addEntry = (value: VaultEntrySecret, favourite = false) => {
    const now = new Date().toISOString();
    const entry: VaultStoredEntry = { ...value, id: randomId(), favourite, category: 'login', created_at: now, updated_at: now, version: 1, deleted_flag: false };
    void saveEntries([...session.current.entries, entry], 'vault');
  };

  const patchEntry = (id: string, patch: Partial<VaultStoredEntry>, then?: Screen) =>
    void saveEntries(
      session.current.entries.map((e) => (e.id === id ? { ...e, ...patch, updated_at: new Date().toISOString(), version: e.version + 1 } : e)),
      then,
    );

  const restore = async (passphrase: string) => {
    if (session.current.profile && !(await confirm('Replace vaults?', 'Every vault on this device will be replaced by the backup.', 'Replace'))) return;
    const content = await requireNative().openTextFile();
    if (content === null) return;
    const restored = await restoreEncryptedBackup(parseBackup(content), passphrase);
    if (screen === 'broken') {
      await clearMobileProfile();
      setBiometricGate(false);
    }
    await storeProfile(restored);
    signOut();
    return 'Backup restored. Sign in with its master password.';
  };

  const entry = entries.find((e) => e.id === selected);
  const inVault = ['vault', 'detail', 'form', 'generate', 'settings'].includes(screen);
  const tabs: [Screen, string][] = [['vault', 'Vault'], ['generate', 'Generate'], ['settings', 'Settings']];
  const activeTab = screen === 'detail' || screen === 'form' ? 'vault' : screen;

  return (
    <KeyboardAvoidingView style={styles.safe} behavior="padding" onTouchStart={touch}>
      <StatusBar style="light" />
      {notice ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${notice.text} Dismiss`}
          onPress={() => screen !== 'fatal' && setNotice(null)}
          style={{ paddingTop: TOP, paddingBottom: 12, paddingHorizontal: 20, backgroundColor: colors.raised }}
        >
          <Copy tone={notice.tone}>{notice.text}</Copy>
        </Pressable>
      ) : null}
      <ScrollView key={screen} keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.container, { paddingTop: notice ? 16 : TOP, paddingBottom: inVault ? 24 : BOTTOM + 24 }]}>
        <View style={{ gap: 4 }}>
          <Text style={styles.kicker}>Cypher-Mind</Text>
          <Text style={styles.title} accessibilityRole="header">{TITLES[screen]}</Text>
        </View>

        {screen === 'boot' ? <ActivityIndicator color={colors.blue} /> : null}

        {screen === 'broken' ? (
          <>
            <RestoreForm busy={busy} run={run} onRestore={restore} />
            <Button
              kind="danger"
              label="Erase and start over"
              onPress={() =>
                run(async () => {
                  if (!(await confirm('Erase vault data?', 'The unreadable data on this device will be deleted.', 'Erase'))) return;
                  await clearMobileProfile();
                  setBiometricGate(false);
                  go('register');
                })
              }
            />
          </>
        ) : null}

        {screen === 'register' ? (
          <>
            <Copy>Your passwords stay encrypted on this device. No account or internet connection is needed.</Copy>
            <Card>
              <Field label="Username" value={username} onChangeText={setUsername} />
              <Field label="Master password" secret placeholder="At least 8 characters" value={secret} onChangeText={setSecret} />
              <Field label="Confirm master password" secret value={secretAgain} onChangeText={setSecretAgain} />
              <Copy tone="faint">Remember this password. Nobody can reset it.</Copy>
              <Button label={busy ? 'Working…' : 'Create profile'} busy={busy} onPress={register} />
            </Card>
          </>
        ) : null}

        {screen === 'login' ? (
          <Card title={session.current.profile?.username}>
            <Field label="Master password" secret value={secret} onChangeText={setSecret} onSubmitEditing={login} />
            <Button label={busy ? 'Working…' : 'Sign in'} busy={busy} onPress={login} />
          </Card>
        ) : null}

        {screen === 'register' || screen === 'login' ? (
          showRestore ? (
            <RestoreForm busy={busy} run={run} onRestore={restore} replacing={screen === 'login'} />
          ) : (
            <Button kind="ghost" label="Restore from backup" onPress={() => setShowRestore(true)} />
          )
        ) : null}

        {screen === 'unlock' ? (
          <>
            <Card title={firstVault ? 'Choose a secret phrase' : 'Enter a secret phrase'}>
              <Copy>
                {firstVault
                  ? 'This phrase opens your first vault. Use something different from your master password.'
                  : 'Only the vault that matches this phrase will open.'}
              </Copy>
              <Field label="Secret phrase" secret placeholder="At least 8 characters" value={secret} onChangeText={setSecret} onSubmitEditing={firstVault ? undefined : unlock} />
              {firstVault ? <Field label="Confirm secret phrase" secret value={secretAgain} onChangeText={setSecretAgain} /> : null}
              <Button label={busy ? 'Working…' : firstVault ? 'Create vault' : 'Unlock vault'} busy={busy} onPress={unlock} />
            </Card>
            <Button kind="ghost" label="Sign out" disabled={busy} onPress={signOut} />
          </>
        ) : null}

        {screen === 'vault' ? (
          <VaultList
            entries={entries}
            onLock={lockVault}
            onOpen={(id) => { setSelected(id); setNotice(null); go('detail'); }}
            onAdd={() => { setSelected(null); setNotice(null); go('form'); }}
          />
        ) : null}
        {screen === 'detail' && entry ? (
          <EntryDetail key={entry.id} entry={entry} busy={busy} onBack={() => go('vault')} onEdit={() => go('form')} onChange={(patch) => patchEntry(entry.id, patch)} />
        ) : null}
        {screen === 'form' ? (
          <EntryForm
            initial={entry}
            busy={busy}
            onCancel={() => go(entry ? 'detail' : 'vault')}
            onSave={(value, favourite) => (entry ? patchEntry(entry.id, { ...value, favourite }, 'detail') : addEntry(value, favourite))}
          />
        ) : null}
        {screen === 'generate' ? <GeneratorScreen busy={busy} onSave={(value) => addEntry(value)} /> : null}
        {screen === 'settings' ? (
          <SettingsScreen
            busy={busy}
            run={run}
            biometricAvailable={biometricAvailable}
            biometricGate={biometricGate}
            onBiometric={async (enabled) => {
              await requireBiometrics(enabled ? 'Turn on biometric check' : 'Turn off biometric check');
              await saveBiometricGate(enabled);
              setBiometricGate(enabled);
            }}
            onChangePhrase={async (phrase) => {
              const vaultId = session.current.vaultId;
              if (!vaultId) throw new Error('Vault is locked');
              await persist((catalog, key) => changeVaultPhrase(catalog, vaultId, key, phrase));
              return 'Secret phrase updated.';
            }}
            onAddVault={async (phrase) => {
              await persist(async (catalog) => {
                const created = await createVault(catalog, phrase);
                wipeBytes(created.vaultKey);
                return created.catalog;
              });
              return 'Vault created. Lock this one and enter the new phrase to open it.';
            }}
            onExport={async (passphrase) => {
              const profile = session.current.profile;
              if (!profile) throw new Error('No profile found.');
              const backup = serializeBackup(await createEncryptedBackup(profile, passphrase));
              const saved = await requireNative().saveTextFile('cypher-mind-backup.json', backup);
              return saved ? 'Encrypted backup saved.' : undefined;
            }}
            onRestore={restore}
            onSignOut={signOut}
          />
        ) : null}
      </ScrollView>
      {inVault ? (
        <View style={[styles.tabs, { paddingBottom: BOTTOM }]} accessibilityRole="tablist">
          {tabs.map(([target, label]) => (
            <Pressable
              key={target}
              accessibilityRole="tab"
              accessibilityState={{ selected: activeTab === target }}
              onPress={() => { setNotice(null); setSelected(null); go(target); }}
              style={[styles.tab, activeTab === target && styles.tabActive]}
            >
              <Text style={[styles.tabText, activeTab === target && { color: colors.text }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

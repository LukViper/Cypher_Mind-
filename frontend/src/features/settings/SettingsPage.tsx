import {
  createEncryptedBackup,
  parseBackup,
  restoreEncryptedBackup,
  serializeBackup,
} from '@cypher-mind/shared';
import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { useVault } from '../../providers/VaultProvider';
import { loadLocalProfile, saveLocalProfile } from '../../services/localProfileStore';
import { downloadSyncBlob, loginSyncAccount, registerSyncAccount, SYNC_ENABLED, uploadSyncBlob } from '../../services/syncService';

export default function SettingsPage() {
  const { user, logout, hasCatalogSession } = useAuth();
  const { theme, setTheme } = useTheme();
  const {
    isUnlocked,
    lock,
    autoLockMinutes,
    setAutoLockMinutes,
    changeMasterPassword,
    createAdditionalVault,
    changeSecretPhrase,
  } = useVault();
  const navigate = useNavigate();
  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [confirmMaster, setConfirmMaster] = useState('');
  const [newVaultPhrase, setNewVaultPhrase] = useState('');
  const [confirmVaultPhrase, setConfirmVaultPhrase] = useState('');
  const [nextPhrase, setNextPhrase] = useState('');
  const [confirmNextPhrase, setConfirmNextPhrase] = useState('');
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [restorePassphrase, setRestorePassphrase] = useState('');
  const [syncUsername, setSyncUsername] = useState(user?.username ?? '');
  const [syncPassword, setSyncPassword] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onChangeMasterPassword = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (newMaster !== confirmMaster) {
      setError('New master passwords do not match');
      return;
    }
    try {
      await changeMasterPassword(currentMaster, newMaster);
      setCurrentMaster('');
      setNewMaster('');
      setConfirmMaster('');
      setMessage('Master password updated. Vault phrases and vault keys are unchanged.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change master password.');
    }
  };

  const onCreateVault = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (newVaultPhrase !== confirmVaultPhrase) {
      setError('Secret phrases do not match');
      return;
    }
    try {
      await createAdditionalVault(newVaultPhrase);
      setNewVaultPhrase('');
      setConfirmVaultPhrase('');
      setMessage('Another vault was created. Lock this vault and open the new one with its phrase.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create another vault.');
    }
  };

  const onChangePhrase = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setMessage(null);
    if (nextPhrase !== confirmNextPhrase) {
      setError('Secret phrases do not match');
      return;
    }
    try {
      await changeSecretPhrase(nextPhrase);
      setNextPhrase('');
      setConfirmNextPhrase('');
      setMessage('Secret phrase updated for the currently open vault.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change the secret phrase.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl text-white">Settings</h1>
        <p className="text-sm text-mist-200">Signed in as {user?.username}</p>
      </div>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Appearance and lock</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant={theme === 'light' ? 'primary' : 'secondary'} onClick={() => setTheme('light')}>
            Light
          </Button>
          <Button variant={theme === 'dark' ? 'primary' : 'secondary'} onClick={() => setTheme('dark')}>
            Dark
          </Button>
        </div>
        <label className="mt-4 block text-sm text-mist-200">
          Auto-lock after {autoLockMinutes} minute{autoLockMinutes === 1 ? '' : 's'}
          <input
            className="mt-2 w-full"
            type="range"
            min={1}
            max={30}
            value={autoLockMinutes}
            onChange={(event) => setAutoLockMinutes(Number(event.target.value))}
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              lock();
              navigate('/unlock');
            }}
          >
            Lock vault
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              lock();
              await logout();
              navigate('/login');
            }}
          >
            Sign out
          </Button>
        </div>
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Recovery</h2>
        <p className="mt-2 text-sm text-mist-200">
          Cypher-Mind cannot reset a lost master password or a lost secret phrase. A phrase opens only its own vault.
          There is no recovery path that bypasses encryption. This design is plausible deniability, not hidden-volume
          encryption, and it is not production-reviewed.
        </p>
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Master password</h2>
        {!isUnlocked ? (
          <p className="mt-2 text-sm text-mist-200">Unlock a vault before changing the master password.</p>
        ) : (
          <form className="mt-4 space-y-3" onSubmit={onChangeMasterPassword}>
            <Field label="Current master password">
              <TextInput
                type="password"
                value={currentMaster}
                onChange={(event) => setCurrentMaster(event.target.value)}
                required
              />
            </Field>
            <Field label="New master password">
              <TextInput
                type="password"
                value={newMaster}
                onChange={(event) => setNewMaster(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            <Field label="Confirm new master password">
              <TextInput
                type="password"
                value={confirmMaster}
                onChange={(event) => setConfirmMaster(event.target.value)}
                minLength={8}
                required
              />
            </Field>
            <Button type="submit">Update master password</Button>
          </form>
        )}
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Vault phrases</h2>
        <p className="mt-2 text-sm text-mist-200">
          Create another vault or change the phrase for the vault that is currently open. Vault names and genuine/decoy
          labels are never stored.
        </p>
        {!isUnlocked ? (
          <p className="mt-2 text-sm text-mist-200">Unlock a vault before changing phrase settings.</p>
        ) : (
          <div className="mt-4 space-y-6">
            <form className="space-y-3" onSubmit={onChangePhrase}>
              <Field label="New phrase for this vault">
                <TextInput
                  type="password"
                  value={nextPhrase}
                  onChange={(event) => setNextPhrase(event.target.value)}
                  minLength={8}
                  required
                />
              </Field>
              <Field label="Confirm new phrase">
                <TextInput
                  type="password"
                  value={confirmNextPhrase}
                  onChange={(event) => setConfirmNextPhrase(event.target.value)}
                  minLength={8}
                  required
                />
              </Field>
              <Button type="submit">Update phrase</Button>
            </form>
            <form className="space-y-3" onSubmit={onCreateVault}>
              <Field label="Phrase for an additional vault">
                <TextInput
                  type="password"
                  value={newVaultPhrase}
                  onChange={(event) => setNewVaultPhrase(event.target.value)}
                  minLength={8}
                  required
                />
              </Field>
              <Field label="Confirm additional vault phrase">
                <TextInput
                  type="password"
                  value={confirmVaultPhrase}
                  onChange={(event) => setConfirmVaultPhrase(event.target.value)}
                  minLength={8}
                  required
                />
              </Field>
              <Button type="submit" variant="secondary">
                Create another vault
              </Button>
            </form>
          </div>
        )}
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Encrypted local backup</h2>
        <p className="mt-2 text-sm text-mist-200">
          Export wraps the already encrypted local profile with a backup passphrase. Import restores ciphertext. The
          master password is still required to open the vault afterwards.
        </p>
        {!hasCatalogSession ? (
          <p className="mt-4 text-sm text-mist-200">Unlock a vault before exporting or restoring a backup.</p>
        ) : (
        <div className="mt-4 space-y-3">
          <Field label="Backup passphrase">
            <TextInput
              type="password"
              value={backupPassphrase}
              onChange={(event) => setBackupPassphrase(event.target.value)}
              minLength={8}
            />
          </Field>
          <Button
            type="button"
            onClick={async () => {
              setError(null);
              setMessage(null);
              try {
                const profile = await loadLocalProfile();
                if (!profile) {
                  throw new Error('No local profile found');
                }
                const backup = await createEncryptedBackup(profile, backupPassphrase);
                const blob = new Blob([serializeBackup(backup)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = 'cypher-mind-backup.json';
                link.click();
                window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
                setBackupPassphrase('');
                setMessage('Encrypted backup downloaded.');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to create backup.');
              }
            }}
          >
            Download encrypted backup
          </Button>
          <Field label="Restore passphrase">
            <TextInput
              type="password"
              value={restorePassphrase}
              onChange={(event) => setRestorePassphrase(event.target.value)}
            />
          </Field>
          <input
            type="file"
            accept="application/json"
            onChange={async (event) => {
              const file = event.target.files?.[0];
              if (!file) {
                return;
              }
              setError(null);
              setMessage(null);
              try {
                const restored = await restoreEncryptedBackup(parseBackup(await file.text()), restorePassphrase);
                if (!window.confirm('Replace every vault in this browser with this backup?')) {
                  return;
                }
                lock();
                await logout();
                await saveLocalProfile(restored);
                setRestorePassphrase('');
                navigate('/login');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Unable to restore backup.');
              }
            }}
          />
        </div>
        )}
      </section>

      {SYNC_ENABLED && hasCatalogSession ? (
      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Optional encrypted sync</h2>
        <p className="mt-2 text-sm text-mist-200">
          Sync is optional. The server stores an opaque ciphertext blob. The local vault continues to work without it.
          Sync authentication is separate from vault unlocking.
        </p>
        <div className="mt-4 space-y-3">
          <Field label="Sync username">
            <TextInput value={syncUsername} onChange={(event) => setSyncUsername(event.target.value)} />
          </Field>
          <Field label="Sync password">
            <TextInput
              type="password"
              value={syncPassword}
              onChange={(event) => setSyncPassword(event.target.value)}
            />
          </Field>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                setError(null);
                setMessage(null);
                try {
                  await registerSyncAccount(syncUsername, syncPassword);
                  setMessage('Sync account created.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to create sync account.');
                }
              }}
            >
              Create sync account
            </Button>
            <Button
              type="button"
              onClick={async () => {
                setError(null);
                setMessage(null);
                try {
                  const session = await loginSyncAccount(syncUsername, syncPassword);
                  const profile = await loadLocalProfile();
                  if (!profile) {
                    throw new Error('No local profile found');
                  }
                  await uploadSyncBlob(session.access_token, {
                    blobId: profile.username,
                    ciphertext: profile.encryptedCatalog,
                    version: 1,
                  });
                  setMessage('Encrypted catalog uploaded.');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to upload sync blob.');
                }
              }}
            >
              Upload ciphertext
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={async () => {
                setError(null);
                setMessage(null);
                try {
                  const session = await loginSyncAccount(syncUsername, syncPassword);
                  const blob = await downloadSyncBlob(session.access_token);
                  const profile = await loadLocalProfile();
                  if (!profile || !blob) {
                    throw new Error('No sync blob found');
                  }
                  lock();
                  await logout();
                  await saveLocalProfile({ ...profile, encryptedCatalog: blob.ciphertext });
                  navigate('/login');
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Unable to download sync blob.');
                }
              }}
            >
              Download ciphertext
            </Button>
          </div>
        </div>
      </section>
      ) : null}

      {message ? <p className="text-sm text-green-300">{message}</p> : null}
      {error ? <p className="text-sm text-red-400">{error}</p> : null}
    </div>
  );
}

import { parseBackup, restoreEncryptedBackup } from '@cypher-mind/shared';
import { FormEvent, useState } from 'react';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';
import { loadLocalProfile, saveLocalProfile } from '../../services/localProfileStore';
import Button from '../ui/Button';
import { Field, TextInput } from '../ui/Field';

const MAX_BACKUP_BYTES = 10 * 1024 * 1024;

export default function RestoreBackup({ onRestored }: { onRestored: (username: string) => void }) {
  const { logout } = useAuth();
  const { lock } = useVault();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('That file is too large to be a backup.');
      const restored = await restoreEncryptedBackup(parseBackup(await file.text()), passphrase);
      const existing = await loadLocalProfile();
      if (existing && !window.confirm(`Replace the vaults for "${existing.username}" in this browser with this backup?`)) {
        return;
      }
      lock();
      await logout();
      await saveLocalProfile(restored);
      setOpen(false);
      setFile(null);
      setPassphrase('');
      onRestored(restored.username);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to restore backup.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-6 border-t border-white/10 pt-4">
      {!open ? (
        <button type="button" className="text-sm font-semibold text-accent-blue" onClick={() => setOpen(true)}>
          Restore from backup
        </button>
      ) : (
        <form className="space-y-4" onSubmit={onSubmit}>
          <p className="text-sm text-slate-300">
            Choose an encrypted backup exported from the Android app or the web vault.
          </p>
          <Field label="Backup file">
            <input
              type="file"
              accept=".json,application/json"
              className="block w-full text-sm text-mist-200 file:mr-3 file:rounded-lg file:border-0 file:bg-charcoal-700 file:px-3 file:py-2 file:text-white"
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              required
            />
          </Field>
          <Field label="Backup passphrase">
            <TextInput type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} required />
          </Field>
          {error ? (
            <p role="alert" className="text-sm text-red-400">
              {error}
            </p>
          ) : null}
          <Button type="submit" variant="secondary" className="w-full" disabled={busy}>
            {busy ? 'Restoring…' : 'Restore backup'}
          </Button>
        </form>
      )}
    </div>
  );
}

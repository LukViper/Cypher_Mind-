import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';
import { loadLegacyVault } from '../../services/localVaultStore';

export default function UnlockVaultPage() {
  const { hasCatalogSession, restoreCatalog, getCatalog } = useAuth();
  const { unlock, setupVault, isBusy, error, isUnlocked } = useVault();
  const navigate = useNavigate();
  const [masterPassword, setMasterPassword] = useState('');
  const [secretPhrase, setSecretPhrase] = useState('');
  const [confirmPhrase, setConfirmPhrase] = useState('');
  const [setupMode, setSetupMode] = useState(false);
  const [legacyMigration, setLegacyMigration] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [catalogReady, setCatalogReady] = useState(false);

  useEffect(() => {
    if (isUnlocked) {
      navigate('/dashboard', { replace: true });
    }
  }, [isUnlocked, navigate]);

  useEffect(() => {
    if (!hasCatalogSession) {
      setCatalogReady(false);
      setSetupMode(false);
      return;
    }
    void (async () => {
      const catalog = getCatalog();
      const legacy = await loadLegacyVault();
      setLegacyMigration(Boolean(legacy));
      setSetupMode(catalog.vaults.length === 0 || Boolean(legacy));
      setCatalogReady(true);
    })();
  }, [getCatalog, hasCatalogSession]);

  const onRestoreCatalog = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    try {
      await restoreCatalog(masterPassword);
      if (!(await loadLegacyVault())) {
        setMasterPassword('');
      }
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : 'Invalid credentials');
    }
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    try {
      if (setupMode) {
        if (secretPhrase !== confirmPhrase) {
          setLocalError('Secret phrases do not match');
          return;
        }
        await setupVault(secretPhrase, legacyMigration ? masterPassword : undefined);
      } else {
        await unlock(secretPhrase);
      }
      setMasterPassword('');
      setSecretPhrase('');
      setConfirmPhrase('');
      navigate('/dashboard');
    } catch {
      // Provider state already holds the error.
    }
  };

  if (!hasCatalogSession) {
    return (
      <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-charcoal-900 p-6 shadow-sm">
        <h1 className="font-display text-3xl text-white">Confirm master password</h1>
        <p className="mt-2 text-sm text-mist-200">
          The session restored your username. Enter the master password to open the encrypted vault catalog. The next
          step asks for a secret phrase.
        </p>
        <form className="mt-6 space-y-4" onSubmit={onRestoreCatalog}>
          <Field label="Master password">
            <TextInput
              type="password"
              value={masterPassword}
              onChange={(event) => setMasterPassword(event.target.value)}
              required
              autoFocus
            />
          </Field>
          {localError ? <p className="text-sm text-red-400">{localError}</p> : null}
          <Button type="submit" className="w-full" disabled={isBusy}>
            Continue
          </Button>
        </form>
      </div>
    );
  }

  if (!catalogReady) {
    return <p className="text-sm text-mist-200">Opening vault catalog…</p>;
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-charcoal-900 p-6 shadow-sm">
      <h1 className="font-display text-3xl text-white">{setupMode ? 'Create vault phrase' : 'Unlock vault'}</h1>
      <p className="mt-2 text-sm text-mist-200">
        Every vault has a phrase. Only you know which phrase opens which vault. A lost phrase cannot be recovered, and
        another phrase will not open that vault.
      </p>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        {legacyMigration ? (
          <Field label="Master password">
            <TextInput
              type="password"
              value={masterPassword}
              onChange={(event) => setMasterPassword(event.target.value)}
              required
            />
          </Field>
        ) : null}
        <Field label="Secret phrase">
          <TextInput
            type="password"
            value={secretPhrase}
            onChange={(event) => setSecretPhrase(event.target.value)}
            minLength={8}
            required
            autoFocus
          />
        </Field>
        {setupMode ? (
          <Field label="Confirm secret phrase">
            <TextInput
              type="password"
              value={confirmPhrase}
              onChange={(event) => setConfirmPhrase(event.target.value)}
              minLength={8}
              required
            />
          </Field>
        ) : null}
        {localError || error ? <p className="text-sm text-red-400">{localError ?? error}</p> : null}
        <Button type="submit" className="w-full" disabled={isBusy}>
          {isBusy ? 'Working…' : setupMode ? 'Create vault' : 'Unlock'}
        </Button>
      </form>
    </div>
  );
}

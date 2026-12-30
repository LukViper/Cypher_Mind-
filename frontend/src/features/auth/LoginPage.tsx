import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import RestoreBackup from '../../components/auth/RestoreBackup';
import Button from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useAuth } from '../../providers/AuthProvider';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [restored, setRestored] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setRestored(false);
    setError(null);
    try {
      await login(username, masterPassword);
      navigate('/unlock');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-charcoal-900 p-6 shadow-sm">
      <h1 className="font-display text-3xl text-white">Unlock session</h1>
      <p className="mt-2 text-sm text-slate-300">
        Enter your username and master password. Secret-phrase vault selection comes after this step.
      </p>
      {restored ? (
        <p role="status" className="mt-4 text-sm text-green-300">
          Backup restored. Sign in with its master password.
        </p>
      ) : null}
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <Field label="Username">
          <TextInput value={username} onChange={(event) => setUsername(event.target.value)} required />
        </Field>
        <Field label="Master password">
          <TextInput
            type="password"
            value={masterPassword}
            onChange={(event) => setMasterPassword(event.target.value)}
            required
          />
        </Field>
        {error ? <p className="text-sm text-red-400">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Checking…' : 'Continue'}
        </Button>
      </form>
      <p className="mt-4 text-sm text-slate-300">
        New here?{' '}
        <Link className="font-semibold text-accent-blue" to="/register">
          Create a profile
        </Link>
      </p>
      <RestoreBackup
        onRestored={(name) => {
          setUsername(name);
          setMasterPassword('');
          setError(null);
          setRestored(true);
        }}
      />
    </div>
  );
}

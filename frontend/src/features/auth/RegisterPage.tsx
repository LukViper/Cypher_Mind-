import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { Field, TextInput } from '../../components/ui/Field';
import { useAuth } from '../../providers/AuthProvider';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [masterPassword, setMasterPassword] = useState('');
  const [confirmMaster, setConfirmMaster] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (masterPassword !== confirmMaster) {
      setError('Master passwords do not match');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await register(username, masterPassword);
      navigate('/unlock');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create profile');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-charcoal-900 p-6 shadow-sm">
      <h1 className="font-display text-3xl text-white">Create Cypher-Mind</h1>
      <p className="mt-2 text-sm text-slate-300">
        Choose a username and one memorable master password. After this, you will create a secret phrase for the first
        vault. Neither secret is stored. If you lose them, the vault cannot be recovered.
      </p>
      <form className="mt-6 space-y-4" onSubmit={onSubmit}>
        <Field label="Username">
          <TextInput value={username} onChange={(event) => setUsername(event.target.value)} minLength={3} required />
        </Field>
        <Field label="Master password">
          <TextInput
            type="password"
            value={masterPassword}
            onChange={(event) => setMasterPassword(event.target.value)}
            minLength={8}
            required
          />
        </Field>
        <Field label="Confirm master password">
          <TextInput
            type="password"
            value={confirmMaster}
            onChange={(event) => setConfirmMaster(event.target.value)}
            minLength={8}
            required
          />
        </Field>
        {error ? <p className="text-sm text-red-400">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? 'Creating…' : 'Create profile'}
        </Button>
      </form>
      <p className="mt-4 text-sm text-slate-300">
        Already have a profile?{' '}
        <Link className="font-semibold text-accent-blue" to="/login">
          Sign in or restore a backup
        </Link>
      </p>
    </div>
  );
}

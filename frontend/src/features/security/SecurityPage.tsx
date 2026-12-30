import { Link } from 'react-router-dom';
import Button from '../../components/ui/Button';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';

export default function SecurityPage() {
  const { user, hasCatalogSession } = useAuth();
  const { isUnlocked, autoLockMinutes, lock } = useVault();

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm uppercase tracking-[0.2em] text-accent-blue">Security</p>
        <h1 className="font-display text-3xl text-white">Vault protection</h1>
        <p className="mt-2 text-sm text-mist-200">Signed in as {user?.username}</p>
      </div>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Current session</h2>
        <ul className="mt-3 space-y-2 text-sm text-mist-200">
          <li>Catalog session: {hasCatalogSession ? 'open in memory' : 'locked'}</li>
          <li>Vault: {isUnlocked ? 'unlocked' : 'locked'}</li>
          <li>Auto-lock: {autoLockMinutes} minute{autoLockMinutes === 1 ? '' : 's'}</li>
          <li>Clipboard: copied secrets clear after 30 seconds when the browser allows a clipboard read</li>
        </ul>
        {isUnlocked ? (
          <Button className="mt-4" variant="secondary" onClick={lock}>
            Lock vault now
          </Button>
        ) : null}
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">What this design protects</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-mist-200">
          <li>Master password and secret phrases are never stored.</li>
          <li>Each vault has an independent random key wrapped by its own phrase.</li>
          <li>Credential contents, tags, and custom fields stay inside AES-256-GCM payloads.</li>
          <li>Backups wrap the already encrypted local profile with a separate backup passphrase.</li>
          <li>Optional sync uploads ciphertext only.</li>
        </ul>
      </section>

      <section className="rounded-3xl border border-white/10 bg-charcoal-900 p-5">
        <h2 className="font-display text-xl text-white">Honest limits</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-mist-200">
          <li>This is plausible deniability, not hidden-volume encryption.</li>
          <li>After the master password is known, vault count and ciphertext sizes are visible.</li>
          <li>An unlocked device, XSS, or malware can read the open vault.</li>
          <li>A lost master password or secret phrase cannot be reset.</li>
          <li>Plausible deniability is not production-reviewed.</li>
        </ul>
        <p className="mt-4 text-sm text-mist-200">
          Read the full threat model in the repository docs. Recovery options stay on the{' '}
          <Link className="text-accent-blue" to="/settings">
            Settings
          </Link>{' '}
          page.
        </p>
      </section>
    </div>
  );
}

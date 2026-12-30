import { NavLink } from 'react-router-dom';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block rounded-xl px-3 py-2.5 text-sm ${
    isActive ? 'bg-accent-violet text-white' : 'text-mist-200 hover:bg-charcoal-800'
  }`;

export default function Sidebar() {
  const { isAuthenticated } = useAuth();
  const { isUnlocked } = useVault();

  if (!isAuthenticated) {
    return null;
  }

  return (
    <aside className="hidden w-60 shrink-0 border-r border-white/10 p-4 md:block">
      <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-mist-200/60">Vault</p>
      <nav className="space-y-1">
        {isUnlocked ? (
          <NavLink to="/dashboard" className={linkClass}>
            Dashboard
          </NavLink>
        ) : null}
        {isUnlocked ? (
          <NavLink to="/mnemonic" className={linkClass}>
            Mnemonic
          </NavLink>
        ) : (
          <NavLink to="/unlock" className={linkClass}>
            Unlock
          </NavLink>
        )}
        <NavLink to="/security" className={linkClass}>
          Security
        </NavLink>
        <NavLink to="/settings" className={linkClass}>
          Settings
        </NavLink>
      </nav>
    </aside>
  );
}

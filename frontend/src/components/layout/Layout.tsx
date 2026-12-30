import { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';
import Navbar from '../common/Navbar';
import Sidebar from '../common/Sidebar';

interface LayoutProps {
  children: ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const { isAuthenticated } = useAuth();
  const { isUnlocked } = useVault();

  return (
    <div className="min-h-screen text-mist-50">
      <Navbar />
      <div className="mx-auto flex max-w-6xl">
        <Sidebar />
        <main className="min-w-0 flex-1 px-4 py-6 pb-24 md:px-6 md:pb-8">{children}</main>
      </div>
      {isAuthenticated ? (
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-white/10 bg-charcoal-950/95 px-4 py-2 pb-[calc(var(--safe-bottom)+0.5rem)] md:hidden">
          <div className={`grid gap-2 text-center text-sm ${isUnlocked ? 'grid-cols-5' : 'grid-cols-4'}`}>
            <NavLink
              to={isUnlocked ? '/dashboard' : '/unlock'}
              className={({ isActive }) => `rounded-xl px-2 py-2 ${isActive ? 'bg-accent-violet text-white' : ''}`}
            >
              {isUnlocked ? 'Vault' : 'Unlock'}
            </NavLink>
            {isUnlocked ? (
              <NavLink
                to="/mnemonic"
                className={({ isActive }) => `rounded-xl px-2 py-2 ${isActive ? 'bg-accent-violet text-white' : ''}`}
              >
                Create
              </NavLink>
            ) : null}
            <NavLink
              to="/security"
              className={({ isActive }) => `rounded-xl px-2 py-2 ${isActive ? 'bg-accent-violet text-white' : ''}`}
            >
              Security
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => `rounded-xl px-2 py-2 ${isActive ? 'bg-accent-violet text-white' : ''}`}
            >
              Settings
            </NavLink>
            <NavLink
              to="/"
              className={({ isActive }) => `rounded-xl px-2 py-2 ${isActive ? 'bg-accent-violet text-white' : ''}`}
            >
              Home
            </NavLink>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../providers/AuthProvider';
import { useTheme } from '../../providers/ThemeProvider';
import { useVault } from '../../providers/VaultProvider';
import { APP_NAME } from '../../utils/constants';
import Button from '../ui/Button';

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const { isUnlocked, lock } = useVault();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-20 border-b border-white/10 bg-charcoal-950/85 px-4 py-3 backdrop-blur md:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 pt-[var(--safe-top)]">
        <Link to={isAuthenticated ? (isUnlocked ? '/dashboard' : '/unlock') : '/'} className="flex min-w-0 items-center gap-2">
          <img src="/favicon.svg" alt="" className="h-9 w-9 shrink-0 rounded-lg" />
          <div className="min-w-0">
            <p className="whitespace-nowrap font-display text-xl tracking-tight text-white sm:text-2xl">{APP_NAME}</p>
            <p className="hidden truncate text-xs uppercase tracking-[0.2em] text-mist-200/70 sm:block">
              Local-first vault
            </p>
          </div>
        </Link>
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <Button variant="ghost" onClick={toggleTheme} aria-label="Toggle theme">
                {theme === 'light' ? 'Dark' : 'Light'}
              </Button>
              <span className="hidden text-sm text-mist-200 md:inline">{user?.username}</span>
              {isUnlocked ? (
                <Button
                  variant="secondary"
                  onClick={() => {
                    lock();
                    navigate('/unlock');
                  }}
                >
                  Lock
                </Button>
              ) : null}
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
            </>
          ) : (
            <>
              <nav aria-label="Site" className="mr-2 hidden gap-6 text-sm font-medium text-mist-200 md:flex">
                <a href="/#features" className="hover:text-white">Features</a>
                <a href="/#install" className="hover:text-white">Install</a>
                <a href="/#faq" className="hover:text-white">FAQ</a>
              </nav>
              <Link to="/login">
                <Button variant="secondary">Sign in</Button>
              </Link>
              <Link to="/register" className="hidden sm:inline-flex">
                <Button>Create vault</Button>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

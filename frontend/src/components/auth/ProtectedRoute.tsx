import { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../providers/AuthProvider';
import { useVault } from '../../providers/VaultProvider';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isReady } = useAuth();
  if (!isReady) {
    return <p className="text-sm text-mist-200">Restoring session…</p>;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export function RequireUnlock({ children }: { children: ReactNode }) {
  const { isUnlocked } = useVault();
  if (!isUnlocked) {
    return <Navigate to="/unlock" replace />;
  }
  return children;
}

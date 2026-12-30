import { Navigate, Route, Routes } from 'react-router-dom';
import { RequireAuth, RequireUnlock } from '../components/auth/ProtectedRoute';
import Layout from '../components/layout/Layout';
import LandingPage from '../features/auth/LandingPage';
import LoginPage from '../features/auth/LoginPage';
import RegisterPage from '../features/auth/RegisterPage';
import SecurityPage from '../features/security/SecurityPage';
import SettingsPage from '../features/settings/SettingsPage';
import DashboardPage from '../features/vault/DashboardPage';
import MnemonicPage from '../features/vault/MnemonicPage';
import UnlockVaultPage from '../features/vault/UnlockVaultPage';

export default function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/download" element={<Navigate to="/#download" replace />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route
          path="/unlock"
          element={
            <RequireAuth>
              <UnlockVaultPage />
            </RequireAuth>
          }
        />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <RequireUnlock>
                <DashboardPage />
              </RequireUnlock>
            </RequireAuth>
          }
        />
        <Route
          path="/mnemonic"
          element={
            <RequireAuth>
              <RequireUnlock>
                <MnemonicPage />
              </RequireUnlock>
            </RequireAuth>
          }
        />
        <Route
          path="/settings"
          element={
            <RequireAuth>
              <SettingsPage />
            </RequireAuth>
          }
        />
        <Route
          path="/security"
          element={
            <RequireAuth>
              <SecurityPage />
            </RequireAuth>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

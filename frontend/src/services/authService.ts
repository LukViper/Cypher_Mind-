import type { AuthSession, UserProfile, VaultHeader } from '../types';
import { apiRequest } from './apiClient';

export interface RegisterPayload {
  email: string;
  username: string;
  password: string;
  kdf_salt: string;
  kdf_iterations: number;
  kdf_version: string;
  wrapped_vault_key: string;
}

export const AuthService = {
  register(payload: RegisterPayload) {
    return apiRequest<AuthSession>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  login(email: string, password: string) {
    return apiRequest<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },
  refresh(refreshToken: string) {
    return apiRequest<AuthSession>('/auth/refresh', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  },
  logout(refreshToken: string) {
    return apiRequest<void>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  },
  me() {
    return apiRequest<UserProfile>('/auth/me');
  },
  getVaultHeader() {
    return apiRequest<VaultHeader>('/auth/vault-header');
  },
  putVaultHeader(header: Omit<VaultHeader, 'vault_initialized'>) {
    return apiRequest<VaultHeader>('/auth/vault-header', {
      method: 'PUT',
      body: JSON.stringify(header),
    });
  },
  changePassword(currentPassword: string, newPassword: string) {
    return apiRequest<void>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    });
  },
};

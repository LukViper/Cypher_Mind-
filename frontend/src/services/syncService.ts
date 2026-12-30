import { apiRequest } from './apiClient';

/** The hosted site has no sync server unless one is configured at build time. */
export const SYNC_ENABLED = import.meta.env.DEV || Boolean(import.meta.env.VITE_API_URL);

export interface SyncSession {
  access_token: string;
  username: string;
}

export async function registerSyncAccount(username: string, password: string): Promise<SyncSession> {
  return apiRequest<SyncSession>('/sync/register', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginSyncAccount(username: string, password: string): Promise<SyncSession> {
  return apiRequest<SyncSession>('/sync/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function uploadSyncBlob(
  token: string,
  blob: { blobId: string; ciphertext: string; version: number },
): Promise<{ blobId: string; version: number }> {
  return apiRequest('/sync/blob', {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify(blob),
  });
}

export async function downloadSyncBlob(
  token: string,
): Promise<{ blobId: string; ciphertext: string; version: number } | null> {
  return apiRequest('/sync/blob', {
    headers: { Authorization: `Bearer ${token}` },
  });
}

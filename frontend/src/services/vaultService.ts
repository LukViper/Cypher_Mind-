import type { VaultEntryRecord } from '../types';
import { apiRequest } from './apiClient';

export interface VaultWritePayload {
  cipher_payload: string;
  favourite?: boolean;
  category?: string | null;
  icon_identifier?: string | null;
  version?: number;
}

export const VaultService = {
  listEntries(includeDeleted = false) {
    const query = includeDeleted ? '?include_deleted=true' : '';
    return apiRequest<VaultEntryRecord[]>(`/vault/entries${query}`);
  },
  createEntry(payload: VaultWritePayload) {
    return apiRequest<VaultEntryRecord>('/vault/entries', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateEntry(id: string, payload: VaultWritePayload & { version: number }) {
    return apiRequest<VaultEntryRecord>(`/vault/entries/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },
  deleteEntry(id: string) {
    return apiRequest<VaultEntryRecord>(`/vault/entries/${id}`, {
      method: 'DELETE',
    });
  },
  restoreEntry(id: string) {
    return apiRequest<VaultEntryRecord>(`/vault/entries/${id}/restore`, {
      method: 'POST',
    });
  },
};

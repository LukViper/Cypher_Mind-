export interface UserProfile {
  id: string;
  email: string;
  username: string;
  vault_initialized: boolean;
  created_at: string;
  last_login_at?: string | null;
}

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: UserProfile;
}

export interface VaultHeader {
  kdf_salt: string;
  kdf_iterations: number;
  kdf_memory?: number;
  kdf_parallelism?: number;
  kdf_version: string;
  wrapped_vault_key: string;
  vault_initialized: boolean;
}

export interface CipherBlob {
  iv: string;
  ciphertext: string;
}

export interface VaultCustomField {
  label: string;
  value: string;
}

export interface VaultEntrySecret {
  title: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  tags?: string[];
  customFields?: VaultCustomField[];
}

export interface VaultEntryRecord {
  id: string;
  user_id: string;
  cipher_payload: string;
  cipher_version: string;
  kdf_version: string;
  algorithm_version: string;
  favourite: boolean;
  category?: string | null;
  icon_identifier?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_flag: boolean;
}

export interface VaultEntry extends VaultEntrySecret {
  id: string;
  favourite: boolean;
  category?: string | null;
  icon_identifier?: string | null;
  created_at: string;
  updated_at: string;
  version: number;
  deleted_flag: boolean;
}

export const VAULT_CATEGORIES = ['login', 'card', 'identity', 'note', 'other'] as const;
export type VaultCategory = (typeof VAULT_CATEGORIES)[number];

// Shared placeholder type definitions for future domain models.
export interface UserProfile {
  id: string;
  email: string;
  name: string;
}

export interface VaultEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  notes?: string;
}

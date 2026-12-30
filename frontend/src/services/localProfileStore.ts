import type { LocalProfileRecord } from '@cypher-mind/shared';
import { idbDelete, idbGet, idbSet } from './idb';

const PROFILE_KEY = 'profile';
const SESSION_KEY = 'cypher-mind.session';

export async function loadLocalProfile(): Promise<LocalProfileRecord | null> {
  return idbGet<LocalProfileRecord>(PROFILE_KEY);
}

export async function saveLocalProfile(profile: LocalProfileRecord): Promise<void> {
  await idbSet(PROFILE_KEY, profile);
}

export async function clearLocalProfile(): Promise<void> {
  await idbDelete(PROFILE_KEY);
}

export function loadSessionUsername(): string | null {
  return sessionStorage.getItem(SESSION_KEY);
}

export function saveSessionUsername(username: string): void {
  sessionStorage.setItem(SESSION_KEY, username);
}

export function clearSessionUsername(): void {
  sessionStorage.removeItem(SESSION_KEY);
}

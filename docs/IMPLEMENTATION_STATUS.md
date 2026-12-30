# Implementation Status

Audit date: 2026-12-30. Rechecked 2026-12-31. Tests, lint, builds, and typechecks were rerun then.

## Status legend

| Status | Meaning in this document |
|---|---|
| Implemented and verified | Exercised successfully by automated tests, a live API, checks against the deployed site, or the recorded smoke test. |
| Implemented but not verified | Code appears complete. This audit did not run it end to end. |
| Partially implemented | Some of the intended behavior is missing or broken. |
| Planned but not implemented | Described in plans or docs, absent from code. |
| Deprecated or abandoned | Superseded code that remains in the tree. |

This audit did not drive the web UI through sign-in. A smoke test on the live site on 2026-12-30, recorded in `progress.md`, covered sign-up, vault creation, backup export, restore from `/login`, sign-in, and unlock. It was not repeated on 2026-12-31. `progress.md` records manual browser checks on 2026-12-29. Those are cited as "prior manual check" and were not repeated. Issue IDs such as CM-02 refer to [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md).

Unless a section says otherwise, a feature uses no API endpoint and no server database. Client persistence is the `profile` record in IndexedDB.

## Summary

| # | Feature | Status |
|---|---|---|
| 1 | Cryptographic primitives | Implemented and verified |
| 2 | Local authentication (library) | Implemented and verified |
| 3 | Local authentication (web UI) | Implemented and verified (smoke test) |
| 4 | Multi-vault engine (library) | Implemented and verified |
| 5 | Vault setup, unlock, phrase change (web UI) | Implemented but not verified (setup and unlock smoke tested) |
| 6 | Credential management (web UI) | Implemented but not verified |
| 7 | Locking and auto-lock (web) | Implemented but not verified |
| 8 | Master password change (web) | Implemented but not verified |
| 9 | Password generator | Implemented and verified (library) |
| 10 | Mnemonic password creation | Implemented and verified (library) |
| 11 | In-app mnemonic reconstruction | Partially implemented |
| 12 | On-device mnemonic assistance | Partially implemented |
| 13 | Encrypted backup | Implemented and verified (library, web smoke test) |
| 14 | Clipboard auto-clear (web) | Partially implemented |
| 15 | Content Security Policy | Implemented and verified |
| 16 | Security page | Implemented but not verified |
| 17 | Theme switching | Partially implemented |
| 18 | Sync API (backend) | Implemented and verified |
| 19 | Sync client (web) | Partially implemented |
| 20 | Server-side backups | Partially implemented |
| 21 | API rate limiting | Partially implemented |
| 22 | PostgreSQL support | Partially implemented |
| 23 | Android app | Implemented but not verified |
| 24 | Legacy local vault migration | Implemented but not verified |
| 25 | Legacy `/api/auth` and `/api/vault` | Deprecated or abandoned |
| 26 | Capacitor shell | Deprecated or abandoned |
| 27 | External AI assistance | Planned but not implemented (intentionally excluded) |
| 28 | Third-party security review | Planned but not implemented |
| 29 | APK download page and release pipeline | Implemented and verified |
| 30 | iOS app | Planned but not implemented |

## 1. Cryptographic primitives

- **Status:** Implemented and verified.
- **Purpose:** Key derivation, authenticated encryption, randomness.
- **How it works:** `deriveArgon2id` calls `hash-wasm` and `encryptBytes`/`decryptBytes` use Web Crypto AES-GCM, unless a platform injects replacements with `setArgon2Backend` and `setAeadBackend`. `randomUniform` uses rejection sampling.
- **Files:** `packages/shared/src/kdf.ts`, `aead.ts`, `random.ts`, `csprng.ts`, `encoding.ts` in the same directory.
- **Data flow:** string or bytes in, base64 `CipherBlob` out.
- **Dependencies:** `hash-wasm`, WebAssembly, `crypto.subtle` on the web. `CypherNative` on Android.
- **Errors:** Web Crypto exceptions propagate. `parseBlob` throws on missing fields.
- **Security:** Web Crypto keys are non-extractable. All-zero keys, wrong key or IV lengths, and out-of-range KDF parameters are rejected. No associated data binds a blob to its context.
- **Tests:** `kdf.test.ts`, `auth.test.ts`, `security.test.ts`, `backup.test.ts`.
- **Limits:** Requires a secure browser context.

## 2. Local authentication (library)

- **Status:** Implemented and verified.
- **Purpose:** Create a profile and check the master password offline.
- **How it works:** `createLocalProfile` stores an Argon2id verifier and an encrypted empty catalog. `authenticateLocalProfile` checks the verifier, then derives the catalog key. Five failures cause a 30-second lockout.
- **Files:** `packages/shared/src/auth.ts`, `packages/shared/src/validation.ts`.
- **Data flow:** `LocalProfileRecord` in, updated record plus catalog key out. The caller persists the record.
- **Errors:** Returns `{ ok: false, reason: 'locked' | 'invalid' }`. A catalog decryption failure after a valid password throws.
- **Security:** Lockout counters are client-side and can be edited. Minimum password length is 8.
- **Tests:** `auth.test.ts`.

## 3. Local authentication (web UI)

- **Status:** Implemented and verified by a smoke test on the live site.
- **Purpose:** Register, sign in, sign out.
- **How it works:** `register`, `login`, `logout`, `restoreCatalog` in `AuthProvider`. A second registration is refused.
- **Files:** `frontend/src/providers/AuthProvider.tsx`, `frontend/src/features/auth/LoginPage.tsx`, `frontend/src/features/auth/RegisterPage.tsx`, `frontend/src/services/localProfileStore.ts`, `frontend/src/services/idb.ts`, `frontend/src/components/auth/ProtectedRoute.tsx`.
- **Data flow:** form, provider, shared library, IndexedDB.
- **Errors:** Thrown messages are shown under the form. The initial IndexedDB load has no error handler.
- **Security:** After reload, `/settings` and `/security` are reachable without the master password, but backup and sync controls stay hidden until the catalog is opened.
- **Tests:** None for the UI.
- **Limits:** One profile per origin. No way to delete it in the UI.

## 4. Multi-vault engine (library)

- **Status:** Implemented and verified.
- **Purpose:** Independently keyed vaults selected by phrase.
- **How it works:** `createVault` generates a random key and wraps it. `unlockVaultWithPhrase` tries all headers. `saveVaultContents` re-encrypts one payload. `changeVaultPhrase` rewraps one key.
- **Files:** `packages/shared/src/vaultEngine.ts`.
- **Data flow:** Functions return a new `MultiVaultCatalog`.
- **Errors:** Unlock returns `null` for wrong phrase, tampering, or ambiguity. Other functions throw.
- **Security:** The duplicate-phrase error confirms that a guessed phrase opens another vault. Catalog order and sizes are visible with the master password.
- **Tests:** `vaultEngine.test.ts` (12 tests).
- **Limits:** Unlock cost grows linearly with vault count. No vault deletion.

## 5. Vault setup, unlock, phrase change (web UI)

- **Status:** Implemented but not verified as a whole. Vault creation and unlock passed the live smoke test. Additional vaults and phrase change have only a prior manual check.
- **Purpose:** Expose the vault engine.
- **How it works:** `setupVault`, `unlock`, `createAdditionalVault`, `changeSecretPhrase` in `VaultProvider`. An additional vault is created closed.
- **Files:** `frontend/src/providers/VaultProvider.tsx`, `frontend/src/features/vault/UnlockVaultPage.tsx`, `frontend/src/features/settings/SettingsPage.tsx`.
- **Errors:** Generic unlock error. Other errors show the library message.
- **Security:** Phrase change does not ask for the current phrase. No limit on phrase attempts.
- **Tests:** None for the UI.

## 6. Credential management (web UI)

- **Status:** Implemented but not verified (prior manual check).
- **Purpose:** Store and find credentials.
- **How it works:** `DashboardPage` filters in memory by text, category, favourite, and deleted state. `VaultEntryForm` parses comma-separated tags and `label: value` custom fields. Deletion is soft.
- **Files:** `frontend/src/features/vault/DashboardPage.tsx`, `frontend/src/components/vault/VaultEntryForm.tsx`, `frontend/src/components/vault/VaultEntryCard.tsx`, `frontend/src/components/vault/VaultList.tsx`, `frontend/src/types/index.ts`.
- **Data flow:** form, `persistContents`, `commitCatalog`, IndexedDB.
- **Errors:** Form errors are shown. Delete, restore, and favourite have no error handling.
- **Security:** The form shows the password in clear text. Custom fields and notes are never masked.
- **Tests:** None for the UI. `security.test.ts` checks that tags and custom fields are absent from ciphertext.
- **Limits:** No permanent delete. See CM-20 for UI edge cases.

## 7. Locking and auto-lock (web)

- **Status:** Implemented but not verified.
- **Purpose:** Drop decrypted data.
- **How it works:** `lock()` zeroes the vault key. An idle timer (default 5 minutes, range 1 to 30) resets on click, key, touch, and mouse movement. Logout and `beforeunload` also lock.
- **Files:** `frontend/src/providers/VaultProvider.tsx`.
- **Limits:** The catalog key remains in memory after lock. The browser does not lock when the tab is hidden. `visibilitychange` is not handled, and background locking exists only for Capacitor.

## 8. Master password change (web)

- **Status:** Implemented but not verified.
- **Purpose:** Rotate the master password without touching vault keys.
- **How it works:** `changeMasterPassword` in `AuthProvider` builds a new profile with new salts and calls `reencryptCatalog`.
- **Files:** `frontend/src/providers/AuthProvider.tsx`, `packages/shared/src/auth.ts`.
- **Errors:** Wrong current password shows "Invalid credentials".
- **Tests:** Only `reencryptCatalog` is used inside `vaultEngine.test.ts`. The change flow has no test.
- **Limits:** Seven Argon2id runs. The new `catalogSalt` makes earlier sync blobs unreadable (CM-02).

## 9. Password generator

- **Status:** Implemented and verified for the library. UI not verified in this audit.
- **Purpose:** Generate random passwords and passphrases.
- **How it works:** `generatePassword` guarantees one character per selected class. `generatePassphrase` draws from 320 words. `strengthFromEntropy` maps bits to labels.
- **Files:** `packages/shared/src/password.ts`, `packages/shared/src/wordlist.ts`, `frontend/src/components/vault/PasswordGenerator.tsx`.
- **Errors:** Throws if length is below the number of classes. With no class selected it falls back to lowercase.
- **Security:** The entropy estimate assumes uniform sampling over valid strings, which slightly differs from the actual method.
- **Tests:** `password.test.ts`.
- **Limits:** The default 6-word passphrase is about 53 bits ("fair"). The number option in passphrase mode follows a checkbox hidden in that mode.

## 10. Mnemonic password creation

- **Status:** Implemented and verified for the library. UI not verified in this audit (prior manual check).
- **Purpose:** Produce a memorable password linked to personal cues.
- **How it works:** `createMnemonicSession` picks 3 of 10 themes. `createMnemonicPassword` draws 9 unique words, a two-digit number, and a symbol, then builds a fixed-template story. The password is `w1-...-w9-NN!`.
- **Files:** `packages/shared/src/themes.ts`, `packages/shared/src/mnemonic.ts`, `packages/shared/src/mnemonicPassword.ts`, `frontend/src/features/vault/MnemonicPage.tsx`, `mobile/src/screens/GeneratorScreen.tsx`.
- **Data flow:** Answers stay in component state. The password and optional recipe go through `createEntry`.
- **Errors:** Throws when an answer is empty.
- **Security:** Answers do not affect the password. Reported entropy is 84.5 bits. Sampling without replacement gives about 84.4.
- **Tests:** `mnemonic.test.ts`.
- **Limits:** The recipe `salt` is unused in construction. Long passphrases may exceed site limits.

## 11. In-app mnemonic reconstruction

- **Status:** Partially implemented.
- **Purpose:** Rebuild the password from a stored recipe, as described in `docs/mnemonic-password-design.md`.
- **How it works:** `reconstructMnemonicPassword` and `parseMnemonicRecipe` exist. The UI only writes the recipe as text into `notes`.
- **Tests:** `mnemonic.test.ts` covers reconstruction. `parseMnemonicRecipe` has no caller.
- **Limits:** No UI reads the recipe back. The stored password itself is the practical recovery path.

## 12. On-device mnemonic assistance

- **Status:** Partially implemented.
- **Purpose:** Optional local phrasing help.
- **How it works:** `enhanceLocally` selects alternate templates in `generateMnemonic`, but `createMnemonicPassword` always supplies nine words, which forces the single fixed story.
- **Limits:** The checkbox on `MnemonicPage` has no visible effect.

## 13. Encrypted backup

- **Status:** Implemented and verified for the library. The web export and restore flow passed a smoke test on the live site. Android flows are unverified.
- **Purpose:** Move or safeguard the whole profile across web and Android.
- **How it works:** `createEncryptedBackup` wraps the profile in a `cypher-mind-backup-v1` file. `parseBackup` checks the format and KDF bounds. `restoreEncryptedBackup` decrypts, validates the profile fields, and resets lockout counters.
- **Files:** `packages/shared/src/backup.ts`, `frontend/src/components/auth/RestoreBackup.tsx`, `frontend/src/features/settings/SettingsPage.tsx`, `mobile/App.tsx`, `mobile/src/screens/SettingsScreen.tsx`.
- **Data flow:** Exported as `cypher-mind-backup.json`. Restore is offered before sign-in and in Settings on both clients. `RestoreBackup` locks the vault and signs out before saving.
- **Errors:** "Invalid backup file", "Unsupported key derivation parameters", "Unable to open the backup".
- **Security:** Overwriting an existing profile asks for confirmation. Anyone at the sign-in screen can replace the profile with their own backup. The web export form does not ask to confirm the passphrase.
- **Tests:** `backup.test.ts`, `security.test.ts`. The latter backs up an empty catalog, so its leak checks on the backup are weak (CM-24).
- **Limits:** Manual only. 10 MiB import limit, except on the web Settings page.

## 14. Clipboard auto-clear (web)

- **Status:** Partially implemented.
- **How it works:** `copyWithAutoClear` in `frontend/src/utils/clipboard.ts` waits 30 seconds, reads the clipboard, and clears it if unchanged.
- **Errors:** Read failures are ignored. Write failures are unhandled by callers.
- **Limits:** Does nothing when clipboard read is denied, the page is unfocused in many browsers, or the page reloads. `MnemonicPage` shows "Copied" even if the API is missing.

## 15. Content Security Policy

- **Status:** Implemented and verified.
- **How it works:** `cspPlugin` in `frontend/vite.config.ts` rewrites the meta tag in `frontend/index.html`. `vite preview` and `vercel.json` send the policy as a header.
- **Evidence:** The earlier policy blocked WebAssembly. After `'wasm-unsafe-eval'` was added, compilation succeeded in the served production build. On 2026-12-31 the live site sent the same policy as `vercel.json`.
- **Limits:** The policy is duplicated in two files. `vercel.json` does not include a `VITE_API_URL` origin (CM-28).

## 16. Security page

- **Status:** Implemented but not verified (prior manual check).
- **How it works:** `frontend/src/features/security/SecurityPage.tsx` shows session state and static guidance.

## 17. Theme switching

- **Status:** Partially implemented.
- **How it works:** `frontend/src/providers/ThemeProvider.tsx` toggles the `dark` class and stores the choice.
- **Limits:** No component uses `dark:` variants. "Light" only changes the body background to another dark color in `frontend/src/styles/index.css`.

## 18. Sync API (backend)

- **Status:** Implemented and verified.
- **Purpose:** Store opaque blobs for a separate sync account.
- **How it works:** `register_sync` and `login_sync` issue a JWT. `put_blob` upserts. `get_blob` returns the newest blob.
- **Files:** `backend/app/api/routers/sync.py`, `backend/app/schemas/sync.py`, `backend/app/core/security.py`.
- **Endpoints:** `POST /api/sync/register`, `POST /api/sync/login`, `PUT /api/sync/blob`, `GET /api/sync/blob`.
- **Database:** `sync_accounts`, `sync_blobs`.
- **Errors:** 400, 401, 409, 422, 429 with a `detail` field.
- **Security:** `assert_opaque_ciphertext` only checks JSON shape. No size limit, no token revocation, no account deletion.
- **Tests:** `backend/tests/test_sync.py`. Login and stale-version rejection were checked manually against a live server.
- **Limits:** Equal versions overwrite. No history.

## 19. Sync client (web)

- **Status:** Partially implemented.
- **Purpose:** Move the encrypted catalog between devices.
- **How it works:** Buttons in `SettingsPage` call `frontend/src/services/syncService.ts`. Each action signs in again. `SYNC_ENABLED` hides the section in production builds unless `VITE_API_URL` is set.
- **Data flow:** See [ARCHITECTURE.md](ARCHITECTURE.md#sync).
- **Errors:** `ApiError` messages. 422 validation arrays fall back to status text.
- **Tests:** None. Prior manual check covered upload only.
- **Limits:** Download can brick the profile (CM-02). Version is always 1 (CM-07). The local username is sent as `blobId`.

## 20. Server-side backups

- **Status:** Partially implemented.
- **How it works:** `POST /api/sync/backup` appends to `encrypted_backups`. `GET /api/sync/backup` returns the latest.
- **Tests:** `backend/tests/test_sync.py`, using a hand-made payload.
- **Limits:** No client calls it. A real `cypher-mind-backup-v1` file is rejected with 400 because it has no top-level `ciphertext` (CM-08).

## 21. API rate limiting

- **Status:** Partially implemented.
- **How it works:** `RateLimiter` in `backend/app/core/rate_limit.py`. 120 requests per minute for `/api/*`, 20 per minute for sync auth.
- **Tests:** `backend/tests/test_rate_limit.py` (unit only). The 429 response was observed live.
- **Limits:** Trusts any `X-Forwarded-For` header. Per process, in memory, never evicts keys. Sync routes count twice. Legacy login has no stricter limit (CM-05).

## 22. PostgreSQL support

- **Status:** Partially implemented.
- **How it works:** `psycopg[binary]` is a dependency and `DATABASE_URL` accepts a PostgreSQL URL.
- **Tests:** None. Only offline SQL generation was run.
- **Limits:** Migration `20261229_vault_header` emits `ALTER COLUMN version TYPE INTEGER` without `USING`, which PostgreSQL rejects for a varchar column (CM-09).

## 23. Android app

- **Status:** Implemented but not verified. The signed 1.0.0 APK builds but has not been run on a device or emulator.
- **Purpose:** Offline Android client.
- **How it works:** `mobile/App.tsx` handles registration, login, optional biometric check, vault creation and unlock, entry CRUD, phrase change, backup, and locking. `verifyCrypto` runs a known-answer test at startup.
- **Files:** `mobile/index.ts`, `mobile/App.tsx`, `mobile/src/polyfill.ts`, `mobile/src/native.ts`, `mobile/src/secureStorage.ts`, `mobile/src/ui.tsx`, `mobile/src/screens/`, `mobile/modules/cypher-native/`.
- **Data flow:** Screen, `run`, `persist`, `saveMobileProfile`, encrypted file.
- **Dependencies:** Expo 58, Bouncy Castle 1.87, `javax.crypto`.
- **Errors:** `fatal` screen if crypto is unavailable. `broken` screen with restore or erase if storage is unreadable. Other errors appear in a banner.
- **Security:** Biometrics are an optional UI gate and are skipped if no longer enrolled. Android backup is disabled. Keys cross the native bridge as base64 strings.
- **Tests:** `npm run typecheck` passed. The self-test vectors were reproduced on a desktop JVM with the same crypto calls.
- **Limits:** See CM-23. Does not run in Expo Go. The release build warns that `userInterfaceStyle` needs `expo-system-ui`, which is not installed.

## 24. Legacy local vault migration

- **Status:** Implemented but not verified (prior manual check). `migrateLegacyVault` itself is unit tested.
- **How it works:** If IndexedDB key `vault` exists, `setupVault` decrypts it with `CryptoService.unlockVaultKey` and `decryptSecret`.
- **Files:** `frontend/src/services/localVaultStore.ts`, `frontend/src/services/cryptoService.ts`.
- **Limits:** The legacy record is deleted before the new catalog is saved. Only `argon2id` headers are accepted. If a legacy record coexists with existing vaults, the unlock page stays in setup mode (CM-14).

## 25. Legacy `/api/auth` and `/api/vault`

- **Status:** Deprecated or abandoned. Still mounted and covered by passing tests.
- **How it works:** Email accounts with rotating refresh tokens and per-entry ciphertext CRUD with optimistic versioning.
- **Files:** `backend/app/api/routers/auth.py`, `backend/app/api/routers/vault.py`, `backend/app/application/`, `frontend/src/services/authService.ts`, `frontend/src/services/vaultService.ts`.
- **Database:** `users`, `refresh_tokens`, `vault_entries`.
- **Tests:** `backend/tests/test_auth.py`, `backend/tests/test_vault.py`. Logout and change-password are untested.
- **Limits:** No active client. Stores category and favourite in plaintext. Requires `kdf_iterations >= 100000`, which is incompatible with Argon2id iteration counts.

## 26. Capacitor shell

- **Status:** Deprecated or abandoned per `plan.md`.
- **Files:** `frontend/capacitor.config.ts`, `frontend/android/`, `frontend/ios/`, `frontend/src/native/bootstrap.ts`, `frontend/src/services/storageService.ts`.
- **Limits:** Template projects only. The Android manifest allows cleartext traffic and backups. Capacitor code is still bundled into the web app.

## 27 and 28. Not implemented

- External AI assistance: excluded by `plan.md` and `progress.md`.
- Third-party security review of the deniability design: listed as outstanding in `progress.md`.

## 29. APK download page and release pipeline

- **Status:** Implemented and verified.
- **Purpose:** Distribute a signed APK and host the web vault.
- **How it works:** `mobile/scripts/build-apk.sh` builds and signs the APK and writes `frontend/src/release.json`. `LandingPage` renders it. Pushing to `master` triggers a Vercel build, which verifies the checksum with `frontend/scripts/verify-apk.mjs` and publishes the site.
- **Files:** Those above plus `mobile/plugins/withReleaseBuild.js`, `vercel.json`, `frontend/src/features/auth/LandingPage.tsx`.
- **Evidence:** Live at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app). Routes, security headers, and the downloaded APK checksum were confirmed on 2026-12-30 and again on 2026-12-31.
- **Errors:** The build stops if the signing key is missing or differs from the recorded certificate. Deployment stops if the APK is missing or its checksum differs.
- **Tests:** None automated.
- **Limits:** APK builds happen manually on one machine. Web deployment is automatic from Git. See CM-28, CM-30, and CM-32.

## 30. iOS app

- **Status:** Planned but not implemented. `plan.md` includes iOS and `mobile/app.json` has iOS settings, but the native module is Android-only, so iOS would stop at the `fatal` screen.

## Unused and duplicated code

| Item | Notes |
|---|---|
| `frontend/src/services/authService.ts`, `vaultService.ts` | Never imported |
| `frontend/src/hooks/`, `frontend/src/services/storageService.ts` | Never imported by the app |
| `configureApiAuth`, `setApiBaseUrl`, `clearLocalProfile` | No callers |
| `createVaultHeader`, `rewrapVaultKey`, `encryptSecret` | No callers |
| `needsVaultSetup`, `refresh` in `VaultProvider` | Not consumed by any page |
| `formatLabel`, `formatDate`, `DEFAULT_ROUTE` | Unused |
| `hash-wasm`, `react-native-get-random-values` in `mobile/package.json` | No longer used by mobile code |
| `looksLikePlaintextSecret`, `parseMnemonicRecipe`, `mnemonicContainsPassword` | No callers anywhere |
| `backend/app/domain/`, `backend/app/providers/`, `backend/app/repositories/`, `alembic_init.py` | Unused scaffolding. `alembic_init.py` points at a path that does not exist. |
| `APP_ENV` | Validated but never read |
| `VaultEntrySecret`, `CipherBlob` in `frontend/src/types/index.ts` | Duplicate shared types |
| `asMultiVaultCatalog` and `toCatalog` | Duplicated. The web copy hardcodes KDF defaults. |
| Entry form parsing and mnemonic notes format | Duplicated between web and mobile |

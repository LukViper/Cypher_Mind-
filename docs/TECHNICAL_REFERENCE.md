# Technical Reference

Audit date: 2026-12-30. Rechecked 2026-12-31. Installed versions come from the local `node_modules` and `.venv`.

## Technology stack

| Area | Technology | Declared | Installed |
|---|---|---|---|
| Shared | `hash-wasm` | ^4.12.0 | 4.13.0 |
| Shared | `vitest` | ^2.1.8 | 2.1.9 |
| Shared, web | `typescript` | ^5.6.3 | 5.9.3 |
| Web | `react`, `react-dom` | ^18.3.1 | 18.3.1 |
| Web | `react-router-dom` | ^7.18.8 | 7.18.8 |
| Web | `vite` | ^5.4.10 | 5.4.21 |
| Web | `tailwindcss` | ^3.4.15 | 3.4.19 |
| Web | `@fontsource/ibm-plex-sans`, `@fontsource/space-grotesk` | ^6.0.1 | 6.0.1 |
| Web | `eslint` | ^8.57.1 | 8.57.1 |
| Web (legacy) | `@capacitor/core` and plugins | ^6 | 6.2.4 |
| Mobile | `expo` | ~58.1.5 | 58.1.5 |
| Mobile | `react` / `react-native` | 19.3.0 / 0.88.2 | same |
| Mobile | `typescript` | ~6.0.3 | 6.0.3 |
| Mobile (Android) | `org.bouncycastle:bcprov-jdk18on` | 1.87 | n/a |
| Backend | FastAPI / Uvicorn | 0.115.0 / 0.32.0 | same (Starlette 0.38.6) |
| Backend | SQLAlchemy / Alembic | 2.0.46 / 1.14.0 | same |
| Backend | Pydantic / pydantic-settings | 2.13.4 / 2.7.1 | same |
| Backend | argon2-cffi / PyJWT | 23.1.0 / 2.15.0 | same |
| Backend | psycopg[binary] | 3.2.13 | same |
| Backend tests | pytest / httpx | 8.3.3 / 0.27.2 | same |

Full lists: `packages/shared/package.json`, `frontend/package.json`, `mobile/package.json`, `backend/requirements.txt`. Mobile also uses `expo-crypto`, `expo-file-system`, `expo-local-authentication`, `expo-screen-capture`, `expo-secure-store`, and `expo-status-bar`. `hash-wasm` and `react-native-get-random-values` remain declared in `mobile/package.json` but are unused.

## Scripts

| Directory | Command | Action |
|---|---|---|
| `packages/shared` | `npm test` | `vitest run` |
| `frontend` | `npm run dev` | Vite dev server on `0.0.0.0:5173` |
| `frontend` | `npm run build` | `tsc -b && vite build` into `frontend/dist` |
| `frontend` | `npm run lint` | ESLint, zero warnings allowed |
| `frontend` | `npm run preview` | Serve `dist` with security headers |
| `frontend` | `npm run build:vercel` | `scripts/verify-apk.mjs` then `npm run build`. Run by Vercel. |
| `frontend` | `npm run cap:sync` | Build and sync the legacy Capacitor shell |
| `mobile` | `npm start` | Expo dev server for an installed native build |
| `mobile` | `npm run android` | `expo run:android` |
| `mobile` | `npm run ios` | `expo run:ios`. Unsupported, no native module. |
| `mobile` | `npm run web` | Unsupported. `react-native-web` is not installed. |
| `mobile` | `npm run build:apk` | `scripts/build-apk.sh` |
| `mobile` | `npm run typecheck` | `tsc --noEmit` |

## Configuration

### Backend (`backend/app/core/config.py`)

Read from the environment or from `.env` in the working directory. Names are case-insensitive and unknown names are ignored.

| Variable | Default | Purpose |
|---|---|---|
| `APP_NAME` | `Cypher-Mind API` | API title |
| `APP_ENV` | `development` | `development`, `testing`, or `production`. Not used anywhere. |
| `DEBUG` | `true` | FastAPI debug mode |
| `DATABASE_URL` | `sqlite:///./ciphermind.db` | SQLAlchemy URL, also used by Alembic |
| `LOG_LEVEL` | `INFO` | Python logging level |
| `JWT_SECRET` | Public development value in source | **Secret.** Signs all access tokens. |
| `JWT_ALGORITHM` | `HS256` | JWT algorithm. Absent from `.env.example`. |
| `JWT_ACCESS_TTL_MINUTES` | `15` | Access token lifetime |
| `JWT_REFRESH_TTL_DAYS` | `7` | Legacy refresh token lifetime |
| `CORS_ORIGINS` | Local Vite and Capacitor origins | Comma-separated allowed origins |

### Web

| Variable | When read | Default | Purpose |
|---|---|---|---|
| `CIPHERMIND_API_PROXY` | Dev server start, process environment only | `http://127.0.0.1:8000` | Target of the Vite `/api` proxy |
| `VITE_API_URL` | Build time | `/api` | API base URL including `/api`. Setting it enables sync in production builds. If it is an absolute URL in the process environment, `vite.config.ts` adds its origin to the CSP. |

### Android release build (`mobile/scripts/build-apk.sh`)

| Variable | Default | Purpose |
|---|---|---|
| `ANDROID_HOME` | `$HOME/Android/Sdk` | Android SDK location |
| `CYPHER_KEY_DIR` | `$HOME/.cypher-mind/signing` | Holds `release.keystore` and its password file |
| `CYPHER_ABIS` | `arm64-v8a,armeabi-v7a,x86_64` | Native architectures |
| `CYPHER_WORKERS` | `3` | Parallel Gradle workers |
| `CYPHER_NEW_KEY` | unset | `1` allows replacing a missing or different signing key |
| `CYPHER_KEYSTORE`, `CYPHER_KEY_ALIAS`, `CYPHER_KEYSTORE_PASSWORD` | Set by the script | **Secret** signing inputs read by Gradle |

## Shared library API

All exports are re-exported from `packages/shared/src/index.ts`.

| Module | Key exports |
|---|---|
| `kdf.ts` | `DEFAULT_ARGON2_PARAMS`, `deriveArgon2id`, `createAuthVerifier`, `verifyMasterPassword`, `setArgon2Backend`, `assertSafeArgon2Params` |
| `aead.ts` | `encryptBytes`, `decryptBytes`, `encryptJson`, `decryptJson`, `serializeBlob`, `parseBlob`, `setAeadBackend` |
| `random.ts`, `csprng.ts` | `randomBytes`, `randomId`, `randomUniform`, `shuffleInPlace`, `pickRandom`, `pickUnique` |
| `encoding.ts` | `utf8Encode`, `utf8Decode`, `bytesToBase64`, `base64ToBytes`, `asBufferSource` |
| `validation.ts` | `validateUsername` (3–32 of `[a-zA-Z0-9._-]`), `validateMasterPassword` (8–128), `validateSecretPhrase` (8–128 after trim; the phrase itself is used untrimmed) |
| `auth.ts` | `createLocalProfile`, `authenticateLocalProfile`, `isProfileLocked`, `reencryptCatalog` |
| `vaultEngine.ts` | `createVault`, `unlockVaultWithPhrase`, `saveVaultContents`, `changeVaultPhrase`, `phraseOpensAnyVault`, `migrateLegacyVault`, `wipeBytes`, `emptyCatalog`, `assessCatalogMetadata`, `decryptVaultPayload` |
| `password.ts` | `generatePassword`, `generatePassphrase`, `estimatePasswordEntropy`, `estimatePassphraseEntropy`, `strengthFromEntropy` |
| `themes.ts` | `THEME_CATALOG` (10 themes, 3 questions each), `selectThemes`, `selectQuestions` |
| `mnemonic.ts` | `createMnemonicSession`, `regenerateThemes`, `regenerateQuestions`, `generateMnemonic` |
| `mnemonicPassword.ts` | `createMnemonicPassword`, `createMnemonicPasswordRecipe`, `reconstructMnemonicPassword`, `serializeMnemonicRecipe`, `parseMnemonicRecipe`, `estimateMnemonicPasswordEntropy` |
| `backup.ts` | `BACKUP_FORMAT`, `createEncryptedBackup`, `restoreEncryptedBackup`, `serializeBackup`, `parseBackup` |

Constants: lockout after 5 failures for 30 s. Strength thresholds 40, 60, 80 bits. Word list 320 words. Mnemonic symbols `!@#$%&*?`. Backup passphrase minimum 8 characters. Accepted Argon2id ranges: memory 8,192–262,144 KiB, iterations 1–10, parallelism 1–8, output exactly 32 bytes.

## Client data formats

```ts
// packages/shared/src/auth.ts
LocalProfileRecord { username, authSalt, authVerifier, catalogSalt,
  encryptedCatalog, kdf: Argon2Params, failedAttempts, lockedUntil, createdAt }

// packages/shared/src/kdf.ts
Argon2Params { memorySize /* KiB */, iterations, parallelism, hashLength }

// packages/shared/src/vaultEngine.ts
MultiVaultCatalog { version: 2, vaults: VaultHeaderRecord[], payloads: Record<vaultId, blob> }
VaultHeaderRecord { vaultId, kdfSalt, wrappedVaultKey, kdf }
VaultContents { entries: VaultStoredEntry[] }
VaultStoredEntry { id, title, username, password, url?, notes?, tags?,
  customFields?: { label, value }[], favourite, category?, created_at, updated_at,
  version, deleted_flag }

// packages/shared/src/mnemonicPassword.ts
MnemonicPasswordRecipe { version: 'CM-MNEMONIC-v1', salt, words[9], number, symbol }

// packages/shared/src/backup.ts
EncryptedBackupFile { format: 'cypher-mind-backup-v1', createdAt, kdf, salt, payload }
```

Categories used by the web UI: `login`, `card`, `identity`, `note`, `other`.

### Storage keys

| Store | Key | Content |
|---|---|---|
| IndexedDB `cypher-mind` v1, store `kv` | `profile` | `LocalProfileRecord` |
| Same | `vault` | Legacy `{ header, entries }` |
| `sessionStorage` | `cypher-mind.session` | Username |
| `localStorage` | `cypher-mind.theme` | `light` or `dark` |
| `localStorage` | `cypher-mind.auto_lock_minutes` | Number |
| `localStorage` | `ciphermind.api_url` | API base override (no UI sets it) |
| SecureStore (mobile) | `cypher-mind.device-key` | Base64 device key |
| SecureStore (mobile) | `cypher-mind.biometric-gate` | `1` or `0` |
| Documents dir (mobile) | `cypher-mind-profile.json` | Profile encrypted with the device key |
| Documents dir (mobile) | `cypher-mind-profile.prev.json` | Previous copy, kept only during a write |

## Frontend modules

| File | Exports |
|---|---|
| `frontend/src/providers/AuthProvider.tsx` | `useAuth`: `login`, `register`, `logout`, `restoreCatalog`, `getCatalog`, `commitCatalog`, `changeMasterPassword`, `hasCatalogSession` |
| `frontend/src/providers/VaultProvider.tsx` | `useVault`: `unlock`, `setupVault`, `createAdditionalVault`, `changeSecretPhrase`, `lock`, entry CRUD, `autoLockMinutes` |
| `frontend/src/providers/ThemeProvider.tsx` | `useTheme` |
| `frontend/src/components/auth/RestoreBackup.tsx` | `RestoreBackup` |
| `frontend/src/release.json` | `version`, `file`, `sizeBytes`, `sha256`, `certificateSha256`, `releasedAt`, `minAndroid` |
| `frontend/src/components/auth/ProtectedRoute.tsx` | `RequireAuth`, `RequireUnlock` |
| `frontend/src/components/ui/Button.tsx`, `Field.tsx` | `Button`, `Field`, `TextInput`, `TextArea`, `SelectInput` |
| `frontend/src/components/vault/VaultEntryCard.tsx` | `VaultEntryCard`, `VaultEntryDetail` |
| `frontend/src/services/apiClient.ts` | `apiRequest`, `ApiError`, `getApiBaseUrl` |
| `frontend/src/services/syncService.ts` | `SYNC_ENABLED`, `registerSyncAccount`, `loginSyncAccount`, `uploadSyncBlob`, `downloadSyncBlob` |
| `frontend/src/services/cryptoService.ts` | `CryptoService` wrapper and legacy helpers |
| `frontend/src/services/idb.ts` | `idbGet`, `idbSet`, `idbDelete` |
| `frontend/src/utils/clipboard.ts` | `copyWithAutoClear` |

## Mobile modules

| File | Contents |
|---|---|
| `mobile/App.tsx` | Session, navigation, `run`, `persist`, auth and vault handlers |
| `mobile/src/polyfill.ts` | Crypto globals, backend injection, `verifyCrypto` |
| `mobile/src/native.ts` | `CypherNative`, `requireNative`, `copySecret` |
| `mobile/src/secureStorage.ts` | `loadMobileProfile`, `saveMobileProfile`, `clearMobileProfile`, `loadBiometricGate`, `saveBiometricGate` |
| `mobile/src/screens/EntryScreens.tsx` | `VaultList`, `EntryDetail`, `EntryForm` |
| `mobile/src/screens/GeneratorScreen.tsx` | `GeneratorScreen` |
| `mobile/src/screens/SettingsScreen.tsx` | `SettingsScreen`, `RestoreForm` |
| `mobile/src/ui.tsx` | `Card`, `Copy`, `Field`, `Button`, `Row`, `Toggle`, styles |
| `mobile/modules/cypher-native/` | Kotlin module: `argon2id`, `aesGcmEncrypt`, `aesGcmDecrypt`, `copySecret`, `saveTextFile`, `openTextFile` |
| `mobile/plugins/withReleaseBuild.js` | Config plugin for release signing and minification |

## Release artifacts

| Item | Value |
|---|---|
| Android package | `com.cyphermind.app` |
| Published version | 1.0.0, `versionCode` 1, set in `mobile/app.json` |
| Android SDK levels | Minimum 24, target 36, compile 37 (read from the 1.0.0 APK) |
| ABIs | `arm64-v8a`, `armeabi-v7a`, `x86_64` |
| Permissions in the APK | `INTERNET`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, `VIBRATE`, `DETECT_SCREEN_CAPTURE`, and an app-internal receiver permission |
| APK locations | `frontend/public/downloads/` (tracked by Git) and `mobile/release/` (ignored) |
| Checksums | `frontend/src/release.json` |
| Hosting | Vercel project `cypher-mind` |
| Deployment | Git integration. `master` is production. Config in `vercel.json` at the repository root. |

## Backend modules

| File | Contents |
|---|---|
| `backend/app/main.py` | `app`, CORS, `rate_limit_middleware`, `/health` |
| `backend/app/api/router.py` | Mounts the four routers |
| `backend/app/api/routers/sync.py` | Sync handlers, `get_sync_account`, `assert_opaque_ciphertext` |
| `backend/app/core/security.py` | `hash_password`, `verify_password`, `create_access_token`, `decode_access_token`, refresh helpers |
| `backend/app/core/rate_limit.py` | `RateLimiter`, `auth_limiter` (20/60 s), `api_limiter` (120/60 s), `client_key` |
| `backend/app/core/database.py` | `Base`, `engine`, `SessionLocal` |
| `backend/app/dependencies/dependencies.py` | `get_db`, `get_current_user` |
| `backend/app/application/auth_service.py` | `AuthService` (legacy) |
| `backend/app/application/vault_service.py` | `VaultService` (legacy) |
| `backend/app/infrastructure/database/models.py` | ORM models |
| `backend/app/infrastructure/database/repositories.py` | Legacy repositories |

## HTTP API

Interactive docs are at `/docs` and `/openapi.json` (FastAPI defaults, enabled in all environments). Errors use `{"detail": ...}`. Validation errors return 422. Authenticated routes expect `Authorization: Bearer <token>`.

### Health

| Method and path | Response |
|---|---|
| `GET /health` | `{"status": "ok", "service": "Cypher-Mind"}` |
| `GET /api/health` | Same. Exempt from rate limiting. |

Neither checks the database.

### Sync (`/api/sync`)

| Method and path | Auth | Request | Success | Errors |
|---|---|---|---|---|
| `POST /register` | No | `{username, password}` | 201 `{access_token, username}` | 409 taken, 429 |
| `POST /login` | No | `{username, password}` | 200 `{access_token, username}` | 401, 429 |
| `PUT /blob` | Yes | `{blobId, ciphertext, version}` | 200 same shape | 400, 401, 409 if version is lower |
| `GET /blob` | Yes | none | 200 newest blob or `null` | 401 |
| `POST /backup` | Yes | `{ciphertext}` | 201 `{ciphertext}` | 400, 401 |
| `GET /backup` | Yes | none | 200 latest or `null` | 401 |

Constraints: `username` 3–32, `password` 8–128, `blobId` 1–100, `version >= 1`, `ciphertext` at least 8 characters. `ciphertext` must be a JSON object string with a top-level `ciphertext` key and must not contain the keys `password`, `secretPhrase`, `masterPassword`, or `answers`.

### Legacy auth (`/api/auth`)

| Method and path | Auth | Request | Success |
|---|---|---|---|
| `POST /register` | No | `email`, `username`, `password`, `kdf_salt`, `kdf_iterations` (>= 100000), `kdf_version`, `wrapped_vault_key` | 201 `AuthResponse` |
| `POST /login` | No | `email`, `password` | 200 `AuthResponse` |
| `POST /refresh` | No | `refresh_token` | 200 `AuthResponse`, old token revoked |
| `POST /logout` | No | `refresh_token` | 204 |
| `GET /me` | Yes | none | 200 `UserProfile` |
| `POST /change-password` | Yes | `current_password`, `new_password` | 204, refresh tokens revoked |
| `GET /vault-header` | Yes | none | 200 header, or 404 |
| `PUT /vault-header` | Yes | header fields | 200 header |

### Legacy vault (`/api/vault`, all authenticated)

| Method and path | Behavior |
|---|---|
| `GET /entries` | List. Query: `include_deleted`, `category`, `favourite`. |
| `POST /entries` | Create (201). Requires `cipher_payload`. |
| `GET /entries/{entry_id}` | Read, including deleted. 404 if not owned. |
| `PUT /entries/{entry_id}` | Update. `version` must match or 409. |
| `DELETE /entries/{entry_id}` | Soft delete, returns the entry. |
| `POST /entries/{entry_id}/restore` | Restore. |

## Database schema

Defined in `backend/app/infrastructure/database/models.py`. All primary keys are 36-character UUID strings. Timestamps are timezone-aware.

| Table | Columns |
|---|---|
| `sync_accounts` | `id`, `username` (100, unique), `password_hash`, `created_at` |
| `sync_blobs` | `id`, `account_id` FK, `blob_id` (100), `ciphertext`, `version` (int), `updated_at`. Unique on (`account_id`, `blob_id`). |
| `encrypted_backups` | `id`, `account_id` FK, `ciphertext`, `created_at` |
| `users` | `id`, `email` (unique), `username` (unique), `password_hash`, `kdf_salt`, `kdf_iterations`, `kdf_version`, `wrapped_vault_key`, `vault_initialized`, `created_at`, `updated_at`, `last_login_at` |
| `vault_entries` | `id`, `user_id` FK, `cipher_payload`, `cipher_version`, `kdf_version`, `algorithm_version`, `favourite`, `category`, `icon_identifier`, `created_at`, `updated_at`, `version`, `deleted_flag` |
| `refresh_tokens` | `id`, `user_id` FK, `token_hash` (SHA-256, unique), `expires_at`, `revoked_at` |

### Migrations (`backend/alembic/versions/`)

1. `20260724_initial_schema`: `users`, `vault_entries`, `refresh_tokens`.
2. `20261229_vault_header`: vault header columns on `users`, `vault_entries.version` changed to integer.
3. `20261229_sync_blobs`: the three sync tables.

The application never creates tables itself. `alembic check` reports one drift: the model declares `ix_vault_entries_deleted_flag`, which no migration creates.

## Tests

All tests passed on 2026-12-31.

| Suite | Files | Count |
|---|---|---|
| Shared (Vitest, Node) | `auth` 5, `backup` 3, `kdf` 1, `mnemonic` 10, `password` 5, `security` 3, `vaultEngine` 12 | 39 |
| Backend (pytest) | `test_auth` 4, `test_vault` 2, `test_sync` 2, `test_rate_limit` 1 | 9 |

Backend tests build an in-memory SQLite schema with `Base.metadata.create_all`, so migrations are not exercised. Rate limiter state is shared across tests in one process. The Capacitor Android project contains only template tests.

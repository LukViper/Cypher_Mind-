# Architecture

Audit date: 2026-12-30. Rechecked 2026-12-31. This file replaces the earlier `docs/architecture.md`, whose full text is preserved in the [appendix](#appendix-earlier-architecture-notes). The file was renamed to avoid two names that differ only by case.

## System overview

Cypher-Mind is a set of four independently installed projects. There is no root `package.json` or workspace manager. All cryptography runs on the client.

```mermaid
flowchart LR
  subgraph Web["frontend/ (browser)"]
    UI["React pages"] --> Prov["AuthProvider and VaultProvider"]
    Prov --> IDB[("IndexedDB cypher-mind")]
  end
  subgraph Mob["mobile/ (Android)"]
    MApp["App.tsx and screens"] --> SS["secureStorage.ts"]
    MApp --> NAT["CypherNative Kotlin module"]
    SS --> NAT
    SS --> KS[("SecureStore device key")]
    SS --> File[("Encrypted profile file")]
  end
  Shared["packages/shared"]
  Prov --> Shared
  MApp --> Shared
  UI -.->|"sync, development only"| API["backend/ FastAPI"]
  API --> DB[("SQLite")]
  Web <-.->|"manual backup file"| Mob
```

The mobile app has no network code. Encrypted backup files are the supported way to move data between devices.

## Cryptographic design

```mermaid
flowchart TD
  MP["Master password"] -->|"Argon2id(authSalt)"| V["authVerifier (stored)"]
  MP -->|"Argon2id(catalogSalt)"| CK["Catalog key (memory)"]
  CK -->|"AES-256-GCM"| CAT["Encrypted catalog"]
  CAT --> H["Vault headers: vaultId, kdfSalt, wrappedVaultKey, kdf"]
  CAT --> P["Payloads: vaultId to encrypted entries"]
  SP["Secret phrase"] -->|"Argon2id(kdfSalt)"| WK["Wrapping key"]
  WK -->|"AES-256-GCM unwrap"| VK["Random 256-bit vault key"]
  VK -->|"AES-256-GCM"| P
```

- Argon2id uses `hash-wasm` on the web and Bouncy Castle on Android, with 19,456 KiB memory, 2 iterations, parallelism 1, 32-byte output, and 16-byte random salts (`packages/shared/src/kdf.ts`). `assertSafeArgon2Params` rejects out-of-range parameters.
- AES-256-GCM uses `crypto.subtle` on the web and `javax.crypto` on Android, with a random 12-byte IV and no associated data (`packages/shared/src/aead.ts`). Keys must be 32 bytes and not all zero. A blob is the JSON string `{"iv": base64, "ciphertext": base64}`.
- Each vault's entire entry list is one ciphertext. All payloads sit inside the encrypted catalog.
- Unlocking runs Argon2id against every header and succeeds only if exactly one matches (`unlockVaultWithPhrase`).
- Headers carry no name and no genuine or decoy flag.

## Shared package

`packages/shared/` is consumed as TypeScript source through `packages/shared/src/index.ts`. It has no build step.

| Module | Responsibility |
|---|---|
| `kdf.ts`, `aead.ts`, `random.ts`, `csprng.ts`, `encoding.ts` | Primitives and encoding |
| `auth.ts`, `validation.ts` | Local profile, lockout, input rules |
| `vaultEngine.ts` | Multi-vault catalog operations |
| `password.ts`, `wordlist.ts` | Password and passphrase generation |
| `themes.ts`, `mnemonic.ts`, `mnemonicPassword.ts` | Mnemonic passwords |
| `backup.ts` | Encrypted backup envelope |

It needs `crypto.getRandomValues`, `crypto.randomUUID`, `TextEncoder`, `TextDecoder`, `btoa`, and `atob`. By default it also needs `crypto.subtle` and `WebAssembly`. Platforms without them inject implementations through `setArgon2Backend` and `setAeadBackend`.

## Web frontend

Entry point: `frontend/index.html` loads `frontend/src/main.tsx`.

```mermaid
flowchart TD
  Main["main.tsx"] --> TP["ThemeProvider"]
  TP --> AP["AuthProvider: catalog key and catalog"]
  AP --> VP["VaultProvider: open vault key and entries"]
  VP --> R["BrowserRouter"]
  R --> App["App.tsx routes inside Layout"]
  App --> Pages["features/* pages"]
  Pages --> Comp["components/*"]
  AP --> LPS["localProfileStore.ts"]
  VP --> LVS["localVaultStore.ts (legacy)"]
  VP --> CS["cryptoService.ts"]
  LPS --> IDB["idb.ts"]
  LVS --> IDB
  Pages --> Sync["syncService.ts"] --> AC["apiClient.ts"]
```

State lives in React context. Keys are held in refs so they are not part of rendered state. There is no global store library.

| Route | Guard | Page |
|---|---|---|
| `/`, `/login`, `/register` | none | `frontend/src/features/auth/` |
| `/download` | none | Redirects to `/#download` |
| `/unlock` | `RequireAuth` | `UnlockVaultPage` |
| `/dashboard`, `/mnemonic` | `RequireAuth`, `RequireUnlock` | `DashboardPage`, `MnemonicPage` |
| `/settings`, `/security` | `RequireAuth` | `SettingsPage`, `SecurityPage` |
| any other path | none | Redirects to `/` inside the app. A direct request on Vercel returns 404. |

`RequireAuth` only checks that a username is in state. After a reload that username comes from `sessionStorage`, and the catalog stays locked until the master password is entered again.

## Mobile

`mobile/index.ts` loads `mobile/src/polyfill.ts` and registers `mobile/App.tsx`. Only Android is supported.

```mermaid
flowchart TD
  Idx["index.ts"] --> Poly["polyfill.ts"]
  Idx --> App["App.tsx: session, navigation, persistence"]
  Poly -->|"setArgon2Backend, setAeadBackend"| Shared["packages/shared"]
  Poly --> Bridge["native.ts"]
  Bridge --> KT["CypherNativeModule.kt"]
  App --> Screens["screens/: entries, generator, settings"]
  Screens --> UIK["ui.tsx"]
  Screens --> Bridge
  App --> Store["secureStorage.ts"]
  Store --> Shared
```

- `App.tsx` keeps keys in a `session` ref and drives a `Screen` state machine. `run` allows one operation at a time. `persist` encrypts with copies of the keys and uses an `epoch` counter so a lock during a write does not repopulate the UI.
- At startup `verifyCrypto` checks native Argon2id and AES-GCM against known answers. Failure shows the `fatal` screen.
- `metro.config.js` replaces `hash-wasm` with a stub because Hermes has no WebAssembly.
- `secureStorage.ts` encrypts the profile again with a random device key in `expo-secure-store`, serializes writes, and keeps the previous file until the new one is written.
- The vault locks when the app goes to the background or after 5 idle minutes. Opening the file picker also backgrounds the app.

## Backend

Entry point: `app` in `backend/app/main.py`.

```mermaid
flowchart TD
  Req["HTTP request"] --> RL["rate_limit_middleware"]
  RL --> CORS["CORSMiddleware"]
  CORS --> Router["api_router under /api"]
  Router --> Health["routers/health.py"]
  Router --> SyncR["routers/sync.py"]
  Router --> AuthR["routers/auth.py (legacy)"]
  Router --> VaultR["routers/vault.py (legacy)"]
  AuthR --> AS["AuthService"]
  VaultR --> VS["VaultService"]
  AS --> Repo["infrastructure/database/repositories.py"]
  VS --> Repo
  Repo --> Models["models.py"]
  SyncR --> Models
```

The rate-limit middleware is registered after CORS, so it wraps CORS. The sync router queries SQLAlchemy directly. The legacy routers go through service and repository layers. `backend/app/domain/`, `backend/app/providers/`, and `backend/app/repositories/` are unused scaffolding.

## Database

```mermaid
erDiagram
  users ||--o{ vault_entries : owns
  users ||--o{ refresh_tokens : has
  sync_accounts ||--o{ sync_blobs : owns
  sync_accounts ||--o{ encrypted_backups : owns
```

The two account systems are unrelated. Both issue JWTs with the same signing key and token type. Separation relies only on UUID identifiers being looked up in different tables. Schema details are in [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md).

## Execution flows

### Sign-in and unlock (web)

```mermaid
sequenceDiagram
  actor U as User
  participant A as AuthProvider
  participant S as packages/shared
  participant D as IndexedDB
  participant V as VaultProvider
  U->>A: username and master password
  A->>D: loadLocalProfile
  A->>S: authenticateLocalProfile
  S-->>A: catalog key and catalog, or failure
  A->>D: saveLocalProfile (lockout counters)
  A->>A: keep key in ref, username in sessionStorage
  U->>V: secret phrase
  V->>S: unlockVaultWithPhrase
  S-->>V: one vault key and entries, or null
  V->>V: publish entries, start idle timer
```

### Saving an entry

`createEntry`, `updateEntry`, `deleteEntry`, `restoreEntry`, and `toggleFavourite` all call `persistContents`. That re-encrypts the whole vault with `saveVaultContents`, then `commitCatalog` re-encrypts the whole catalog and overwrites the single `profile` record. UI state updates only after the write succeeds.

### Locking

`lock()` zeroes the vault key and clears entries. The catalog key stays in memory until `logout()`.

### Master password change

`AuthProvider.changeMasterPassword` verifies the current password, creates a fresh profile record with new salts, re-encrypts the same catalog, keeps `createdAt`, saves, and reopens the session. Vault keys are untouched.

### Backup

`createEncryptedBackup` encrypts the complete `LocalProfileRecord` under a key derived from a backup passphrase. Restore validates and decrypts it and overwrites the local profile. If a profile exists, the web asks for confirmation after decrypting and Android asks before opening the file. On the web, restore is available on `/login` and `/settings`, and `RestoreBackup` locks the vault and signs out before saving.

### Sync

Available only in development builds or when `VITE_API_URL` is set at build time (`SYNC_ENABLED`).

```mermaid
sequenceDiagram
  participant W as SettingsPage
  participant B as /api/sync
  participant D as Database
  W->>B: POST /login (sync username and password)
  B-->>W: access token
  W->>B: PUT /blob (blobId = local username, encryptedCatalog, version 1)
  B->>D: upsert sync_blobs
  W->>B: GET /blob
  B-->>W: most recent blob
  W->>W: overwrite local encryptedCatalog and sign out
```

Only `encryptedCatalog` is uploaded. `catalogSalt` and KDF parameters are not, so a blob is readable only by a profile that still has the same salt. See issue CM-02 in [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md).

## API communication

`apiRequest` in `frontend/src/services/apiClient.ts` wraps `fetch`. The base URL is the `ciphermind.api_url` localStorage value, then `VITE_API_URL`, then `/api` on the web. In development Vite proxies `/api` to `CIPHERMIND_API_PROXY` or `http://127.0.0.1:8000`. Sync calls pass their bearer token explicitly. The built-in token refresh hook is never configured.

## External services, jobs, automation

Vercel hosts the static site. The clients call no third-party runtime services. Fonts are bundled from `@fontsource` packages in `frontend/src/main.tsx`. There are no background workers, schedulers, queues, webhooks, or CI workflows. The only timers are idle auto-lock and clipboard clearing on each client.

## Data lifecycle

| Stage | Behavior |
|---|---|
| Create | One profile per browser origin or device. Vaults are added to its catalog. |
| Update | Whole-vault and whole-catalog re-encryption. Last write wins. |
| Delete entry | Soft delete via `deleted_flag`. No permanent deletion. |
| Delete vault or profile | No vault deletion. Android can erase an unreadable profile. |
| Export | Encrypted JSON backup, or manual sync upload. |
| Server data | Blobs are overwritten. Backups accumulate. No deletion endpoints. |

## Deployment architecture

[https://cypher-mind.vercel.app](https://cypher-mind.vercel.app) is a static site on Vercel that also hosts the APK under `/downloads/`. There is no hosted backend. Vercel builds from the `master` branch. `vercel.json` at the repository root supplies build settings, route rewrites and security headers.

```mermaid
flowchart LR
  B["mobile: npm run build:apk"] --> APK["Signed APK"]
  APK --> Pub["frontend/public/downloads and src/release.json"]
  Pub --> Dep["git push origin master"]
  Dep --> Stage["Vercel build"]
  Stage --> V["Vercel static hosting"]
```

See [DEPLOYMENT.md](DEPLOYMENT.md).

## Appendix: earlier architecture notes

Verbatim content of the former `docs/architecture.md` (last modified 2026-12-29). Its claim about in-app reconstruction is broader than the code: reconstruction exists only in the shared library.

````markdown
# Cypher-Mind architecture

See `plan.md` for the full target architecture, `docs/vault-threat-model.md` for the vault threat model, `docs/mnemonic-password-design.md` for mnemonic passwords, and `docs/security-audit.md` for the Phase 7 review.

## Runtime

```text
Web browser
  -> packages/shared (Argon2id + AES-256-GCM)
    -> IndexedDB ciphertext

Expo Android / iOS
  -> packages/shared
    -> Keychain/Keystore device key + encrypted profile file

Optional FastAPI sync
  -> opaque ciphertext blobs only
```

The local vault works without the server.

## Key hierarchy

```text
Master password
  ├─ Argon2id(auth_salt)     -> local auth verifier
  └─ Argon2id(catalog_salt)  -> catalog key
        └─ AES-256-GCM catalog
              headers: vault_id, phrase_salt, wrapped_vault_key, kdf
              payloads: vault_id -> AES-256-GCM(vault_key, entries)

Secret phrase for vault i
  └─ Argon2id(phrase_salt_i) -> wrapping key i
        └─ AES-256-GCM unwraps random vault key i
```

Master authentication is separate from vault encryption. Each vault has an independent random key, salt, wrapping, and payload. Unlock tries every catalog header and keeps only the matching vault key.

This design is plausible deniability, not hidden-volume encryption. After the master password is known, vault count and ciphertext sizes are visible. The dashboard never labels which vault is genuine. Plausible deniability is not marked production-ready. The Phase 7 engineering review is in `docs/security-audit.md`.

## Mnemonic passwords

The mnemonic creates and recalls the password. Personal answers do not contribute claimed entropy. A CSPRNG recipe is woven into the story, stored encrypted with the credential, and used for in-app reconstruction.

## Optional sync and backups

Local backups wrap the encrypted profile with a backup passphrase. Optional sync uploads the encrypted catalog blob. Neither path sends vault plaintext.
````

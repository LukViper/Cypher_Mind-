# Cypher-Mind implementation plan

Product name: **Cypher-Mind**.

This plan follows repository inspection on 2026-12-29. Existing FastAPI, React/Vite/Tailwind, AES-256-GCM client encryption, Argon2id server hashing, JWT sessions, and tests are retained. Phase 5 adds Expo Android/iOS apps. Capacitor remains in the web tree as a leftover shell and is not the mobile architecture.

## 1. Existing infrastructure to keep

| Area | Current state | Reuse plan |
|---|---|---|
| `backend/` | FastAPI, SQLAlchemy, Alembic, Argon2id, JWT, vault ciphertext CRUD | Keep as optional sync/auth service. Do not store plaintext secrets. |
| `frontend/` | React 18, TypeScript, Vite, Tailwind, working register/unlock/dashboard | Evolve in place. Keep routing, providers, and vault CRUD patterns. |
| Crypto | PBKDF2 + AES-256-GCM via Web Crypto | Replace client KDF with Argon2id (`hash-wasm`). Keep AES-256-GCM. |
| Mobile | Capacitor Android/iOS wrapping the web UI | Temporary. Phase 5 adds Expo Android/iOS with shared TypeScript logic. |
| Docs | README, architecture, SECURITY | Rewrite around Cypher-Mind threat model. |

## 2. Target architecture

```text
packages/shared     shared types, Argon2id, AES-GCM, password engine, vault engine
frontend            React web app, local-first IndexedDB, optional API sync
mobile              Expo React Native Android/iOS (Phase 5)
backend             FastAPI optional sync of ciphertext and encrypted metadata
```

Principles:

- Local-first. The app must work without the server.
- Cloud sync is optional and stores ciphertext only.
- One master password authenticates the local profile and unwraps the vault catalog.
- A secret phrase selects which independently encrypted vault opens.
- AI mnemonic help is optional and never receives secrets.

## 3. Cryptographic key hierarchy

No custom primitives. Argon2id via `hash-wasm` / `argon2-cffi`. AES-256-GCM via Web Crypto or platform AES. CSPRNG via `crypto.getRandomValues`.

```text
Master password
  ├─ Argon2id(auth_salt)     -> local auth verifier (never stored as the password)
  └─ Argon2id(catalog_salt)  -> catalog key
        └─ AES-GCM unwraps vault catalog
              vault headers only: vault_id, kdf_salt, wrapped_vault_key, kdf params
              no genuine/decoy flag

Secret phrase for vault i
  └─ Argon2id(vault_salt_i)  -> phrase wrapping key i
        └─ AES-GCM unwraps random vault key i
              └─ AES-GCM encrypts that vault's entries
```

Rules:

- Each vault has its own salt, wrapping key, vault key, and nonces.
- Unlocking vault A never loads vault B keys.
- Failed phrase attempts return the same generic error.
- Phrase verification is “can this phrase unwrap a vault key?”, not a stored plaintext phrase.
- Changing a phrase rewraps only that vault key.
- Losing the master password and phrases makes vaults unrecoverable. There is no reset that bypasses encryption.

## 4. Plausible-deniability vaults

1. User creates a genuine vault and one or more decoy vaults.
2. Each vault gets a unique secret phrase.
3. Dashboard never labels a vault genuine or decoy.
4. Plausible companion credentials are added while the target vault is open. Writing another vault automatically would require that vault's key, so the application does not load other vault keys to create companions.
5. Server records, if sync is enabled, store opaque vault blobs with random IDs only.

This is **not** hidden-volume deniability. An attacker who sees the encrypted catalog can count vault headers. Deniability is about not identifying which vault is genuine. Payloads currently live inside the encrypted catalog, so IndexedDB-only access cannot count vaults from separate records. Catalog ciphertext length still leaks approximate total size.

## 5. Limitations and attack surfaces

Documented honestly:

- Compromised endpoint, malware, or unlocked session can read plaintext.
- Full source access reveals the deniability design.
- Device backups may include ciphertext and salts; weak phrases remain brute-forceable.
- XSS can steal in-memory keys.
- Count of vault headers may leak that multiple vaults exist.
- Plausible deniability fails if the user reuses phrases, stores a map of phrases, or screenshots genuine credentials.
- Biometrics unlock a local session; they do not replace the master password or phrases.

## 6. Implementation sequence

### Phase 1 — Foundation
- `plan.md`, `progress.md`, shared package, design system
- Local profile: username + master password
- Argon2id master-password handling, session, auto-lock
- Keep existing backend; do not require it for local unlock

### Phase 2 — Password engine
- CSPRNG generator with rejection sampling, entropy/strength, passphrase mode
- Mnemonic-driven password construction `CM-MNEMONIC-v1`
- Personal answers are memory cues and contribute no claimed entropy
- A fresh CSPRNG recipe is woven into the mnemonic story and becomes the password
- The encrypted vault stores the password and, optionally, the reconstruction recipe
- Optional on-device mnemonic phrasing; no external AI calls
- Save generated credentials through the existing encrypted vault store
- Custom names are supported. Tags and custom fields remain later vault-model work

### Phase 3 — Vault engine
- Catalog + independent vault keys
- Secret phrase unlock
- Additional vault creation with the same UI and data structures
- Dashboard isolation and recovery limitations
- Threat model in `docs/vault-threat-model.md`. Plausible deniability is not production-ready without a security review.

### Phase 4 — Web application
- Dark-first dashboard, settings, security interface
- CSP, clipboard clearing, encrypted local backup
- Tags and custom fields stored inside encrypted entries

### Phase 5 — Mobile
- Expo Android and iOS
- Keychain/Keystore, biometrics, screenshot/background protection
- Shared business logic from `packages/shared`

### Phase 6 — Backend and synchronization
- Optional encrypted sync
- PostgreSQL-ready models
- Rate limiting, encrypted backups

### Phase 7 — Security audit
- Threat-model review, crypto review, dependency audit, security regression tests
- Findings recorded in `docs/security-audit.md`. Plausible deniability remains not production-ready.

### Phase 8 — Android release and download site
- Native Android crypto module and full mobile client
- Signed APK build with `npm run build:apk`
- Download page and Vercel deployment from the `master` branch

## 7. Testing gates

Phases 1–7 are implemented in the repository. A phase remains incomplete as a production claim until its tests pass and residual audit items are closed. Plausible deniability is not production-ready.

A phase is incomplete until its tests pass:

- Auth: register, login, wrong master password, lock, session expiry
- Password engine: length, charset, entropy, uniqueness
- Mnemonic password: deterministic reconstruction, independent regeneration, no answer-derived password, entropy from the random recipe only
- Vault engine: phrase unlock, isolation, tamper detection
- Security: no plaintext passwords/phrases in persistence, logs, or API payloads

## 8. Non-goals for early phases

- Paid AI APIs as a requirement
- Password reset that recovers encrypted data without secrets
- Claiming deniability against a fully compromised device

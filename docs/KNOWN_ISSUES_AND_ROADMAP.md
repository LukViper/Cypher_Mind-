# Known Issues and Roadmap

Audit date: 2026-12-30. Rechecked 2026-12-31. Issue IDs are stable. Fixed ones are listed under [Resolved](#resolved).

Evidence labels: **Observed** means reproduced in this audit or the recheck. **Code** means established by reading source. **Likely** means inferred and needs confirmation.

## Status at a glance

- **Confirmed working:** shared crypto, auth, vault, password, mnemonic, and backup libraries; backend APIs on SQLite; web build and lint; WebAssembly under the production CSP; mobile typecheck; APK build; Vercel deployment; web sign-up, unlock, and backup round trip on the live site.
- **Implemented, awaiting verification:** the Android app at runtime and several web UI flows.
- **Partially works:** sync, mnemonic reconstruction, web clipboard clearing, theming, rate limiting.
- **Broken:** cross-device sync download (CM-02, development builds only), server storage of real backup files (CM-08).
- **Not implemented:** iOS, vault deletion, permanent entry deletion, autofill, import from other managers, TOTP, CI.

## Critical and high priority

### CM-29 Android app not run on a device (Observed)
The signed 1.0.0 APK builds and is published. The same Bouncy Castle and `javax.crypto` calls pass the self-test vectors on a desktop JVM, but the app itself has not been launched. The emulator attempt ended when the development machine restarted.
**Fix:** Install on a phone or emulator, confirm the crypto self-test passes, and test the main flows and a web-to-Android backup round trip. Steps are in [AI_HANDOVER.md](AI_HANDOVER.md#start-here).

### CM-30 Android signing key handling (Code)
The only known copy of the signing key is in `~/.cypher-mind/signing`, with its password in a plain file beside it. An APK signed with a new key cannot update existing installs. The build script now refuses to replace a missing or different key without `CYPHER_NEW_KEY=1`.
**Fix:** Back up the key directory offline.

### CM-02 Sync download can destroy access to the local profile (Observed at library level)
Exposure is limited to development builds and builds with `VITE_API_URL`. `SettingsPage` uploads only `encryptedCatalog` and, on download, overwrites the local copy without trying to decrypt it. The catalog key depends on `catalogSalt`, which is random per profile and changes with the master password. A blob from another device, or from before a password change, therefore fails decryption. `authenticateLocalProfile` then throws on every login. The only way out is restoring a backup from the login page.
**Fix:** Sync a self-contained envelope with `catalogSalt` and KDF parameters, verify decryption before replacing local data, keep a rollback copy, and ask for confirmation.

### CM-04 Insecure backend defaults (Observed)
The backend is not deployed.
`backend/app/core/config.py` falls back to a public `JWT_SECRET` and `DEBUG=true`, even with `APP_ENV=production`. Anyone who knows the default can forge tokens.
**Fix:** Refuse to start in production with the default secret or debug enabled.

### CM-05 Rate limiting is bypassable (Observed)
`client_key` in `backend/app/core/rate_limit.py` trusts the client-supplied `X-Forwarded-For` header. Buckets are never evicted. Sync routes are counted twice. 429 responses from the middleware lack CORS headers.
**Fix:** Trust forwarding headers only from a configured proxy, evict old buckets, count once, and cover legacy login.

## Medium priority

| ID | Issue | Evidence | Fix |
|---|---|---|---|
| CM-07 | Sync always sends `version: 1` and the server accepts equal versions, so uploads silently overwrite. | Observed (server) | Track versions and require `version == current + 1`. |
| CM-08 | `POST /api/sync/backup` rejects a serialized `EncryptedBackupFile` with 400. No client uses it. | Observed | Accept the envelope or wrap it client-side. |
| CM-09 | `20261229_vault_header` alters varchar to integer without `postgresql_using`. | Likely (SQL generated offline) | Add `postgresql_using="version::integer"` and test on PostgreSQL. |
| CM-11 | No size limit on `ciphertext` or legacy `cipher_payload`, no quota, open registration. `sync_blobs.version` has no upper bound and would overflow a PostgreSQL integer. | Code | Add limits and quotas. |
| CM-12 | Web: concurrent writes and multiple tabs lose data. `persistContents` and `commitCatalog` read stale in-memory state. | Code | Serialize writes and detect stale state across tabs. |
| CM-13 | Web: if `lock()` runs during a save, `publishContents` can repopulate entries afterward. Encryption with a wiped key is now refused. | Code | Use an epoch counter as `mobile/App.tsx` does. |
| CM-14 | Legacy migration deletes the old record before saving the new one. A leftover legacy record traps the unlock page in setup mode. | Code | Clear after commit. Handle coexistence. |
| CM-16 | Dependency advisories. `npm audit` on 2026-12-31: frontend 12 dev-only (2 critical), shared 6 dev-only (3 critical), mobile 3 moderate in Expo tooling. `docs/security-audit.md` also reports Starlette 0.38.6. | Observed (`pip-audit` not rerun) | Upgrade Vitest, Vite, FastAPI. Remove Capacitor. |
| CM-28 | CSP is duplicated in `vite.config.ts` and `vercel.json`. The Vercel copy ignores `VITE_API_URL`, and routes are listed by hand. | Code | Generate one from the other or add a consistency test. |

## Low priority

| ID | Issue | Evidence |
|---|---|---|
| CM-18 | `alembic check` reports missing index `ix_vault_entries_deleted_flag`. | Observed |
| CM-19 | The "Keep phrasing on this device" checkbox does nothing. No UI reconstructs from a recipe. Recipe `salt` is unused. | Code |
| CM-20 | Dashboard: toggling "Deleted" keeps the selection, so a live entry can show "in the trash". Reveal state carries over between entries. Clicking "Add credential" while editing keeps the old form values. Delete, restore, and favourite errors are unhandled. | Code |
| CM-21 | Light theme is cosmetic. Some buttons are nested in links. The web export form has no passphrase confirmation. | Code |
| CM-22 | The initial IndexedDB load has no error handling. `idb.ts` never closes connections. | Code |
| CM-23 | Android gaps: no master password change, no category choice, fixed auto-lock, idle timer ignores keyboard input, opening the file picker locks the vault, clipboard clearing is lost if the process dies, `INTERNET` permission is still declared. | Code |
| CM-24 | `security.test.ts` backs up an empty catalog. | Code |
| CM-25 | 422 errors lose detail in `apiClient.ts`. | Code |
| CM-26 | `frontend/tsconfig.json` typechecks shared tests, coupling the web build to shared dev dependencies. | Observed |
| CM-27 | `npm run ios` and `npm run web` cannot work. `mobile/AGENTS.md` describes Expo Router, which is not used. `hash-wasm` and `react-native-get-random-values` are unused mobile dependencies. | Code |
| CM-32 | `build-apk.sh` copies the APK into `mobile/release/` before checking its certificate, so a rejected build can overwrite a good APK of the same version. It also accepts a rebuild without a version increase. | Code |

## Security concerns

- CM-02, CM-04, CM-05, CM-11, CM-16, CM-30 above.
- Anyone at the sign-in screen can replace the local profile with a different backup.
- 8-character minimum for master password and phrases, with Argon2id at 19 MiB and 2 iterations. Weak secrets are exposed to offline guessing.
- The duplicate-phrase error lets someone holding the master password test guesses against other vaults through the UI.
- Changing a phrase needs no re-entry of the current phrase and does not rotate the vault key. Old copies still open with the old phrase.
- The catalog key stays in memory after the vault locks.
- Sync and legacy tokens share a format. Add an audience claim.
- Sync registration is open and reveals taken usernames. `blobId` carries the local username.
- The Vite dev server listens on all interfaces.
- Deleted entries remain in the vault indefinitely.
- On Android, key material crosses the native bridge as base64 strings that cannot be wiped. The biometric gate is skipped when biometrics are unavailable.
- Inherent limits are in [vault-threat-model.md](vault-threat-model.md).

## Performance limitations

- Every edit re-encrypts the whole vault and catalog.
- Unlock and vault creation run one Argon2id per vault. On the web this runs on the main thread.
- Registration runs 4 derivations and a master password change runs 7.
- `bytesToBase64` builds strings one character at a time.
- Legacy vault listing has no pagination.

## Technical debt

- No frontend, mobile, end-to-end, or migration tests. No CI. No automated check that native and web crypto agree, apart from the startup self-test.
- Dead and duplicated code listed in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md#unused-and-duplicated-code).
- Catalog persistence logic is duplicated between web and mobile.
- Stale "placeholder" comments in backend core files.
- Older docs overstate completeness.
- No pinned Node or Python version. Test dependencies ship with runtime ones.
- No project license.

## Roadmap

This ordering is the auditor's recommendation.

```mermaid
flowchart TD
  C["CM-30 Protect signing key"] --> B
  B --> D["Device and browser smoke tests"]
  D --> E
  E --> F["CM-12, CM-13, CM-16 Web hardening"]
  F --> G["CM-02, CM-07, CM-04, CM-05, CM-11 Sync and backend"]
  G --> H["CM-09 PostgreSQL"]
  D --> I["CM-23 Android gaps"]
  F --> J["Independent security review"]
  I --> J
```

### Immediate
1. CM-30: back up the signing key.
2. CM-29: verify the Android app on a device.

### Next
4. CI for tests, lint, typecheck, and build, plus a browser smoke test.
5. CM-12, CM-13: bring web session handling up to the Android level.
6. CM-02: guard sync download by test-decrypting before overwrite, or remove the client.
7. CM-16 and CM-28: upgrades and CSP consistency. Remove legacy code.
8. CM-23: Android master password change and other gaps.

### Longer term
- Decide whether sync is worth keeping. If so, fix CM-02, CM-07, CM-04, CM-05, CM-11, CM-08, CM-09.
- Vault deletion and permanent deletion.
- Larger word list and stronger secret requirements.
- iOS native module.
- Independent security review.

## Resolved

Fixed on 2026-12-30 and 2026-12-31.

| ID | Issue | Resolution |
|---|---|---|
| CM-00 | Source was not under version control | Committed and pushed to GitHub |
| CM-01 | Production CSP blocked WebAssembly | `'wasm-unsafe-eval'` added. Verified in preview. |
| CM-03 | Mobile lacked `crypto.subtle` and WebAssembly | Native Android module. Device run pending under CM-29. |
| CM-06 | No restore on a fresh device, no overwrite confirmation | `RestoreBackup` and confirmation added |
| CM-10 | Mobile could not show saved passwords | `EntryDetail` added |
| CM-15 | Backup and sync controls usable without the catalog key | Gated on `hasCatalogSession` |
| CM-17 | Unbounded KDF parameters and unvalidated backups | `assertSafeArgon2Params` and profile validation added |
| CM-31 | Restore on `/login` left a stale session | Restore now locks the vault and signs out first |

# Decisions and History

Audit date: 2026-12-30. Rechecked 2026-12-31.

## Evidence available

Until 2026-12-31 Git history was almost empty. There was one branch (`master`), no tags, and no stashes.

| Commit | Date | Message | Where |
|---|---|---|---|
| `ae7921e` | 2026-07-24 | Cypher Mind : Project Initilization | Local and `origin` |
| `8f20f43` | 2026-07-24 | Cypher Mind : Scaffold creation | Local and `origin` |

Everything else was committed together on 2026-12-31. The history below relies on `plan.md`, `progress.md`, the earlier docs in `docs/`, migration dates, and file modification times. File times show only the last edit.

## Evolution

1. **Scaffold (2026-07-24).** Placeholder docs for "CipherMind", a React scaffold with stub services, and a FastAPI skeleton with the first migration.
2. **Server-backed prototype (2026-12-29, early).** Email accounts, JWT sessions, per-entry encrypted records on the server, PBKDF2 client key derivation, and a Capacitor wrapper. `plan.md` section 1 describes this state.
3. **Local-first redesign (2026-12-29).** Shared package, Argon2id, local profile, single local vault.
4. **Multi-vault engine.** Catalog version 2 with phrase-selected vaults. The earlier single vault became the legacy `vault` record.
5. **Mnemonic redesign.** `CM-MNEMONIC-v1` replaced an independent random password paired with a mnemonic label.
6. **Expansion.** Security page, CSP, backups, tags, custom fields, sync API, Expo app, and an internal security review.
7. **Android release work (2026-12-30).** Native crypto module, full Android client, APK download site, Vercel deployment scripts, and sync hidden from production builds.
8. **First public release (2026-12-30).** React Router upgraded to 7, signing key guard added, and Android 1.0.0 and the site published at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app). `plan.md` records this as Phase 8.
9. **Git-based deployment (2026-12-31).** Source committed and pushed, and Vercel connected to the repository.

The order of steps 4 and 5 follows `progress.md` and file times. `plan.md` lists mnemonics under Phase 2.

## Decisions

| Decision | Evidence | Recorded reason |
|---|---|---|
| Local-first, server optional | `plan.md` §2 | Stated as a principle. No further rationale. |
| Keep the existing FastAPI backend and React frontend | `plan.md` §1 | Listed as infrastructure to keep. No rationale. |
| Replace PBKDF2 with Argon2id via `hash-wasm` | `plan.md` §1, §3 | "No custom primitives." No comparison with PBKDF2 is recorded. |
| Separate salts for verifier and catalog key | `plan.md` §3, `SECURITY.md` | "Master authentication is separate from vault encryption." |
| Random per-vault keys wrapped by a phrase | `docs/vault-threat-model.md` | Isolation between vaults. Phrase change only rewraps. |
| Store payloads inside the encrypted catalog | `docs/vault-threat-model.md` | Prevents counting vaults without the master password. |
| No automatic companion entries in other vaults | `plan.md` §4 | Writing to another vault would require its key. |
| No recovery that bypasses encryption | `plan.md` §8 | Listed as a non-goal. |
| `CM-MNEMONIC-v1` construction | `docs/mnemonic-password-design.md` | The mnemonic must help recall the actual password, while strength comes from randomness. |
| No external AI | `plan.md` §2, `progress.md` | AI help must never receive secrets. Paid APIs are a non-goal. |
| Expo instead of Capacitor | `plan.md` | Capacitor is called temporary. No reason for choosing Expo is recorded. |
| Biometrics only confirm the session | `plan.md` §5 | Stated as a rule. |
| Native Argon2id and AES-GCM on Android | `mobile/src/hashWasmStub.js` | "Hermes has no WebAssembly." |
| Crypto self-test at mobile startup | `mobile/src/polyfill.ts` | Confirm native output matches the web implementation. |
| Sync off in production builds | `frontend/src/services/syncService.ts` | "The hosted site has no sync server unless one is configured at build time." |
| Deploy from Git and track the published APK in the repository | `vercel.json`, `frontend/public/downloads/` | The owner asked to manage deployment through Git. Tracking the APK keeps the same download URL. |
| Include x86_64 in the APK | `mobile/scripts/build-apk.sh` | Covers emulators and Chromebooks and allows testing the same APK. |
| Refuse to replace the signing key without `CYPHER_NEW_KEY=1` | `mobile/scripts/build-apk.sh` | "A new key cannot update installed apps." |
| Limit Gradle to 3 workers | `mobile/scripts/build-apk.sh` | Reduced load after the development machine restarted during a build. |
| Upgrade React Router to 7 | `docs/security-audit.md` | Clears the production dependency advisories. |
| Leave clipboard alone on the web if it cannot be read | `progress.md` | Avoid wiping unrelated content. |
| Defer breaking dependency upgrades | `docs/security-audit.md`, `progress.md` | They required major framework upgrades. Still applies to FastAPI, Expo tooling, and dev tooling. |

Reasons for the 320-word list, the Argon2id parameters, the 8-character minimum, a separate sync account system, the choice of SQLite, and the choice of Vercel and sideloading are not recorded.

## Rejected approaches

From `docs/mnemonic-password-design.md`:

| Approach | Reason rejected |
|---|---|
| Independent random password with unrelated mnemonic | Mnemonic cannot recall the password |
| Concatenated answers with leetspeak | Predictable and leaks answers |
| Argon2 of answers and salt rendered as a password | Output is not memorable or understandable |
| User-memorized random salt | Adds a second secret |

Hidden-volume encryption is explicitly out of scope in `docs/vault-threat-model.md`.

## Deprecated or abandoned

- Legacy `/api/auth` and `/api/vault` and their client services.
- PBKDF2 client key derivation. No PBKDF2 code remains on the client.
- Single local vault under IndexedDB key `vault`.
- Capacitor shell.
- Backend provider, domain, and repository interface scaffolding.
- iOS support in the Expo app, for now.
- The name "CipherMind", still visible in `ciphermind.db`, `CIPHERMIND_API_PROXY`, and `ciphermind.api_url`.

## Where older documents are out of date or inaccurate

| Document | Claim | Finding |
|---|---|---|
| `plan.md` §7, `progress.md` | Phases 1–7 implemented. `progress.md` still names 4–7 as current. | Several are partial. See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md). |
| `plan.md`, `mobile/README.md`, `SECURITY.md` | Expo apps for Android and iOS | Only Android is supported. |
| `plan.md` §6 Phase 2 | Tags and custom fields are later work | Implemented. |
| `SECURITY.md` | Lock on backgrounding | Only on mobile and Capacitor. |
| `SECURITY.md` | Auth verifier lives in "Local encrypted profile" | On the web it is stored outside the encrypted catalog. |
| `docs/mnemonic-password-design.md` | In-app reconstruction from the recipe | Library only. |
| `progress.md` | Server-side encrypted backup storage | Endpoint rejects the app's backup format and has no client. |
| `progress.md` | PostgreSQL-ready models | Migration is expected to fail on PostgreSQL. |
| `progress.md` | Optional assistance is on-device | The toggle has no effect on the story. |
| `docs/security-audit.md` | 14 frontend findings, including React Router | Superseded by the update at the end of that file. Now 12, none in production dependencies. |
| `plan.md` §7 | Session expiry is a required test gate | The local web session has no expiry and no such test exists. |

## Technical debt

See [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md#technical-debt).

# Cypher-Mind progress

## Current phase

Phases 4–7 implemented. Plausible deniability is still not production-ready.

## Completed

- Inspected the existing CipherMind repository.
- Wrote `plan.md` with architecture, key hierarchy, deniability design, limitations, and phase sequence.
- Completed Phase 1 local-first authentication, Argon2id, AES-256-GCM, and the dark-first web shell.
- Added a shared CSPRNG password engine with rejection sampling, charset controls, ambiguous-character exclusion, passphrase mode, entropy estimates, and strength labels.
- Replaced the independent mnemonic-plus-password flow with `CM-MNEMONIC-v1`.
- Documented the mnemonic password design review in `docs/mnemonic-password-design.md`.
- The mnemonic now creates the password: three themes, three answers, a story, a mapped random recipe, and one regenerate action for both.
- Personal answers remain memory cues and contribute no claimed entropy.
- Saved mnemonic credentials through the encrypted vault persistence path.
- Added clipboard copy with automatic clearing where the Clipboard API allows it.
- Documented the Phase 3 threat model in `docs/vault-threat-model.md`.
- Added independently encrypted vaults with random keys, independent salts, Argon2id phrase wrapping, and AES-256-GCM payloads.
- Unlock authenticates the master password, then opens only the vault whose secret phrase unwraps.
- Additional vaults use the same UI and data structures. The dashboard never labels a vault genuine or decoy.
- Phrase change rewraps only the open vault. A lost phrase cannot open another vault. There is no reset that bypasses encryption.
- Phase 4 added the security interface, production CSP, tags and custom fields inside encrypted entries, and encrypted local backups.
- Phase 5 added Expo Android/iOS apps with Keychain/Keystore device-key wrapping, biometric session confirmation, screenshot blocking, and background lock.
- Phase 6 added optional ciphertext sync, PostgreSQL-ready models, in-memory rate limiting, and encrypted backup storage on the server.
- Phase 7 recorded the engineering review in `docs/security-audit.md`, added backup/sync/rate-limit regression tests, and ran dependency audits.

- Phase 8 added a native Android crypto module, a full Android client, a signed APK build, and a download site deployed to Vercel.

## Honest status

The mnemonic is the creation and recall path for the password. Strength comes from a fresh CSPRNG recipe woven into the story. The mnemonic alone does not produce an unguessable password.

Independently keyed vaults are plausible deniability, not hidden-volume encryption. Plausible deniability is **not** marked production-ready.

Still unfinished or residual:

- External AI providers (intentionally unused; optional assistance is on-device only)
- Formal third-party security review of the deniability design
- Physical-device or simulator runtime verification of the Android APK
- iOS native crypto module (iOS is unsupported)
- Remaining dependency advisories that need breaking upgrades (FastAPI/Starlette, Expo tooling, dev tooling)
- Capacitor remains in the web tree as a leftover shell

Clipboard clearing depends on browser permission to read the clipboard. If the browser blocks that read, Cypher-Mind leaves the clipboard unchanged rather than wiping unrelated clipboard contents.

The local vault works without the API. Optional sync stores ciphertext only. A lost master password or secret phrase remains unrecoverable.

## Test log

- 2026-12-29: shared Vitest — 17 passed (Phase 1–2)
- 2026-12-29: backend pytest — 6 passed
- 2026-12-29: frontend lint and production build passed
- 2026-12-29: browser verification — unlock, generator entropy, mnemonic creation, encrypted save of `Lost Galaxy`
- 2026-12-29: shared Vitest — 29 passed (Phase 3 vault isolation, wrong phrase, tamper, phrase rotation, lost phrase, concurrent unlock, key wipe, encrypted-catalog leakage, metadata assessment, duplicate phrase rejection, legacy migration)
- 2026-12-29: backend pytest — 6 passed
- 2026-12-29: frontend lint and production build passed
- 2026-12-29: browser verification — master-password catalog restore, legacy vault migration, secret-phrase unlock, wrong-phrase rejection, additional vault creation, dashboard isolation, credential create/edit/delete/search, independent lock, phrase rotation, IndexedDB plaintext check
- 2026-12-29: shared Vitest — 33 passed (mnemonic password construction, deterministic reconstruction, independent regeneration, recipe-only entropy, ciphertext leakage)
- 2026-12-29: backend pytest — 6 passed
- 2026-12-29: frontend lint and production build passed
- 2026-12-29: browser verification — mnemonic themes and answers, story-to-password mapping, 84.5-bit recipe password, regenerate together, encrypted save of `Mnemonic Harbor`, IndexedDB contained no answers or password plaintext
- 2026-12-29: shared Vitest — 36 passed (encrypted backup round-trip and backup/catalog plaintext regression)
- 2026-12-29: backend pytest — 9 passed (sync ciphertext-only storage, account isolation, rate limiter)
- 2026-12-29: frontend lint and production build passed; production CSP applied
- 2026-12-29: mobile TypeScript check passed; Expo Android and iOS bundles exported
- 2026-12-29: browser verification — security page, encrypted backup download, tags/custom fields on `Phase Four Harbor`, tag search, IndexedDB plaintext check, optional sync account creation and ciphertext upload
- 2026-12-29: dependency audit recorded in `docs/security-audit.md`
- 2026-12-30: shared Vitest — 39 passed; frontend lint and build passed; mobile typecheck passed
- 2026-12-30: signed release APK 1.0.0 built (21 MB); self-test vectors reproduced on a desktop JVM; APK not run on a device
- 2026-12-30: deployed to https://cypher-mind.vercel.app; routes, headers, and APK checksum confirmed
- 2026-12-30: live browser smoke test — sign-up, vault creation, backup export and restore, unlock, mobile layout, no console errors
- 2026-12-31: moved deployment to Git; a clean build matched the previously deployed output byte for byte

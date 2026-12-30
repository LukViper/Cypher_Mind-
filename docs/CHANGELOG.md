# Changelog

Oldest first. No Git tags exist. Only the two entries with commit hashes come from Git. The rest are reconstructed from `progress.md`, migration files, and file modification times, and describe work committed together on 2026-12-31.

## 2026-07-24

- `ae7921e` **Project initialization.** Placeholder README, security notes, architecture notes, and `.gitignore` for "CipherMind".
- `8f20f43` **Frontend scaffold.** React, Vite, Tailwind, routing, and stub providers and services. Not pushed to `origin`.
- Uncommitted: FastAPI skeleton and migration `20260724_initial_schema`.

## 2026-12-29

- **Server-backed prototype.** Legacy auth and vault APIs, migration `20261229_vault_header`, backend tests, Capacitor shell.
- **Phase 1, local-first foundation.** `packages/shared`, Argon2id, AES-256-GCM, local profile in IndexedDB, dark UI.
- **Phase 2, password engine.** CSPRNG generator, passphrases, entropy estimates, clipboard helper.
- **Phase 3, multi-vault engine.** Phrase-selected vaults, phrase rotation, legacy migration, `docs/vault-threat-model.md`.
- **Mnemonic redesign.** `CM-MNEMONIC-v1` and `docs/mnemonic-password-design.md`.
- **Phase 4, web features.** Security page, CSP, encrypted backups, tags, custom fields.
- **Phase 5, mobile.** Expo app with secure storage, biometric prompt, screenshot blocking.
- **Phase 6, sync.** `/api/sync`, migration `20261229_sync_blobs`, rate limiting, PostgreSQL driver.
- **Phase 7, internal review.** `docs/security-audit.md`, regression tests, PyJWT and python-dotenv upgrades.

## 2026-12-30

- **Crypto hardening.** Injectable AES-GCM backend, KDF parameter bounds, wiped-key rejection, backup validation.
- **Web.** Fixed production CSP, APK download landing page, backup restore on the login page, restore confirmation, sync hidden in production builds, self-hosted fonts.
- **Android.** Native Kotlin crypto module, rewritten app with full entry management, generator, backups, and safer storage.
- **Release tooling.** Signed APK build script and Vercel deployment script.
- Added this handover documentation and rewrote `README.md`. The former `docs/architecture.md` was preserved inside `docs/ARCHITECTURE.md`.
- **Pre-release fixes.** React Router upgraded to 7, restore on `/login` clears stale sessions, and the build script refuses to replace the signing key by default.
- **First release.** Android 1.0.0 and the site published at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app).

## 2026-12-31

- Rechecked the handover documentation, tests, dependency advisories, and the live site. Verifying the Android app is now the recommended first task.
- **Git-based deployment.** Source and the published APK committed and pushed. Vercel now builds from `master` using `vercel.json` at the repository root. The manual deploy script was removed.

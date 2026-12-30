# Cypher-Mind security audit (Phase 7)

This is an engineering review of the current repository. It is not a third-party audit and does not mark plausible deniability production-ready.

## Scope

- Local authentication and Argon2id
- AES-256-GCM vault encryption
- Multi-vault secret-phrase unlocking
- Mnemonic password construction
- Web CSP, clipboard handling, encrypted backups
- Optional ciphertext sync
- Expo secure storage, biometrics, screenshot and background lock

## Threat-model findings

See `docs/vault-threat-model.md` and `docs/mnemonic-password-design.md`.

- IndexedDB and backups store ciphertext, salts, username, and the auth verifier.
- Catalog ciphertext length leaks approximate size.
- After master-password decryption, vault count and payload sizes are visible.
- This is not hidden-volume encryption.
- An unlocked endpoint can read the open vault.
- Optional sync authenticates a separate sync password and stores opaque blobs. The server still sees blob size and update times.

## Crypto review

- No custom primitives. Argon2id and AES-256-GCM are used throughout.
- Vault keys are random, not derived from personal answers.
- Mnemonic passwords claim entropy only from the CSPRNG recipe.
- Backup files wrap the already encrypted profile with a separate Argon2id-derived key.
- Failed phrase unlocks return a generic error.
- Browser verification on 2026-12-29 found no credential title, tag, custom field, password, phrase, or master password in IndexedDB or in the downloaded `cypher-mind-backup-v1` file.
- Live sync upload stored an opaque catalog blob. The `ada` blob contained no vault plaintext.

## Dependency audit

Checked on 2026-12-29.

- Shared package production audit: 0 vulnerabilities.
- Frontend `npm audit`: 14 findings. Production impact includes `react-router` advisories that currently require a breaking upgrade to 7.18.8. Remaining findings are mainly Vite/esbuild development-server exposure, ESLint tooling, and leftover Capacitor CLI `tar`/`glob` issues.
- Mobile `npm audit`: 3 moderate `minimatch` findings through Expo tooling. `npm audit fix --force` would downgrade Expo and was not applied.
- Backend `pip-audit` after upgrading PyJWT to 2.15.0 and python-dotenv to 1.2.2: remaining findings are `pip`, `pytest`, and FastAPI-pinned `starlette` 0.38.6. Starlette upgrades require a FastAPI bump and were left as residual work.

No audit fix that required a breaking framework jump was applied during this review.

## Residual issues

- Development CSP still allows Vite eval. Production builds use a stricter policy.
- Clipboard clearing depends on browser permission to read the clipboard.
- Rate limiting is in-memory and per process.
- The legacy `/api/vault` prototype still stores per-entry metadata such as category and favourite. The local-first client does not use it.
- Expo Android and iOS bundles compiled. Device runtime on a physical phone or simulator was not available in this environment. Native Argon2/WebCrypto behavior on Hermes still needs a device pass.
- Biometrics confirm the local session only. They do not replace the master password or secret phrase.
- Dependency advisories listed above should be resolved before any production release.
- Plausible deniability remains not production-ready.

## Regression gates

- Shared Vitest covers auth, vault isolation, mnemonic passwords, encrypted backups, and tag/custom-field ciphertext.
- Backend pytest covers legacy vault isolation, ciphertext-only sync, and rate limiting.
- Frontend lint and production build remain required.
- Browser checks cover dashboard tags/custom fields, the security page, encrypted backup download, and optional sync upload.

## Update 2026-12-30

The site is live at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app) without a backend. React Router was upgraded to 7 and `npm audit --omit=dev` in `frontend` reports no findings. The Android APK has not been run on a device. See `docs/KNOWN_ISSUES_AND_ROADMAP.md` for current issues.

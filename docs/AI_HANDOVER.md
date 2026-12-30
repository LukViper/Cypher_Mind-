# AI Handover

Briefing for a coding agent or developer opening this repository for the first time. Written 2026-12-30 from an audit of the source. Rechecked on 2026-12-31, after the first release went live at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app).

## Start here

**Recommended first task: verify the published Android APK on a device or emulator (CM-29).**

Before editing, check `git status`. Ask the owner to back up the Android signing key (CM-30). Do not commit, push, or deploy on your own.

Anyone can download APK 1.0.0 today, but there is no record of it being launched. A failure in the native crypto module or in storage would only show up at runtime. Use throwaway credentials.

On the development machine, `adb` is not on `PATH` and no virtual device exists. The Android SDK in `~/Android/Sdk` has the emulator and an `android-34` `x86_64` system image. To prepare an emulator:

```bash
export ANDROID_HOME="$HOME/Android/Sdk"
export PATH="$ANDROID_HOME/platform-tools:$ANDROID_HOME/emulator:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"
avdmanager create avd -n cypher -k "system-images;android-34;default;x86_64"
emulator -avd cypher &
```

These commands have not been run here. An earlier emulator attempt ended when the machine restarted, so prefer a physical phone with USB debugging if one is available. The app blocks screenshots, so inspect the UI with `adb shell uiautomator dump` or by eye.

1. Install the published file with `adb install frontend/public/downloads/cypher-mind-1.0.0.apk`, or download it from the site. It includes `x86_64`, so an emulator works. Watch `adb logcat` for crashes.
2. Launch the app. Reaching "Create your profile" means `verifyCrypto` passed. "Cannot start" means native crypto is missing or disagrees with the web implementation.
3. Create a profile and a vault. Add, reveal, copy, edit, delete, and restore a credential. Save one mnemonic password from the generator.
4. Confirm that backgrounding the app locks the vault and that the data survives a force stop and relaunch.
5. Export a backup from the web vault and restore it on Android with **Restore from backup**. Then export from Android and restore that file on the web. Use `adb push` and `adb pull` with `/sdcard/Download/` to move the files. The vault locking while the file picker is open is a known issue (CM-23). Check that the export or restore still completes.
6. Record the device, Android version, and results under CM-29 in [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md), item 23 in [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md), and [CHANGELOG.md](CHANGELOG.md).

If no device or emulator is available, or the owner prefers a code fix, guard sync download (CM-02) instead:

1. Add a helper in `packages/shared/src/auth.ts` that takes the catalog key and a serialized blob and returns whether it decrypts to a valid catalog. Add tests for a matching blob and for a blob from a second profile with the same password.
2. Expose that check from `frontend/src/providers/AuthProvider.tsx`. Require an open catalog session.
3. In the download handler of `frontend/src/features/settings/SettingsPage.tsx`, run the check and ask for confirmation **before** calling `lock()`, `logout()`, or `saveLocalProfile()`.
4. Run the checks below and try the flow in `npm run dev`.

## What this is

Cypher-Mind is a local-first password manager. A master password opens a local profile. A secret phrase then opens one of several independently encrypted vaults. It also generates passwords and ties them to memorable personal cues. It ships as a sideloaded Android APK and a static website that hosts both the download and a browser vault. A development-only server can store ciphertext.

It addresses offline credential storage, remembering strong passwords, and limited plausible deniability about which vault is genuine.

## Current state

Early public release (1.0.0, published 2026-12-30) with no independent audit and no CI.

- `packages/shared`: solid, 39 passing tests.
- `frontend`: download page and browser vault. Live on Vercel. Builds and lints. A manual smoke test covered sign-up, vault creation, backup, and unlock. No automated tests.
- `mobile`: full Android client on a native crypto module. Signed APK 1.0.0 is published but has not been run on a device. iOS unsupported.
- `backend`: 9 passing tests on SQLite. Not deployed, and sync is hidden in production builds.
- Git: the full source is on `master` in `LukViper/Cypher_Mind-`. Pushing there deploys to production.

`plan.md` and `progress.md` describe phases 1–7 as implemented and add a Phase 8 for the release. Trust the code and these handover docs over them.

## How it works

```text
master password --Argon2id--> verifier (checked) and catalog key
catalog key     --AES-GCM---> catalog { vaults[], payloads{} }
secret phrase   --Argon2id--> wrapping key --> unwraps one random vault key
vault key       --AES-GCM---> { entries[] }
```

The whole profile is one record under key `profile` in IndexedDB database `cypher-mind`. On Android it is an encrypted file in app storage. Every save re-encrypts the vault and then the catalog. Details are in [ARCHITECTURE.md](ARCHITECTURE.md).

## Map

| Path | Why it matters |
|---|---|
| `packages/shared/src/index.ts` | Public API of the shared library |
| `packages/shared/src/auth.ts` | Profile format and login |
| `packages/shared/src/vaultEngine.ts` | Catalog and entry formats, vault operations |
| `packages/shared/src/kdf.ts`, `packages/shared/src/aead.ts` | Crypto primitives and injection hooks |
| `packages/shared/src/mnemonicPassword.ts` | `CM-MNEMONIC-v1` |
| `packages/shared/src/backup.ts` | Backup format |
| `frontend/src/main.tsx` | Web entry point |
| `frontend/src/app/App.tsx` | Routes |
| `frontend/src/providers/AuthProvider.tsx` | Catalog session |
| `frontend/src/providers/VaultProvider.tsx` | Open vault session and entry CRUD |
| `frontend/src/features/settings/SettingsPage.tsx` | Backup, sync, password changes |
| `frontend/src/features/auth/LandingPage.tsx`, `frontend/src/release.json` | Download page and release metadata |
| `frontend/src/components/auth/RestoreBackup.tsx` | Backup restore on the login page |
| `frontend/vite.config.ts` | CSP, alias, dev proxy |
| `vercel.json`, `frontend/scripts/verify-apk.mjs` | Hosting and deployment |
| `backend/app/main.py` | API entry point |
| `backend/app/api/routers/sync.py` | The only API the web app uses |
| `backend/app/core/config.py` | Settings |
| `backend/alembic/versions/` | Migrations |
| `mobile/index.ts` | Mobile entry point |
| `mobile/App.tsx` | Mobile session, navigation, persistence |
| `mobile/src/polyfill.ts` | Injects native crypto, startup self-test |
| `mobile/modules/cypher-native/` | Kotlin Argon2id, AES-GCM, clipboard, file picker |
| `mobile/src/secureStorage.ts` | Mobile persistence |
| `mobile/app.json`, `mobile/plugins/withReleaseBuild.js` | App version, permissions, release signing config |
| `mobile/scripts/build-apk.sh` | Signed release build |

Ignore unless removing: `frontend/android/`, `frontend/ios/`, `frontend/src/services/authService.ts`, `frontend/src/services/vaultService.ts`, `frontend/src/hooks/`, and the backend `domain`, `providers`, and `repositories` folders.

## Decisions to respect

- The app must work without the server.
- Plaintext secrets and keys never reach the server, logs, or unencrypted storage.
- No recovery path that bypasses encryption.
- No vault names or genuine/decoy markers in stored data or UI.
- Mnemonic answers add no entropy and are never stored.
- No external AI calls.
- Biometrics never replace the master password or phrase.
- Expo with a custom native module is the mobile path. Capacitor is abandoned.
- Backup files are the supported way to move data. Keep sync off in production.

See [DECISIONS_AND_HISTORY.md](DECISIONS_AND_HISTORY.md).

## Do not break

- **Stored formats.** `LocalProfileRecord`, `MultiVaultCatalog`, `CipherBlob`, `EncryptedBackupFile`, and `MnemonicPasswordRecipe` are persisted. Changing field names, KDF defaults, encodings, or the `CM-MNEMONIC-v1` output makes existing data unreadable or passwords wrong. Add a version and a migration path.
- **Cross-platform compatibility.** Web and Android must produce identical Argon2id and AES-GCM output. Never weaken `verifyCrypto` to get past a failure.
- **Signing key and package name** `com.cyphermind.app`. Changing either breaks updates.
- **Web origin.** Vaults are bound to the domain.
- `asMultiVaultCatalog` in `AuthProvider` hardcodes KDF defaults for headers that lack them.
- Keep the CSP in `frontend/vite.config.ts` and `vercel.json` identical, keep `'wasm-unsafe-eval'`, and add new routes to both `App.tsx` and `vercel.json`.
- `unlockVaultWithPhrase` must try every header and return the same failure for every cause.
- Only one vault key may be held at a time. `lock()` and `logout()` must clear keys and entries.
- Entry writes go through `persistContents` and `commitCatalog` on the web and `run` and `persist` on mobile.
- `packages/shared` is consumed as source by both clients. Keep it free of DOM and Node APIs, and never call `crypto.subtle` outside `aead.ts`.
- Install `packages/shared` dependencies before building `frontend`.

## Shipping a release

1. For an Android update, raise `expo.version` and `expo.android.versionCode` in `mobile/app.json`.
2. Run `npm run build:apk` in `mobile/`. It writes the APK and updates `frontend/src/release.json`.
3. Test that APK on a device.
4. Commit the APK in `frontend/public/downloads/`, `release.json`, and `app.json`, and push to `master`. Vercel deploys it. For a web-only change, this step alone is enough.

The published APK is tracked in Git, so a fresh clone can deploy without rebuilding it. See [DEPLOYMENT.md](DEPLOYMENT.md).

## Limitations

One profile per device or origin. No vault or permanent entry deletion. No automatic sync. No iOS app or master password change on Android. Vault count is visible to anyone with the master password.

## Most important bugs

| ID | Summary |
|---|---|
| CM-29 | Published APK not run on a device |
| CM-30 | Signing key has no known backup |
| CM-02 | Sync download can lock out a profile (development builds) |
| CM-12 | Web concurrent writes and multiple tabs lose data |
| CM-04, CM-05 | Backend default JWT secret and rate limit bypass |

Full list: [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md).

## Most recent work

On 2026-12-30: crypto hardening, the CSP fix, a native Android crypto module, a rewritten Android app, the download page, pre-login backup restore, sync gating, and release scripts. Later that day React Router moved to 7, restore on `/login` began clearing any stale session, the build script gained a guard against replacing the signing key, and Android 1.0.0 and the site were published.

## What next and dependencies

1. CM-30, by the owner.
2. CM-29: verify the APK on a device.
3. CI and smoke tests.
4. Web hardening: CM-12, CM-13, CM-16, CM-28. The CM-02 guard is a cheap safeguard here. `mobile/App.tsx` shows the epoch pattern to copy.
5. CM-23: Android gaps, after the release is verified.
6. Sync and backend work only if the owner wants hosted sync. Cross-device sync needs a new envelope carrying `catalogSalt` and KDF parameters, plus CM-04, CM-05, CM-07, CM-11.

Ask the owner before deleting the legacy API, sync, or Capacitor code, changing crypto parameters, or deploying.

## Verifying changes

```bash
(cd packages/shared && npm test && npx tsc -p .)
(cd backend && ../.venv/bin/python -m pytest -q)
(cd frontend && npm run lint && npm run build)
(cd mobile && npm run typecheck)
```

Baseline on 2026-12-31: 39 shared tests, 9 backend tests, all passing. For web UI work, exercise the flow in a browser on a separate origin. For mobile work, use `npm run android` on a device or emulator. For migration work, run `alembic upgrade head` and `alembic downgrade base` against a temporary `DATABASE_URL`.

## Working rules

- Never weaken crypto to make something pass. No fallbacks to `Math.random` or plaintext.
- Never log or persist secrets, keys, phrases, or mnemonic answers. Never read out or commit the signing key.
- Pushing to `master` publishes to production. `npm run build:apk` needs the existing signing key. Never set `CYPHER_NEW_KEY=1` without the owner's approval. Raise the version in `mobile/app.json` before building an update.
- Do not edit `mobile/android/`. It is generated. Use `mobile/app.json` and `mobile/plugins/`.
- Use throwaway profiles and databases. Do not touch `backend/ciphermind.db` or an existing browser vault.
- Do not print or commit `backend/.env`.
- Put shared logic in `packages/shared` with tests.
- ESLint fails on any warning and TypeScript rejects unused locals.
- `mobile/AGENTS.md` is Expo boilerplate. Its Expo Router guidance does not match this app. Check installed type definitions before using Expo APIs.
- Describe deniability and security honestly. Do not call the project production-ready.
- Keep these docs current when behavior changes.

## Not verified in this audit

Interactive web UI flows beyond the smoke test, the Android runtime, a real PostgreSQL server, `pip-audit`, and fresh dependency installs.

## Index

[PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) · [ARCHITECTURE.md](ARCHITECTURE.md) · [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) · [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md) · [DEVELOPMENT_SETUP.md](DEVELOPMENT_SETUP.md) · [DEPLOYMENT.md](DEPLOYMENT.md) · [DECISIONS_AND_HISTORY.md](DECISIONS_AND_HISTORY.md) · [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md) · [CHANGELOG.md](CHANGELOG.md)

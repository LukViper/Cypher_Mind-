# Cypher-Mind

Cypher-Mind is a privacy-focused, local-first password manager. Credentials are encrypted and stored on your device. A master password opens your profile, and a secret phrase opens one of several independently encrypted vaults. It is available as an Android app and in the browser.

New contributors and coding agents should read [docs/AI_HANDOVER.md](docs/AI_HANDOVER.md) first.

## Status

**Early release. No independent security audit.** Keep backups and be cautious with real credentials.

- The shared cryptography library passes its tests, and the main web flows passed a manual smoke test on the live site.
- The download site and web vault are live at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app).
- The signed Android APK (1.0.0) builds and is published, but it has not yet been run on a phone or emulator. Test it on a device before sharing it widely.
- Data moves between devices through encrypted backup files. Sync is experimental and only enabled in development.

Plausible deniability here means independently keyed vaults with an identical dashboard. It is not hidden-volume encryption and has not had an independent review. See [docs/KNOWN_ISSUES_AND_ROADMAP.md](docs/KNOWN_ISSUES_AND_ROADMAP.md).

## Features

- Local profile protected by a master password (Argon2id) with AES-256-GCM encryption
- Multiple vaults, each opened by its own secret phrase
- Credential storage with search, categories, favourites, tags, custom fields, and trash
- Password and passphrase generator
- Mnemonic passwords that link random words to personal memory cues
- Auto-lock and encrypted backup files
- Android app with screenshot blocking, optional biometric check, and clipboard clearing
- Experimental manual sync in development builds

A lost master password or secret phrase cannot be recovered. There is no reset that bypasses encryption.

## How it is used

1. Create a username and master password.
2. Create a secret phrase for your first vault.
3. Add credentials, or use **Mnemonic** to build one from three personal associations.
4. Lock the vault, add another vault, or export an encrypted backup from Settings.
5. To move devices, choose **Restore from backup** on the sign-in screen.

## Technology

| Path | Stack |
|---|---|
| `packages/shared/` | TypeScript, `hash-wasm` (Argon2id), Web Crypto, Vitest |
| `frontend/` | React 18, React Router 7, Vite 5, Tailwind CSS 3, IndexedDB, Vercel |
| `backend/` | FastAPI, SQLAlchemy, Alembic, SQLite, pytest (development only) |
| `mobile/` | Expo 58, React Native, Kotlin native module |

`frontend/android/` and `frontend/ios/` are an abandoned Capacitor shell.

## Quick start

Requires Node.js (24 recommended). Install the shared package first.

```bash
(cd packages/shared && npm install && npm test)
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

Android, with a JDK and the Android SDK installed:

```bash
cd mobile
npm install
npm run android
```

Optional backend, from the repository root:

```bash
python3 -m venv .venv
source .venv/bin/activate
cd backend
pip install -r requirements.txt
cp .env.example .env
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

See [docs/DEVELOPMENT_SETUP.md](docs/DEVELOPMENT_SETUP.md) for tests, builds, and troubleshooting.

## Release

```bash
(cd mobile && npm run build:apk)   # signed APK in mobile/release/
git add frontend/public/downloads frontend/src/release.json mobile/app.json
git commit -m "Release Android update"
git push origin master             # Vercel builds and publishes the site and APK
```

For a web-only change, just commit and push to `master`.

Back up `~/.cypher-mind/signing`. Updates to installed apps must be signed with that key, and the build script refuses to continue without it. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Documentation

- [AI handover](docs/AI_HANDOVER.md)
- [Project overview](docs/PROJECT_OVERVIEW.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Implementation status](docs/IMPLEMENTATION_STATUS.md)
- [Technical reference](docs/TECHNICAL_REFERENCE.md)
- [Development setup](docs/DEVELOPMENT_SETUP.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Decisions and history](docs/DECISIONS_AND_HISTORY.md)
- [Known issues and roadmap](docs/KNOWN_ISSUES_AND_ROADMAP.md)
- [Changelog](docs/CHANGELOG.md)

Earlier design notes, which may overstate what is finished: [plan.md](plan.md), [progress.md](progress.md), [SECURITY.md](SECURITY.md), [threat model](docs/vault-threat-model.md), [mnemonic design](docs/mnemonic-password-design.md), [security audit](docs/security-audit.md).

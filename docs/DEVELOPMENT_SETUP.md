# Development Setup

Audit date: 2026-12-30. Rechecked 2026-12-31. Commands are for a POSIX shell and start at the repository root unless noted. The checks in section 7 and the web build were rerun on 2026-12-31. The migrations and servers were run on 2026-12-30, on alternate ports with a throwaway database and without `--reload`. Audit builds went to temporary directories.

## 1. Prerequisites

| Tool | Requirement | Used in this audit |
|---|---|---|
| Git | Any recent version | Installed |
| Node.js and npm | No version is pinned by the project. Vite 5 and Vitest 2 need Node 18 or 20+. Expo 58 and React Native 0.88 need Node `^22.13.0`, `^24.3.0`, or 26+. Use Node 24. | Node 24.19.0, npm 11.17.0 |
| Python | Only for the backend. The code uses `X \| None` syntax, so 3.10 or newer. | 3.14.10 |
| JDK and Android SDK | Only for Android builds. SDK expected at `$ANDROID_HOME` or `~/Android/Sdk`. The 1.0.0 APK was compiled against SDK 37. | JDK 25 present |
| Browser | A current browser with Web Crypto, WebAssembly, and IndexedDB | Chromium-based |

Install Node from nodejs.org or with `nvm`, and Python from python.org or your package manager. These installs were not performed in this audit.

## 2. Get the source

```bash
git clone https://github.com/LukViper/Cypher_Mind- Cypher_mind
cd Cypher_mind
```

The trailing hyphen is part of the repository name. The clone itself was not run. `git ls-remote origin` confirmed the remote is reachable.

## 3. Install dependencies

Install the shared package first. `frontend/tsconfig.json` includes the shared test files, so the web build fails without `packages/shared/node_modules`.

```bash
(cd packages/shared && npm ci)
(cd frontend && npm ci)
(cd mobile && npm ci)   # optional
```

`npm ci` was not run in this audit. `npm install` is what the older READMEs use.

Backend (optional):

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

Virtualenv creation and `pip install` were not rerun. The existing `.venv` was used.

## 4. Environment variables

The web app needs none. For the backend:

```bash
cp backend/.env.example backend/.env
```

The example values are for local development only. See [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md#configuration) for every variable. `CIPHERMIND_API_PROXY` must be set in the shell because `vite.config.ts` reads `process.env` directly.

## 5. Initialize the database

Run from `backend/`, since both `.env` and the SQLite path are relative to the working directory.

```bash
cd backend
../.venv/bin/alembic upgrade head
```

This creates `backend/ciphermind.db`. To start over locally, stop the server and delete that file. `alembic downgrade base` also works on SQLite and drops all data.

## 6. Run development servers

Backend (optional), in one terminal:

```bash
cd backend
../.venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Check it with `curl http://127.0.0.1:8000/api/health`. API docs are at `http://127.0.0.1:8000/docs`. The older README binds `0.0.0.0`. Use that only if another device must reach the API.

Web, in another terminal:

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173`. If the backend is on another port, run `CIPHERMIND_API_PROXY=http://127.0.0.1:8010 npm run dev`.

Android (not run in this audit). The app needs its native module, so Expo Go will not work:

```bash
cd mobile
npm run android   # builds and installs a development build
npm start         # later sessions
```

## 7. Run checks

```bash
(cd packages/shared && npm test)                 # 39 passed
(cd packages/shared && npx tsc -p .)             # passed
(cd backend && ../.venv/bin/python -m pytest -q) # 9 passed
(cd frontend && npm run lint)                    # passed
(cd mobile && npm run typecheck)                 # passed
```

There are no automated tests for the web UI or the mobile app. After UI changes, manually check registration, vault creation, entry CRUD, locking, reload, a second vault, backup export and restore, and sync if affected. Use a separate browser profile or port so you do not disturb an existing local vault.

## 8. Build artifacts

```bash
(cd frontend && npm run build)    # output: frontend/dist
(cd frontend && npm run preview)  # usually http://localhost:4173
```

During the audit the build was written to a temporary directory with `vite build --outDir`. Sync is hidden in production builds.

Signed Android APK (used for the 1.0.0 release, about 6 minutes on the development machine; not rerun on 2026-12-31):

```bash
cd mobile
npm run build:apk
```

This needs the existing signing key, updates the generated `mobile/android/` project, writes the APK to `mobile/release/` and `frontend/public/downloads/`, and rewrites `frontend/src/release.json`. You only need it for a release. See [DEPLOYMENT.md](DEPLOYMENT.md).

## 9. Docker

Not supported. The repository has no Dockerfile or Compose file.

## 10. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `Cannot find module 'vitest'` in `../packages/shared/src/*.test.ts` | Shared dependencies missing | `cd packages/shared && npm ci` |
| Sync section missing | Production build without `VITE_API_URL` | Use `npm run dev` |
| `Missing frontend/public/downloads/...` or `APK checksum ... does not match` | APK missing or out of step with `release.json` | Commit both files from the same `npm run build:apk` run |
| `Signing key not found` | Keystore missing | Restore `~/.cypher-mind/signing` from backup |
| `This signing key differs from the one used for the previous release.` | Wrong keystore in `CYPHER_KEY_DIR` | Restore the original key |
| `Install expo-system-ui in your project` during the APK build | `userInterfaceStyle` in `mobile/app.json` needs that package | Warning only. The build continues. |
| `crypto.subtle` is undefined | Page opened over plain HTTP on a LAN address | Use `localhost` or HTTPS |
| `no such table: sync_accounts` | Migrations not run, or server started outside `backend/` | Run `alembic upgrade head` from `backend/` |
| Sync shows a generic failure | Backend down or on another port | Start it, or set `CIPHERMIND_API_PROXY` |
| Sync shows "Unprocessable Entity" | Username under 3 or password under 8 characters | Meet the limits in `backend/app/schemas/sync.py` |
| `Too many requests` | 20 sync auth calls per minute. Each upload or download signs in again. | Wait a minute |
| `A local profile already exists on this device` | One profile per origin | Sign in, or clear site data for that origin (destroys the vault) |
| `Profile temporarily locked` | Five wrong master passwords | Wait 30 seconds |
| Login fails with a DOMException or empty message after sync download | CM-02 | Restore a backup from the login page |
| `alembic check` fails on `ix_vault_entries_deleted_flag` | Known schema drift (CM-18) | Ignore or add a migration |
| Many `DeprecationWarning`s in pytest on Python 3.14 | Old Starlette | Harmless for now. Add `-p no:warnings` to hide them. |
| Vite starts on 5174 | 5173 is taken. IndexedDB is per origin, so the vault appears missing. | Free port 5173 or pass `--strictPort` |
| Mobile: `This build is missing the native security module` | Running in Expo Go, on iOS, or in a stale build | `npm run android` |
| Mobile: `Encryption self-test failed` | Native and web crypto disagree | Compare `CypherNativeModule.kt` with `verifyCrypto` |

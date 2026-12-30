# Deployment

Audit date: 2026-12-30. Rechecked 2026-12-31.

## Current state

The site and APK went live on 2026-12-30.

| Item | State |
|---|---|
| Hosting provider | Vercel, project `cypher-mind`. The plan was recorded as Hobby at release time and was not rechecked. Connected to the GitHub repository `LukViper/Cypher_Mind-`. |
| Live URL | [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app). No custom domain. |
| Android release | 1.0.0 (versionCode 1), 21 MB, Android 7.0+ (API 24), targeting API 36. Published 2026-12-30. Checksums are in `frontend/src/release.json`. Not yet run on a device. |
| Last check | 2026-12-31: routes and security headers correct, unknown paths return 404, and the live APK matches its SHA-256. |
| Backend and database hosting | None. The hosted site is static. |
| CI/CD | Vercel builds and deploys every push to `master`. The APK is still built and signed on a developer machine. No CI test workflow. |
| App stores | None. The APK is sideloaded. |

The first release was uploaded with the Vercel CLI. Deployment moved to Git on 2026-12-31.

## Release pipeline

```mermaid
flowchart LR
  K["Signing key outside repo"] --> A["npm run build:apk"]
  A --> R["APK and release.json"]
  R --> D["git push origin master"]
  D --> S["Vercel build"]
  S --> V["Vercel production"]
```

### 1. Build the APK

In `mobile/`, run `npm run build:apk`. `mobile/scripts/build-apk.sh`:

1. Creates an RSA 4096 signing key in `$CYPHER_KEY_DIR` (default `~/.cypher-mind/signing`) only when no earlier release exists. If `release.json` already records a certificate and the key is missing or different, the script stops. `CYPHER_NEW_KEY=1` overrides that.
2. Runs `expo prebuild --platform android --no-clean`, which keeps the existing `mobile/android/` directory. `mobile/plugins/withReleaseBuild.js` adds release signing and minification.
3. Runs `./gradlew assembleRelease` for `arm64-v8a`, `armeabi-v7a`, and `x86_64` with 3 workers (`CYPHER_WORKERS`) and a 2.5 GiB heap. The recorded 1.0.0 build took about 6 minutes.
4. Copies the APK to `mobile/release/`, then verifies the signature and certificate with `apksigner` (see CM-32).
5. Replaces any APK in `frontend/public/downloads/` and writes `frontend/src/release.json`.

For an update, raise `expo.version` and `expo.android.versionCode` in `mobile/app.json` first. The script does not check that either increased. `minAndroid` is hardcoded in the script. The script uses GNU `stat -c` and `sha256sum`, so it expects Linux.

### 2. Deploy the site

Commit `frontend/public/downloads/`, `frontend/src/release.json`, and `mobile/app.json`, then push to `master`. Vercel builds and publishes automatically. For a web-only change, just commit and push. Other branches get preview deployments.

The Vercel project's root directory is the repository root. `vercel.json` there installs dependencies for `packages/shared` and `frontend`, runs `npm run build:vercel` in `frontend/`, and serves `frontend/dist`. That build first runs `frontend/scripts/verify-apk.mjs`, which fails if the committed APK is missing or its checksum differs from `release.json`.

`vercel.json` also sets:

- Rewrites to `index.html` for each known route. Other paths return 404. **Add new routes there too.**
- CSP and other security headers. **Keep the CSP identical to `PROD_CSP` in `frontend/vite.config.ts`.**
- Immutable caching for `/assets/` and download headers for APK files.

### Environment variables

The static site needs none. Leave `VITE_API_URL` unset: setting it enables the unsafe sync flow (CM-02), and `vercel.json` would block a cross-origin API (CM-28). Android build variables are listed in [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md#configuration).

### Checks after deploying

- The landing page loads and shows the expected version and checksum.
- `/login` and `/dashboard` load directly.
- The downloaded APK matches the published SHA-256.
- A test profile can be created and unlocked in the web vault.

From the repository root:

```bash
SITE=https://cypher-mind.vercel.app
curl -sI "$SITE/dashboard"
curl -s "$SITE$(node -p "require('./frontend/src/release.json').file")" | sha256sum
node -p "require('./frontend/src/release.json').sha256"
```

### Health checks

The static site has no health endpoint.

## Backend (not deployed, proposed)

The following is derived from the code and has not been carried out. Before hosting the backend, fix CM-02, CM-04, CM-05, CM-07, CM-09, and CM-11 in [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md).

- **Install:** `pip install -r backend/requirements.txt`. This also installs test dependencies.
- **Migrate:** `alembic upgrade head` from `backend/`.
- **Start:** `uvicorn app.main:app --host 0.0.0.0 --port "$PORT"` from `backend/`. The app does not read `PORT` itself.
- **Workers:** Keep one worker while rate limiting is in memory.
- **Health:** `GET /health` or `GET /api/health`. Both return 200 without touching the database.

### Environment variables

| Variable | Production guidance |
|---|---|
| `JWT_SECRET` | Long random secret from the host's secret store. The code silently falls back to a public default. |
| `DEBUG` | `false`. Defaults to `true`. |
| `APP_ENV` | `production`. Currently has no effect. |
| `DATABASE_URL` | `postgresql+psycopg://...` or a SQLite path on persistent storage |
| `CORS_ORIGINS` | Only the production origin |
| `APP_NAME`, `LOG_LEVEL`, `JWT_ACCESS_TTL_MINUTES`, `JWT_REFRESH_TTL_DAYS`, `JWT_ALGORITHM` | Optional. See [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md#configuration). |

Generate a secret with `python3 -c "import secrets; print(secrets.token_urlsafe(48))"` and store it directly in the secret manager.

### Database

SQLite is the only tested engine. On hosts with ephemeral disks it loses all data. PostgreSQL needs CM-09 fixed first. A URL containing `%` will break `config.set_main_option` in `backend/alembic/env.py` because of ConfigParser interpolation.

## Backup and recovery

| Data | Available method | Limits |
|---|---|---|
| User vault (web and Android) | Export an encrypted backup in Settings. Restore from the sign-in screen or Settings. | Manual. Uninstalling the app or clearing browser data deletes local vaults. |
| Android signing key | Copy `~/.cypher-mind/signing` to secure offline storage | **Critical.** Without it, installed apps cannot be updated in place. The script refuses to replace a missing key unless `CYPHER_NEW_KEY=1`. |
| Synced catalog | `GET /api/sync/blob` | Only one version. Unusable without the original `catalogSalt`. |
| Server database | Copy the SQLite file while stopped, or use the database host's backups | No procedure or schedule exists. |
| Source code | Git remote | Includes the published APK. The signing key and `backend/.env` are not in Git. |
| Website | Vercel's rollback to an earlier deployment | Standard Vercel feature, not tested here. |

Rotating `JWT_SECRET` invalidates all access tokens. Users simply sign in to sync again.

## Known limitations

- **Web vaults are tied to one origin.** Changing the domain, or sending users to per-deployment preview URLs, hides their vaults. Keep using `cypher-mind.vercel.app` unless users are told to move their data with a backup.
- Android releases depend on one developer machine and its signing key.
- Sideloaded apps get no automatic updates.
- Only the latest APK is hosted, and its URL changes with each version.
- Each released APK (about 21 MB) stays in Git history. GitHub warns above 50 MB and rejects files above 100 MB.
- The backend, if hosted, has open registration, unbounded storage, no deletion, exposed `/docs`, and per-process rate limiting.

## Deploying from scratch

1. Install Node, a JDK, and the Android SDK.
2. Restore the signing key directory, or, for a genuinely new app, run the first build with `CYPHER_NEW_KEY=1` and back the key up.
3. Install dependencies in `packages/shared`, `frontend`, and `mobile`.
4. Run `npm run build:apk` in `mobile/`.
5. Test the APK on a device.
6. Commit and push. Connect the repository to the Vercel project with the repository root as its root directory.
7. Run the post-deploy checks.

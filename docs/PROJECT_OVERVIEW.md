# Project Overview

Audit date: 2026-12-30. Rechecked on 2026-12-31, after the first public release. New contributors and AI agents should start with [AI_HANDOVER.md](AI_HANDOVER.md).

## What Cypher-Mind is

Cypher-Mind (originally named CipherMind) is a local-first password manager. Credentials are encrypted on the user's device and stored there. It is offered as a sideloaded Android APK and as a browser vault. A sync server exists in the repository for development use only.

Access has two steps:

1. A **master password** signs in to the single local profile and decrypts a catalog of vaults.
2. A **secret phrase** selects and opens exactly one vault from that catalog. Each vault has its own random encryption key.

## Problems it addresses

The repository has no formal product brief. The goals below come from `plan.md`, `docs/mnemonic-password-design.md`, `docs/vault-threat-model.md`, and the landing page text in `frontend/src/features/auth/LandingPage.tsx`.

- Store credentials securely without depending on a server.
- Help users remember strong passwords by tying randomly generated password words to personal memory cues.
- Let a user keep several independently encrypted vaults, so that opening one does not reveal which vault the user considers genuine.

## Target users

No formal definition exists. The landing page addresses individual Android users who want a free offline password manager, and offers the browser vault to iPhone, iPad, and desktop users.

## Features

| Feature | Web | Android |
|---|---|---|
| Local profile with master password | Yes | Yes |
| Multiple vaults opened by secret phrase | Yes | Yes |
| Create, view, edit, delete, restore, search credentials | Yes | Yes |
| Category selection | Yes | No |
| Password, passphrase, and mnemonic generation | Yes | Yes |
| Change secret phrase | Yes | Yes |
| Change master password | Yes | No |
| Encrypted backup export and restore | Yes | Yes |
| Idle auto-lock | 1–30 minutes | Fixed 5 minutes, plus lock on backgrounding |
| Optional sync | Development builds only | No |
| Biometric check and screenshot blocking | No | Yes |

See [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) for the verified status of each feature.

## Components

| Path | Role |
|---|---|
| `packages/shared/` | TypeScript cryptography, vault engine, password and mnemonic generation, backups |
| `frontend/` | React website with the APK download page and the browser vault |
| `mobile/` | Expo app for Android with a native Kotlin crypto module |
| `backend/` | FastAPI service for optional sync (development only), plus a legacy per-entry vault API |
| `frontend/android/`, `frontend/ios/` | Abandoned Capacitor shell |
| `docs/` | Handover documentation and earlier design and security notes |

## Scope and non-goals

From `plan.md` and `docs/vault-threat-model.md`:

- There is no password or phrase reset that bypasses encryption.
- The multi-vault design is limited plausible deniability. It is **not** hidden-volume encryption: anyone with the master password can count the vaults.
- No protection is claimed on a compromised or already unlocked device.
- No paid or external AI service is used.

## Maturity

**Early public release (1.0.0). Not independently audited.**

- The shared cryptography library and the backend API pass their automated tests (39 and 9 tests).
- The web and Android apps have broad, similar feature sets and no automated UI tests. The main web flows passed a manual smoke test on the live site.
- The site and Android APK 1.0.0 are live at [https://cypher-mind.vercel.app](https://cypher-mind.vercel.app). The APK has not been run on a device.
- Sync is hidden in production builds, and its download path can still make a profile unreadable.
- There is no CI and no iOS build.

`plan.md` and `progress.md` describe phases 1–7 as implemented and list the release as Phase 8. Treat those statements as the authors' claims. This audit found several gaps, listed in [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md).

## Ownership and license

The Git remote is `https://github.com/LukViper/Cypher_Mind-`. There is no project license at the repository root. `mobile/LICENSE` is the MIT license from the Expo template and names Expo as copyright holder.

## Documentation index

- [AI_HANDOVER.md](AI_HANDOVER.md): briefing for a new agent or developer
- [ARCHITECTURE.md](ARCHITECTURE.md): system design and data flow
- [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md): feature-by-feature status
- [TECHNICAL_REFERENCE.md](TECHNICAL_REFERENCE.md): APIs, schemas, modules, configuration
- [DEVELOPMENT_SETUP.md](DEVELOPMENT_SETUP.md): local setup and testing
- [DEPLOYMENT.md](DEPLOYMENT.md): release process and hosting
- [DECISIONS_AND_HISTORY.md](DECISIONS_AND_HISTORY.md): decisions and evolution
- [KNOWN_ISSUES_AND_ROADMAP.md](KNOWN_ISSUES_AND_ROADMAP.md): bugs, risks, priorities
- [CHANGELOG.md](CHANGELOG.md): chronological milestones

Earlier documents kept for reference: `plan.md`, `progress.md`, `SECURITY.md`, [vault-threat-model.md](vault-threat-model.md), [mnemonic-password-design.md](mnemonic-password-design.md), [security-audit.md](security-audit.md), `frontend/README.md`, `mobile/README.md`.

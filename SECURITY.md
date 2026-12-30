# Cypher-Mind security notes

This document describes the current implementation. It is not a formal audit. Plausible deniability is not production-ready. See `docs/security-audit.md`.

## Secrets

| Secret | Where it lives | Persistence |
|---|---|---|
| Master password | User memory | Never stored |
| Secret phrase | User memory | Never stored |
| Backup passphrase | User memory | Never stored |
| Auth verifier | Argon2id hash of the master password | Local encrypted profile |
| Catalog key | Derived in memory after authentication | Never stored |
| Vault key | Client memory while that vault is unlocked | Wrapped ciphertext only |
| Entry secrets | Client memory while that vault is unlocked | AES-256-GCM ciphertext |
| Mobile device key | Keychain/Keystore | Wrapped profile file |

## Cryptography

- Master password handling: Argon2id via `hash-wasm` (19 MiB, 2 iterations, unique salts)
- Auth verifier and catalog key use separate salts
- Each vault phrase derives an independent Argon2id wrapping key
- Each vault key is a random 256-bit value, not derived from personal information
- Vault wrapping and payload encryption: AES-256-GCM with a random 96-bit IV
- Changing a phrase rewraps only that vault key
- Changing the master password re-encrypts the catalog and leaves vault keys unchanged
- Local backups wrap the encrypted profile with a separate Argon2id-derived key
- Optional sync stores opaque ciphertext blobs only

## Client responsibilities

- Derive keys, wrap/unwrap the selected vault key, encrypt/decrypt that vault's entries
- Keep only the currently unlocked vault key in memory
- Lock on idle timeout, explicit lock, logout, backgrounding, and mobile app switch
- Clear decrypted entries when the vault locks
- Return a generic error on failed phrase unlock
- Rate-limit repeated master-password failures locally and API requests on the optional server
- Generate passwords with `crypto.getRandomValues` and rejection sampling
- Build mnemonic passwords with `CM-MNEMONIC-v1`
- Count mnemonic-password entropy only from the random recipe
- Keep mnemonic answers in memory and omit them from persistence
- Copy secrets with automatic clipboard clearing where the browser permits clipboard reads
- Refuse a master-password reset or phrase reset that bypasses encryption
- Apply a Content Security Policy on the web client
- Block screenshots in the Expo app

## Residual risks

- XSS in the web origin can steal in-memory keys
- A compromised device or browser can observe unlocked plaintext
- Catalog ciphertext length leaks approximate total size without the master password
- After master-password decryption, vault count, vault IDs, wrapped keys, and per-vault ciphertext sizes are visible
- Weak phrases remain brute-forceable after master-password compromise
- This is not hidden-volume encryption
- Optional sync reveals blob size and update times
- Complete protection against a compromised endpoint is not claimed
- Plausible deniability requires a separate security review before any production claim

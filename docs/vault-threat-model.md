# Cypher-Mind vault threat model (Phase 3)

This is an engineering threat model for the local multi-vault design. It is not a production security review. Plausible deniability is **not** marked production-ready.

## Distinguishing claims

**Plausible deniability** here means: after the master password is known, an observer should not be able to tell which independently encrypted vault the user treats as genuine.

**Hidden-volume encryption** would try to hide whether additional vaults exist at all. Cypher-Mind does **not** implement hidden volumes.

## Assets

- Master password
- Secret phrases
- Per-vault random encryption keys
- Credential plaintext
- Catalog of vault headers

## What an attacker can access

| Attacker | Access |
|---|---|
| IndexedDB / disk copy, no passwords | Username, Argon2 salts, auth verifier, encrypted catalog blob, KDF parameters, catalog ciphertext length |
| Master password only | Decrypted catalog: vault count, vault IDs, per-vault salts, wrapped vault keys, per-vault ciphertext sizes |
| One secret phrase, no master password | Nothing useful by itself if the catalog remains encrypted |
| Master password + one phrase | That one vault's credentials |
| Unlocked session / malware / XSS | The currently unlocked vault plaintext and in-memory keys |
| Full source code | The deniability design, including that vault count is visible after master-password decryption |

## What an attacker cannot access

- Vault plaintext without the matching phrase, unless the endpoint is already compromised
- Another vault's key merely because one vault is unlocked
- A lost phrase by resetting the master password
- Hidden-volume deniability

## IndexedDB exposure

The local database stores:

- username in plaintext
- auth salt and Argon2 verifier
- catalog salt
- one encrypted catalog blob
- lockout counters and timestamps

It does **not** store secret phrases, master passwords, or vault keys in plaintext.

Because vault payloads live inside the encrypted catalog, an attacker without the master password cannot count vaults from separate IndexedDB records. Catalog ciphertext length still leaks approximate total size.

## Metadata that can reveal vault relationships

After the master password is known, the decrypted catalog reveals:

- how many vaults exist
- random vault IDs
- wrapped-key sizes
- per-vault ciphertext sizes, which correlate with credential volume

The dashboard does not label vaults or show other vaults' names, counts, or credentials. That UI consistency does not hide catalog metadata from someone who can decrypt the catalog.

Favourite flags, categories, entry timestamps, and per-entry ciphertext sizes are stored inside each vault's encrypted payload, so they are not visible until that vault is unlocked.

## Compromise cases

### Master password compromised

The attacker can authenticate, decrypt the catalog, and learn vault count and sizes. They still need each vault's phrase to unwrap that vault key. Weak phrases can be brute-forced offline. There is no master-password reset that recovers vault plaintext.

### Secret phrase compromised

If the master password is also known, that phrase opens its vault only. A lost or stolen phrase does not unlock a different vault. Phrase reuse across vaults would collapse isolation and is rejected at creation.

### Device already unlocked

If a vault is unlocked, the current vault key and decrypted credentials are in memory. Auto-lock, manual lock, logout, and process reload drop that key. An attacker at an unlocked device can read the open vault. This architecture does not protect against that.

## Key hierarchy

```text
Master password
  ├─ Argon2id(auth_salt)     -> auth verifier
  └─ Argon2id(catalog_salt)  -> catalog key
        └─ AES-256-GCM catalog
              headers: vault_id, phrase_salt, wrapped_vault_key, kdf
              payloads: vault_id -> AES-256-GCM(vault_key, entries)
              no genuine/decoy flag, no vault names

Secret phrase i
  └─ Argon2id(phrase_salt_i) -> wrapping key i
        └─ AES-256-GCM unwraps random vault key i
```

Rules:

- Master authentication is separate from vault encryption.
- Vault keys are random, not derived from phrases or personal answers.
- Unlock attempts every catalog header and keeps only the matching vault key.
- Failed unlocks return a generic error and load no entries.
- Phrase change rewraps only that vault key.
- A lost phrase cannot be recovered. Another phrase will not open that vault.

## Residual limitations

- This is not hidden-volume encryption.
- Catalog decryption reveals vault count.
- Weak phrases remain brute-forceable after master-password compromise.
- Compromised endpoints defeat deniability.
- Backups of IndexedDB inherit the same ciphertext and metadata properties.
- Plausible companion credentials must be added while the target vault is open, because writing another vault would require that vault's key.
- Production readiness requires a separate security review.

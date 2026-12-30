# Mnemonic-driven password design review

This review was written before changing the mnemonic password construction. It is an engineering review, not a production audit.

## Product requirement

The mnemonic is the mechanism the user uses to create and remember the actual password. The previous Phase 2 design generated an independent random password and treated the mnemonic as a label for a vault entry. That did not meet the product requirement.

## Security implications

### Deterministic mnemonic transformations

A password that is only a deterministic rewrite of personal answers is reproducible, which is useful for memory, and also reproducible by an attacker who knows the rewrite rules. Determinism is required for reconstruction. Determinism without an independent random input makes the password only as strong as the answers.

Concatenating answers and substituting letters with numbers is a deterministic transformation of low-entropy material. Cypher-Mind does not use that construction.

### Personal-answer predictability

Association answers are memorable because they are personal. That same property makes them predictable to people who know the user, and vulnerable to targeted dictionaries. Personal answers contribute **zero claimed cryptographic entropy**.

### Offline dictionary attacks

If a website stores a hash of the password, an attacker can try likely answers and apply any public mnemonic transform. If the password contains the answers, those guesses are cheap. Cypher-Mind therefore keeps personal answers out of the password string. The answers order and label the password; they are not the password.

### Entropy contributed by random components

Each password receives a fresh CSPRNG recipe:

- 9 unique words from the 320-word list, 3 words bound to each theme
- a 2-digit number
- 1 symbol from an 8-character set

Claimed entropy is only:

\[
9 \log_2 320 + \log_2 100 + \log_2 8 \approx 84.5 \text{ bits}
\]

The mnemonic story does not add to that figure.

### Password reconstruction and recovery

A high-entropy password cannot be reconstructed from the mnemonic alone. Two recovery paths exist:

1. **In the app.** The vault stores the password and an encrypted reconstruction recipe. After unlock, the user recalls the mnemonic, and Cypher-Mind rebuilds the same password from the stored recipe. The user does not memorize a second random secret.
2. **From memory.** The user remembers the story, which contains the password words in theme order. This is the memorability goal.

If the recipe were a user-memorized salt or pepper, the design would defeat the memorability goal. The recipe is stored encrypted in the vault instead.

Without the vault, losing the memorized story means the password is unrecoverable from the personal answers alone. That limitation is intentional.

### Whether users can remember the actual password

Yes, if the password is a passphrase whose words appear in the mnemonic story. Each personal cue retrieves three password words. The mapping is shown during creation. The user practices the story, not a disconnected random string.

The mnemonic alone does not produce an unguessable password. Strength comes from the CSPRNG recipe woven into that story.

## Chosen construction: CM-MNEMONIC-v1

```text
answers -> mnemonic story
CSPRNG  -> recipe: 9 words, 2-digit number, 1 symbol, unique salt
password = word1-word2-...-word9-NN!
mapping  = theme/answer i -> words 3i..3i+2
```

Regeneration draws a new independent recipe and rebuilds the story and password together.

## Rejected constructions

| Construction | Why it was rejected |
|---|---|
| Independent random password plus unrelated mnemonic | Does not let the mnemonic create or recall the actual password |
| Concatenate answers and apply leetspeak | Predictable, low entropy, leaks answers |
| Argon2(answers \|\| salt) rendered as a password | Stronger if salt is secret, but the user cannot understand or reproduce the output, and a stored salt still requires the vault |
| User-memorized random salt | Adds a second secret and defeats memorability |

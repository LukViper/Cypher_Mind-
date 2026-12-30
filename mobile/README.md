# Cypher-Mind mobile

Expo Android and iOS app for Cypher-Mind. Shared cryptography lives in `packages/shared`.

- Profile ciphertext is wrapped with a device key stored in the Keychain/Keystore via `expo-secure-store`.
- Biometrics confirm the local session. They do not replace the master password or secret phrase.
- Screenshot capture is blocked while the app is open.
- Backgrounding locks the vault and wipes the in-memory vault key.
- Credentials are created with the shared CSPRNG generator and stored in the encrypted vault payload.

```bash
cd mobile
npm install
npx expo start
```

The web app remains the primary verified client. Native simulator builds depend on the local Android/iOS toolchain.

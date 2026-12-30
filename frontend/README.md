# Cypher-Mind frontend

React + TypeScript + Vite + Tailwind UI for Cypher-Mind. The vault is local-first and does not require the API. After the master password, a secret phrase opens one independently encrypted vault.

The web app includes the dashboard, mnemonic password flow, settings, security interface, encrypted local backups, optional ciphertext sync, tags, and custom fields. Production builds apply a strict Content Security Policy.

Capacitor remains in this tree as a leftover shell. Native Android/iOS now lives in `mobile/`.

## Web

```bash
npm install
npm run dev
```

Optional sync uses `/api`. Point the Vite proxy at the Cypher-Mind backend if it is not on port 8000:

```bash
CIPHERMIND_API_PROXY=http://127.0.0.1:8010 npm run dev
```

## Production build

```bash
npm run build
```

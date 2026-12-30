import { fileURLToPath, URL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const DEV_CSP =
  "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self' http://127.0.0.1:* http://localhost:* ws://127.0.0.1:* ws://localhost:*; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const apiOrigin = process.env.VITE_API_URL?.startsWith('http') ? ` ${new URL(process.env.VITE_API_URL).origin}` : '';

// 'wasm-unsafe-eval' is required by the WebAssembly Argon2id implementation. Keep in sync with vercel.json.
const PROD_CSP =
  `default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; font-src 'self'; connect-src 'self'${apiOrigin}; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'`;

function cspPlugin(): Plugin {
  return {
    name: 'cypher-mind-csp',
    transformIndexHtml(html, context) {
      // Browsers ignore frame-ancestors in a meta tag; it is sent as a header.
      const policy = context.server ? DEV_CSP : PROD_CSP.replace("; frame-ancestors 'none'", '');
      return html.replace(/content="default-src[^"]*"/, `content="${policy}"`);
    },
  };
}

export default defineConfig({
  plugins: [react(), cspPlugin()],
  resolve: {
    alias: {
      '@cypher-mind/shared': fileURLToPath(new URL('../packages/shared/src/index.ts', import.meta.url)),
    },
  },
  build: {
    // Fonts must be served as files because the CSP does not allow data: fonts.
    assetsInlineLimit: 0,
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: process.env.CIPHERMIND_API_PROXY ?? 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
    },
    watch: {
      ignored: ['**/android/**', '**/ios/**', '**/dist/**'],
    },
  },
  preview: {
    headers: {
      'Content-Security-Policy': PROD_CSP,
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
    },
  },
});

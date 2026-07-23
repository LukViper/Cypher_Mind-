import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Placeholder Vite configuration for the React + TypeScript frontend scaffold.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
});

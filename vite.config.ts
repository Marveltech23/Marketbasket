import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    sourcemap: false,
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
    fs: {
      deny: ['.env', '.env.*', '*.{crt,pem,key}', '**/.git/**'],
    },
  },
});

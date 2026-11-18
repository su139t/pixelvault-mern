import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.join(rootDir, 'src') } },
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': { target: process.env.VITE_DEV_API_URL || 'http://127.0.0.1:5000', changeOrigin: true } } },
});

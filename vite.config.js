import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: false,
    // Permite hosts de preview/túnel local (ex.: trycloudflare.com)
    allowedHosts: true,
  },
  preview: {
    port: 5173,
    open: false,
    // Permite hosts de preview/túnel local (ex.: trycloudflare.com)
    allowedHosts: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});

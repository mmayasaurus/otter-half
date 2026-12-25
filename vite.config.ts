import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

// The dev server proxies /api (HTTP and WebSocket) to the local Worker started by `npm run dev:up`.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    // Many people edit this tree at once and every tool writes scratch files into it, so an open page is never
    // reloaded behind a test's back: each page load serves the latest code. OH_HMR=1 turns hot reloading on.
    hmr: process.env.OH_HMR === '1',
    watch: { ignored: ['**/.tmp/**', '**/.shots/**', '**/.wrangler/**', '**/dist/**', '**/worker/**', '**/docs/**'] },
    proxy: {
      '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true, ws: true },
    },
  },
  // Listed up front: discovering one of these later would re-bundle dependencies under everybody's open pages.
  optimizeDeps: {
    include: [
      'react', 'react-dom', 'react-dom/client', 'react/jsx-runtime', 'react/jsx-dev-runtime', 'motion/react',
      'lucide-react', 'wouter', 'wouter/use-browser-location', 'idb-keyval', 'clsx', 'date-fns', 'qrcode-generator',
      '@dnd-kit/core', '@dnd-kit/sortable', '@dnd-kit/utilities', 'chess.js',
    ],
  },
  worker: {
    format: 'es',
    // Bot and generator workers use only pure functions from the kits. Without this their bundles would also
    // carry whatever the kits' index files re-export: React, the SDK runtime and the services.
    rolldownOptions: {
      treeshake: { moduleSideEffects: [{ test: /src\/(kits|core)\/.*\.tsx?$/, sideEffects: false }] },
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
  },
});

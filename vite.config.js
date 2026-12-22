import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  server: { hmr: false, watch: { ignored: ['**/tools/geo/**', '**/.shots/**', '**/docs/**'] } },
  build: { target: 'es2023', chunkSizeWarningLimit: 3000, assetsInlineLimit: 0 },
});

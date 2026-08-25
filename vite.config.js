import { defineConfig } from 'vite';

// base HARUS sama persis dengan nama folder di GitHub Pages
// (https://riski-hariyanto.github.io/rahayu-hijab/) — tanpa ini, semua path asset
// hasil build (JS/CSS) akan merujuk ke root domain (/assets/...) alih-alih
// /rahayu-hijab/assets/..., dan tetap 404 di GitHub Pages meskipun dist/ sudah benar.
export default defineConfig({
  base: '/rahayu-hijab/',
  server: {
    port: 5173
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
});
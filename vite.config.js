import { defineConfig } from 'vite';

// base '/' — untuk deploy di root domain (Vercel/Netlify: hijab-ayu.vercel.app/).
// CATATAN: kalau nanti pindah/ikut deploy ke GitHub Pages di subfolder
// (namauser.github.io/rahayu-hijab/), base ini perlu diganti balik ke
// '/rahayu-hijab/' — base HARUS sama persis dengan path tempat situs benar-benar
// di-hosting, atau semua asset JS/CSS hasil build akan 404 seperti yang baru
// terjadi di Vercel.
export default defineConfig({
  base: '/',
  server: {
    port: 5173
  },
  build: {
    outDir: 'dist',
    sourcemap: true
  }
});

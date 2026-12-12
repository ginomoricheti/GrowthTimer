import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// Static hosts serve index.html at the site root, so the landing page is renamed on output.
const indexHtml = (): Plugin => ({
  name: 'landing-index-html',
  enforce: 'post',
  generateBundle(_options, bundle) {
    const page = bundle['landing.html']
    if (page) page.fileName = 'index.html'
  },
})

// The landing page is a separate build: its video must not end up inside the desktop installer,
// which packages `dist` (vite.config.ts). Dev: `npm run dev:landing`; build: `npm run build:landing`.
export default defineConfig({
  base: './',
  publicDir: 'landing-public',
  plugins: [react(), indexHtml()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'dist-landing',
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, 'landing.html'),
    },
  },
})

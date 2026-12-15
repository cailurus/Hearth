import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const resolve = createRequire(import.meta.url).resolve

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), {
    name: 'lucide-catalog',
    generateBundle() {
      // The Go search API reads metadata from the same package as the picker.
      for (const file of ['tags.json', 'LICENSE']) {
        const source = readFileSync(resolve(`lucide-static/${file}`))
        this.emitFile({ type: 'asset', fileName: `lucide/${file}`, source })
      }
    },
  }],
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
      '/assets': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'lucide-icons': ['lucide-react'],
          'pinyin': ['tiny-pinyin'],
        },
      },
    },
  },
})

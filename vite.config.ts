import { cpSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
import manifest from './manifest.json'

// Ship Excalidraw's fonts with the extension (page CSP may block its CDN).
// Xiaolai (CJK, ~12MB) is skipped; Excalidraw falls back to its CDN for it.
function excalidrawFonts(): Plugin {
  return {
    name: 'excalidraw-fonts',
    writeBundle(opts) {
      cpSync('node_modules/@excalidraw/excalidraw/dist/prod/fonts', `${opts.dir}/fonts`, {
        recursive: true,
        filter: (src: string) => !src.includes('Xiaolai'),
      })
    },
  }
}

export default defineConfig({
  plugins: [
    react(),
    crx({ manifest }),
    excalidrawFonts(),
  ],
})

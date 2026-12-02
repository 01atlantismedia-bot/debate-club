import { createRequire } from 'node:module'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Tailwind and Autoprefixer are wired in right here, so the styling is built even if
// postcss.config.js is missing or not picked up by the host.
const req = createRequire(import.meta.url)
const tailwindcss = req('tailwindcss')
const autoprefixer = req('autoprefixer')

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  css: {
    postcss: {
      plugins: [tailwindcss(), autoprefixer()],
    },
  },
})

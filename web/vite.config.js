import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { jevApi } from './server/jev.js'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'rubricio-jev',
      configureServer(server) { server.middlewares.use(jevApi) },
      configurePreviewServer(server) { server.middlewares.use(jevApi) },
    },
  ],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: {
    fs: {
      allow: [
        fileURLToPath(new URL('.', import.meta.url)),
        fileURLToPath(new URL('../python/w12_scenarios.sql', import.meta.url)),
      ],
    },
  },
})

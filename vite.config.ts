import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

/** Publicado en https://<cuenta>.github.io/fit/. Cambia FIT_BASE si el repositorio se llama de otra forma. */
const BASE = process.env['FIT_BASE'] ?? '/fit/'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const demo = mode === 'demo'
  if (!demo) comprobarEntorno(env)
  return {
    base: BASE,
    define: { __FIT_DEMO__: JSON.stringify(demo) },
    build: { target: 'es2023', chunkSizeWarningLimit: 700 },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icono-32.png', 'icono-48.png', 'icono-180.png'],
        manifest: {
          id: BASE, name: demo ? 'FIT (demo)' : 'FIT', short_name: demo ? 'FIT demo' : 'FIT', description: 'Entrenamiento en el gimnasio y en casa.', lang: 'es-ES', dir: 'ltr',
          start_url: BASE, scope: BASE, display: 'standalone', background_color: '#f4f6fb', theme_color: '#e4edff',
          icons: [
            { src: 'icono-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icono-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icono-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          // Solo archivos propios y genéricos: código, catálogo, imágenes y vídeos. Sin reglas de caché
          // en tiempo de ejecución: las respuestas de la hoja no pasan por el service worker.
          globPatterns: ['**/*.{js,css,html,svg,png,webp,mp4,woff2}'],
          navigateFallback: `${BASE}index.html`,
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 3_000_000,
        },
      }),
    ],
  }
})

function comprobarEntorno(env: Record<string, string>): void {
  if (/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(env['VITE_FIT_SERVIDOR'] ?? '')) return
  throw new Error('\n\nFIT: falta VITE_FIT_SERVIDOR o no es la dirección del script de Google (https://script.google.com/macros/s/…/exec).\nCopia .env.example en .env.produccion.local y complétalo, o usa el modo demo: npm run dev\n')
}

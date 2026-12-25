import react from '@vitejs/plugin-react'
import { type Plugin, defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { viteSingleFile } from 'vite-plugin-singlefile'

/** Serves the style guide at /styleguide on the dev server only; it is never built. */
function styleGuideDevOnly(): Plugin {
  return {
    name: 'rust-coast-styleguide-dev-only',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === '/styleguide' || req.url === '/styleguide/') req.url = '/styleguide.html'
        next()
      })
    },
  }
}

// Two outputs from one config:
//   default mode → installable PWA in dist/
//   --mode single → one self-contained HTML file in dist-single/ (works from file://)
export default defineConfig(({ mode }) => {
  const single = mode === 'single'
  return {
    base: single ? './' : '/',
    publicDir: single ? false : 'public',
    define: {
      __BUILD_ID__: JSON.stringify(process.env.BUILD_ID ?? new Date().toISOString()),
    },
    build: single ? { outDir: 'dist-single', emptyOutDir: true } : {},
    // The rust checker's worker is inlined (src/fieldscan/checkerClient.ts),
    // so the portable single file stays one file.
    worker: { format: 'es' as const },
    plugins: [
      react(),
      styleGuideDevOnly(),
      VitePWA({
        // Service workers can't run from file://, so the single file gets none.
        disable: single,
        registerType: 'prompt',
        injectRegister: false,
        manifest: {
          name: 'Rust Coast',
          short_name: 'Rust Coast',
          start_url: '.',
          display: 'standalone',
          theme_color: '#1E6FA8',
          background_color: '#BFE6EE',
          icons: [
            { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2,mp3,ogg,json}'],
          // The plugin also precaches the manifest icons itself; excluding
          // them here keeps each icon in the manifest exactly once. The
          // optional Field Scan rust checker (public/fieldscan/) is never
          // precached: it downloads only when the learner taps Download, and
          // scripts/check-budgets.mjs fails the build if sw.js names it.
          globIgnores: ['**/icon.svg', '**/icon-192.png', '**/icon-512.png', '**/fieldscan/**', '**/fieldscan-pack/**'],
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
        },
      }),
      ...(single ? [viteSingleFile()] : []),
    ],
  }
})

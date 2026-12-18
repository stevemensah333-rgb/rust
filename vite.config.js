import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

// Codespaces serves previews from *.app.github.dev, which Vite blocks by default
const codespacesPreviewHosts = ['.app.github.dev'];

// Browser and splash-screen colors when the app is installed on a device
const installedAppColors = { theme: '#1d2433', background: '#ffffff' };

export default defineConfig({
  server: { allowedHosts: codespacesPreviewHosts },
  preview: { allowedHosts: codespacesPreviewHosts },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      // The glob below already saves the icons; listing them twice would duplicate them
      includeManifestIcons: false,
      manifest: {
        name: 'cKit app',
        short_name: 'cKit',
        description: 'An offline-first learning app for the AMPP cKit',
        theme_color: installedAppColors.theme,
        background_color: installedAppColors.background,
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        // Save images, fonts and data for offline use too, not just code
        globPatterns: ['**/*.{html,js,css,json,png,jpg,jpeg,webp,svg,ico,woff2}'],
      },
    }),
  ],
});

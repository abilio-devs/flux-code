import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Nome do app (decidido em 2026-11-27). Aparece também em index.html e na tela Meus programas.
const NOME = 'Flux Code';
const NOME_CURTO = 'Flux Code';

export default defineConfig({
  // Caminhos relativos: o app funciona na raiz de um site ou numa subpasta
  // (ex.: GitHub Pages em https://usuario.github.io/flux-code/).
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icone.svg'],
      manifest: {
        name: NOME,
        short_name: NOME_CURTO,
        description: 'Aprenda lógica de programação montando fluxogramas no celular e vendo o programa rodar.',
        lang: 'pt-BR',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#2457D6',
        background_color: '#F4F5F7',
        icons: [
          { src: 'icone-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icone-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icone-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// O nome do app ainda não foi decidido (ver CLAUDE.md, "Perguntas em aberto").
// Quando for, trocar aqui e em index.html.
const NOME = 'Lógica em Fluxo';
const NOME_CURTO = 'Lógica';

export default defineConfig({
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

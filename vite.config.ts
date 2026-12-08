import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'url';
import { publicBasePath } from './server/config/public-path.mjs';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, fileURLToPath(new URL('.', import.meta.url)), 'APP_');
  const basePath = publicBasePath(process.env.APP_BASE_PATH ?? env.APP_BASE_PATH);
  return {
    base: basePath + '/',
    plugins: [react(), tailwindcss()],
    server: {
      host: '127.0.0.1',
      port: 5173,
      strictPort: true,
      proxy: { [basePath + '/api']: 'http://127.0.0.1:3001' },
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem,key}',
          '**/.git/**',
          '**/server/**',
          '**/secrets/**',
          '**/*.sqlite*',
        ],
      },
    },
    build: {
      rolldownOptions: {
        input: {
          main: fileURLToPath(new URL('./index.html', import.meta.url)),
          acceso: fileURLToPath(new URL('./acceso.html', import.meta.url)),
        },
      },
    },
    preview: {
      proxy: { [basePath + '/api']: 'http://127.0.0.1:3001' },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  };
});

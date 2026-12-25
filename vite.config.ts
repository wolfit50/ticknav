import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 4321,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:4322',
        changeOrigin: true,
      },
      '/favicons': {
        target: 'http://127.0.0.1:4322',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
    target: 'es2022',
  },
});

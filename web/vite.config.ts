import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { prerender } from './vite-prerender';

// PJQ web — SPA на Vite, build выдаёт чистую статику в dist/.
// Dev-proxy на /api/v1 и /mcp идёт в локальный FastAPI на :8765 — чтобы при
// `npm run dev` фронт стучался в реальный backend без CORS-возни. На проде
// проксирует nginx, эта конфигурация не применяется.
export default defineConfig(() => {
  const apiTarget = process.env.VITE_API_TARGET || 'http://127.0.0.1:8765';
  return {
    plugins: [react(), tailwindcss(), prerender()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
        '/mcp': { target: apiTarget, changeOrigin: true, ws: true },
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 800,
    },
  };
});

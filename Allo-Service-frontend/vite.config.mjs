import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 80,
    strictPort: true,
    watch: { usePolling: true },
    ws: { clientPort: Number(process.env.APP_PORT || 3000) },
    proxy: { '/api': 'http://backend:80' },
  },
});

import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'serve-local-admin',
      configureServer(server) {
        server.middlewares.use('/admin.html', (_req, res) => {
          const filePath = path.resolve(__dirname, 'apps-script/Admin.html');
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(fs.readFileSync(filePath, 'utf-8'));
        });
      },
    },
  ],
  server: {
    host: true,
    port: 5173,
  },
});

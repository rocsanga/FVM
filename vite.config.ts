import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const CATALOG_REL_PATH = path.join('public', 'data', 'hydro', 'river_studio_custom_catalog.json');
const MAX_CATALOG_BYTES = 10 * 1024 * 1024; // 10 MB

function riverStudioPersistencePlugin(): Plugin {
  return {
    name: 'fvm-river-studio-persistence',
    configureServer(server) {
      server.middlewares.use('/api/river-studio/catalog', (req, res, next) => {
        const catalogPath = path.resolve(process.cwd(), CATALOG_REL_PATH);

        if (req.method === 'GET') {
          try {
            const raw = fs.existsSync(catalogPath)
              ? fs.readFileSync(catalogPath, 'utf8')
              : JSON.stringify({ version: 1, updatedAt: null, rivers: [], lakes: [], deleted: [] });
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-store');
            res.end(raw);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: false, error: String(err) }));
          }
          return;
        }

        if (req.method === 'POST') {
          let totalBytes = 0;
          const chunks: Buffer[] = [];
          req.on('data', (chunk: Buffer) => {
            totalBytes += chunk.length;
            if (totalBytes <= MAX_CATALOG_BYTES) {
              chunks.push(chunk);
            }
          });
          req.on('end', () => {
            if (totalBytes > MAX_CATALOG_BYTES) {
              res.statusCode = 413;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: 'Payload exceeds 10MB limit' }));
              return;
            }
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (
                !parsed ||
                typeof parsed !== 'object' ||
                !Array.isArray(parsed.rivers) ||
                !Array.isArray(parsed.lakes) ||
                !Array.isArray(parsed.deleted)
              ) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: false, error: 'Invalid catalog payload' }));
                return;
              }
              const sanitized = {
                version: 1,
                updatedAt: new Date().toISOString(),
                rivers: parsed.rivers,
                lakes: parsed.lakes,
                deleted: parsed.deleted,
              };
              fs.mkdirSync(path.dirname(catalogPath), { recursive: true });
              const serialized = JSON.stringify(sanitized, null, 2);
              fs.writeFileSync(catalogPath, serialized, 'utf8');

              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, updatedAt: sanitized.updatedAt }));
            } catch (err) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: false, error: String(err) }));
            }
          });
          return;
        }

        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    riverStudioPersistencePlugin(),
  ],
  esbuild: {
    drop: process.env.NODE_ENV === 'production' ? ['console', 'debugger'] : [],
  },
  build: {
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('maplibre-gl')) {
              return 'vendor-maplibre';
            }
            if (id.includes('lucide-react')) {
              return 'vendor-icons';
            }
            if (id.includes('react') || id.includes('react-dom') || id.includes('scheduler')) {
              return 'vendor-react';
            }
          }
        },
      },
    },
  },
  server: {
    port: 3000,
    open: false,
    host: true,
  },
});

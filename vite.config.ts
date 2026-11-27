import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

const packageJsonPath = path.resolve(__dirname, 'package.json');

function readPackageVersion(): string {
  try {
    const raw = fs.readFileSync(packageJsonPath, 'utf8');
    const parsed = JSON.parse(raw);
    return typeof parsed?.version === 'string' && parsed.version.trim()
      ? parsed.version.trim()
      : '1.5.0';
  } catch {
    return '1.5.0';
  }
}

export default defineConfig(() => {
  const appVersion = readPackageVersion();
  const builtAt = new Date().toISOString();
  const buildId = Date.now().toString(36);

  return {
    define: {
      __APP_VERSION__: JSON.stringify(appVersion),
      __APP_BUILD_ID__: JSON.stringify(buildId),
      __APP_BUILD_TIME__: JSON.stringify(builtAt),
    },
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: ['apple-touch-icon.png', 'icon.svg', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: '/',
          name: 'G50 fitplan - ყოველდღიური ვარჯიშის გეგმა',
          short_name: 'G50 fitplan',
          description: 'ყოველდღიური ვარჯიშის, სპლიტებისა და ფიტპასის პერსონალური გეგმა',
          theme_color: '#0f172a',
          background_color: '#020617',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      {
        name: 'g50-version-manifest',
        configureServer(server) {
          server.middlewares.use('/version.json', (_req, res) => {
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            res.setHeader('Pragma', 'no-cache');
            res.setHeader('Expires', '0');
            res.end(
              JSON.stringify({
                version: readPackageVersion(),
                buildId,
                builtAt,
              })
            );
          });
        },
        generateBundle() {
          this.emitFile({
            type: 'asset',
            fileName: 'version.json',
            source: JSON.stringify(
              {
                version: appVersion,
                buildId,
                builtAt,
              },
              null,
              2
            ),
          });
        },
      },
      {
        name: 'api-ai-split-dev-server',
        configureServer(server) {
          server.middlewares.use('/api/ai/generate-split', async (req, res) => {
            if (req.method === 'POST') {
              let bodyStr = '';
              req.on('data', (chunk: any) => {
                bodyStr += chunk;
              });
              req.on('end', async () => {
                try {
                  const { handleGenerateSplit } = await import('./api/aiSplitHandler.js');
                  const body = bodyStr ? JSON.parse(bodyStr) : {};
                  const result = await handleGenerateSplit(body);
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(result));
                } catch (err: any) {
                  console.error('Dev AI generation error:', err);
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: err?.message || 'AI generation failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end();
            }
          });

          server.middlewares.use('/api/ai/chat', async (req, res) => {
            if (req.method === 'POST') {
              let bodyStr = '';
              req.on('data', (chunk: any) => {
                bodyStr += chunk;
              });
              req.on('end', async () => {
                try {
                  const { handleAIChat } = await import('./api/aiSplitHandler.js');
                  const body = bodyStr ? JSON.parse(bodyStr) : {};
                  const result = await handleAIChat(body);
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify(result));
                } catch (err: any) {
                  console.error('Dev AI chat error:', err);
                  res.statusCode = 500;
                  res.setHeader('Content-Type', 'application/json');
                  res.end(JSON.stringify({ error: err?.message || 'AI chat failed' }));
                }
              });
            } else {
              res.statusCode = 405;
              res.end();
            }
          });
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

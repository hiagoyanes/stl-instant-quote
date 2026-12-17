import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import {
  handleRecommendRequest,
  MAX_MULTIMODAL_BODY_BYTES,
  type RecommendEnv,
} from './functions/api/recommend';

function initialBudget(): Plugin {
  const limit = 265 * 1024;
  return {
    name: 'initial-js-budget',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_, bundle) {
      const visited = new Set<string>();
      let bytes = 0;
      async function visit(name: string) {
        const chunk = bundle[name];
        if (!chunk || chunk.type !== 'chunk' || visited.has(name)) return;
        visited.add(name);
        const gzip = new Blob([chunk.code]).stream().pipeThrough(new CompressionStream('gzip'));
        bytes += (await new Response(gzip).arrayBuffer()).byteLength;
        for (const dep of chunk.imports) await visit(dep);
      }
      for (const chunk of Object.values(bundle)) {
        if (chunk.type === 'chunk' && chunk.isEntry) await visit(chunk.fileName);
      }
      console.log('Initial JS gzip', bytes, '/', limit, 'bytes');
      if (bytes > limit) this.error('Initial JS exceeds gzip budget');
    },
  };
}

function recommendDevProxyPlugin(env: RecommendEnv): Plugin {
  return {
    name: 'stl-instant-quote-recommend-proxy',
    configureServer(server) {
      server.middlewares.use('/api/recommend', (req, res, next) => {
        if (!req.url || (req.url !== '/' && !req.url.startsWith('/?'))) {
          next();
          return;
        }

        const chunks: Uint8Array[] = [];
        let totalBytes = 0;
        let exceeded = false;

        req.on('data', (chunk: Uint8Array) => {
          totalBytes += chunk.byteLength;
          if (totalBytes > MAX_MULTIMODAL_BODY_BYTES + 1) {
            exceeded = true;
            return;
          }
          chunks.push(chunk);
        });

        req.on('end', () => {
          if (exceeded) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                error: { code: 'PAYLOAD_TOO_LARGE', message: 'Request body exceeds 160 KB limit.' },
              }),
            );
            return;
          }

          const host = req.headers.host || 'localhost:5173';
          const url = `http://${host}/api/recommend`;
          const headers = new Headers();
          for (const [key, value] of Object.entries(req.headers)) {
            if (typeof value === 'string') {
              headers.set(key, value);
            } else if (Array.isArray(value)) {
              headers.set(key, value.join(', '));
            }
          }

          const method = req.method || 'GET';
          const bodyBuffer =
            method === 'POST' && chunks.length > 0
              ? new Uint8Array(
                  chunks.reduce<number[]>((acc, chunk) => {
                    for (let i = 0; i < chunk.length; i++) acc.push(chunk[i]!);
                    return acc;
                  }, []),
                )
              : undefined;

          const webRequest = new Request(url, {
            method,
            headers,
            body: bodyBuffer,
          });

          void handleRecommendRequest(webRequest, env)
            .then(async (webResponse) => {
              res.statusCode = webResponse.status;
              webResponse.headers.forEach((value, key) => {
                res.setHeader(key, value);
              });
              const text = await webResponse.text();
              res.end(text);
            })
            .catch(() => {
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(
                JSON.stringify({
                  error: { code: 'UPSTREAM_ERROR', message: 'Local dev proxy error.' },
                }),
              );
            });
        });
      });
    },
  };
}

function readProcessEnv(): Record<string, string | undefined> {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return proc?.env ?? {};
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, '.', '');
  const procEnv = readProcessEnv();
  const runtimeEnv: RecommendEnv = {
    LLM_PROVIDER: fileEnv.LLM_PROVIDER || procEnv.LLM_PROVIDER,
    LLM_API_KEY: fileEnv.LLM_API_KEY || procEnv.LLM_API_KEY,
    GEMINI_API_KEY: fileEnv.GEMINI_API_KEY || procEnv.GEMINI_API_KEY,
    LLM_BASE_URL: fileEnv.LLM_BASE_URL || procEnv.LLM_BASE_URL,
    LLM_MODEL: fileEnv.LLM_MODEL || procEnv.LLM_MODEL,
    ALLOWED_ORIGINS: fileEnv.ALLOWED_ORIGINS || procEnv.ALLOWED_ORIGINS,
  };

  const enablePwaDev = (fileEnv.VITE_PWA_DEV || procEnv.VITE_PWA_DEV) === 'true';

  return {
    build: {
      // Inline data URLs would violate font-src self.
      assetsInlineLimit: (file) => file.endsWith('.woff2') ? false : undefined,
      rollupOptions: {
        output: { manualChunks: { three: ['three'] } },
      },
    },
    plugins: [
      initialBudget(),
      react(),
      tailwindcss(),
      recommendDevProxyPlugin(runtimeEnv),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'samples/*.stl'],
        manifest: {
          id: '/',
          name: 'STL Instant Quote',
          short_name: 'STL Quote',
          description:
            'Client-side 3D printing STL/3MF geometry analyzer, parametric cost estimator, and DFM advisor.',
          start_url: '/',
          scope: '/',
          display: 'standalone',
          orientation: 'any',
          theme_color: '#F8F9FA',
          background_color: '#F8F9FA',
          icons: [
            {
              src: 'pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: 'pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2,stl}'],
          navigateFallbackDenylist: [/^\/api\//],
        },
        devOptions: {
          enabled: enablePwaDev,
          type: 'module',
        },
      }),
    ],
    server: {
      port: 5173,
    },
  };
});

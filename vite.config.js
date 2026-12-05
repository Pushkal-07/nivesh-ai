import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import { handleApiRequest } from './lib/gemini/handler.js';
import { handleWebsiteRequest } from './lib/website/handler.js';

/**
 * Mounts the SAME handlers used by the Vercel functions (api/analyze.js and
 * api/check-website.js) into the Vite dev server, so both endpoints work
 * locally and in the preview without Vercel.
 */
function devApiPlugin() {
  return {
    name: 'nivesh-dev-api',
    configureServer(server) {
      server.middlewares.use('/api/analyze', (req, res) => {
        handleApiRequest(req, res);
      });
      server.middlewares.use('/api/check-website', (req, res) => {
        handleWebsiteRequest(req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  // Load .env.local for the server-side middleware (the Vite client only
  // ever sees VITE_-prefixed variables — the API key stays server-side).
  const env = loadEnv(mode, process.cwd(), '');
  if (env.GEMINI_API_KEY) process.env.GEMINI_API_KEY = env.GEMINI_API_KEY;
  if (env.GEMINI_MODEL) process.env.GEMINI_MODEL = env.GEMINI_MODEL;

  return {
    plugins: [react(), devApiPlugin()],
    server: {
      host: '0.0.0.0',
      port: 5173,
      strictPort: true,
      allowedHosts: true,
    },
    preview: {
      host: '0.0.0.0',
      port: 4173,
      strictPort: true,
      allowedHosts: true,
    },
  };
});

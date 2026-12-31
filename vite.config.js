import { defineConfig } from 'vite';
import { handle } from './server/app.js';
export default defineConfig({
  base: './', worker: { format: 'es' }, build: { target: ['chrome105', 'edge105', 'firefox115', 'safari16.4'], chunkSizeWarningLimit: 900 },
  plugins: [{ name: 'ai-rooms', configureServer(s) { s.middlewares.use(async (req, res, next) => { if (!(await handle(req, res))) next(); }); } }],
});

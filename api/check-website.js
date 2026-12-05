/**
 * Vercel serverless function — POST /api/check-website
 *
 * Accepts JSON: { url: string }
 * Returns basic website warning indicators (never a malware scan or
 * authentication, and never executes external content).
 *
 * Local development: the Vite dev server mounts the same handler at
 * /api/check-website via a middleware plugin.
 */

export { handleWebsiteRequest as default, handleWebsiteRequest as POST } from '../lib/website/handler.js';
export const config = { runtime: 'nodejs' };

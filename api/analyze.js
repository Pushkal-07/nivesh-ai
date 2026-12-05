/**
 * Vercel serverless function — POST /api/analyze
 *
 * Accepts JSON: { text?: string, image?: { base64, mimeType } }
 * Returns the validated, structured AI analysis.
 *
 * The Gemini API key is read from the server environment (GEMINI_API_KEY)
 * and never exposed to the browser.
 *
 * Local development note: the Vite dev server mounts the exact same handler
 * at /api/analyze via a middleware plugin, so this file is only used on Vercel.
 */

export { handleApiRequest as default, handleApiRequest as POST } from '../lib/gemini/handler.js';
export const config = { runtime: 'nodejs' };

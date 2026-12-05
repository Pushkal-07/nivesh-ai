/**
 * Framework-agnostic handler for POST /api/check-website.
 * Shared by the Vercel function and the Vite dev-server middleware.
 */

import { checkWebsite, analyzeUrl, WebsiteCheckError } from './checkWebsite.js';
import { readJsonBody, sendJson } from '../gemini/http.js';
import { AiError } from '../gemini/errors.js';

export async function handleWebsiteRequest(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: { code: 'METHOD', message: 'Please use POST.' } });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const url = typeof body?.url === 'string' ? body.url.trim() : '';
    if (!url) {
      throw new AiError(400, 'EMPTY', 'Please enter a website address to check.');
    }
    if (url.length > 300) {
      throw new AiError(400, 'TOO_LONG', 'That website address is too long.');
    }
    const result = await checkWebsite(url);
    sendJson(res, 200, result);
  } catch (error) {
    if (error instanceof WebsiteCheckError) {
      sendJson(res, 400, { ok: false, error: { code: 'BAD_URL', message: error.message } });
      return;
    }
    const status = error instanceof AiError ? error.status : 500;
    const code = error instanceof AiError ? error.code : 'INTERNAL';
    const message =
      error instanceof AiError ? error.clientMessage : 'The website check could not be completed. Please try again.';
    sendJson(res, status, { ok: false, error: { code, message } });
  }
}

export { analyzeUrl };

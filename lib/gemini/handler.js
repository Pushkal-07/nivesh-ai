/**
 * Framework-agnostic request handler for the analysis endpoint.
 * Used by both the Vercel function and the Vite dev-server middleware so the
 * two environments behave identically.
 */

import { runAnalysis } from './analyze.js';
import { readJsonBody, sendJson, parseAnalysisRequest } from './http.js';
import { AiError } from './errors.js';

export async function handleApiRequest(req, res) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: { code: 'METHOD', message: 'Please use POST.' } });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const input = parseAnalysisRequest(body);
    const analysis = await runAnalysis(input, {
      apiKey: process.env.GEMINI_API_KEY,
      model: process.env.GEMINI_MODEL,
    });
    sendJson(res, 200, { ok: true, analysis });
  } catch (error) {
    const status = error instanceof AiError ? error.status : 500;
    const code = error instanceof AiError ? error.code : 'INTERNAL';
    const message =
      error instanceof AiError
        ? error.clientMessage
        : 'Something went wrong on our side. Please try again later.';
    sendJson(res, status, { ok: false, error: { code, message } });
  }
}

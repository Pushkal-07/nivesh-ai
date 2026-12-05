/**
 * Core Gemini analysis runner — shared by the Vercel function (api/analyze.js)
 * and the Vite dev-server middleware, so the exact same code path runs in
 * local development and in production.
 *
 * The API key is read from the server environment only and is never sent to
 * the browser. Uploaded content is treated as untrusted data.
 */

import { GoogleGenAI } from '@google/genai';
import { AiError, mapSdkError } from './errors.js';
import { buildUserPrompt, SYSTEM_INSTRUCTION, AI_RESPONSE_SCHEMA } from './prompt.js';
import { validateAiResponse } from './validate.js';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const REQUEST_TIMEOUT_MS = 50000;

function withTimeout(promise, ms, makeError) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(makeError()), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Run the AI analysis.
 * @param {{ text: string|null, image: {base64: string, mimeType: string}|null }} input
 * @param {{ apiKey: string, model: string }} config  server-side env only
 */
export async function runAnalysis({ text, image }, { apiKey, model } = {}) {
  const key = apiKey || process.env.GEMINI_API_KEY || '';
  const modelName = model || process.env.GEMINI_MODEL || DEFAULT_MODEL;

  if (!key) {
    throw new AiError(503, 'NO_KEY', 'AI analysis is not configured on this server yet.');
  }
  if (!text && !image) {
    throw new AiError(400, 'EMPTY_INPUT', 'No message or image was provided.');
  }

  const genai = new GoogleGenAI({ apiKey: key });
  const parts = [];
  if (image) {
    parts.push({ inlineData: { mimeType: image.mimeType, data: image.base64 } });
  }
  parts.push({ text: buildUserPrompt({ text, hasImage: Boolean(image) }) });

  let response;
  try {
    response = await withTimeout(
      genai.models.generateContent({
        model: modelName,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseSchema: AI_RESPONSE_SCHEMA,
          temperature: 0.2,
          maxOutputTokens: 2048,
        },
      }),
      REQUEST_TIMEOUT_MS,
      () => new AiError(504, 'TIMEOUT', 'The AI service took too long to respond. Please try again.'),
    );
  } catch (error) {
    if (error instanceof AiError) throw error;
    throw mapSdkError(error);
  }

  const rawText = response?.text;
  if (!rawText) {
    throw new AiError(502, 'EMPTY_RESPONSE', 'The AI service returned an empty response. Please try again.');
  }

  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new AiError(502, 'BAD_RESPONSE', 'The AI service returned an unreadable response. Please try again.');
  }

  return validateAiResponse(parsed, { text: text || '', source: image ? 'image' : 'text' });
}

/**
 * Small HTTP helpers shared by the Vercel function and the Vite dev-server
 * middleware. No web framework required.
 */

import { AiError } from './errors.js';

export const MAX_TEXT_LENGTH = 20000;
export const MAX_IMAGE_BASE64_LENGTH = 4.2 * 1024 * 1024; // ~3 MB image before base64
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];

/**
 * Read and parse a JSON request body with a hard size limit.
 * Works for Node IncomingMessage (Vercel function + Vite connect middleware).
 */
export function readJsonBody(req, limitBytes = 5 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;

    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new AiError(413, 'TOO_LARGE', 'The submitted content is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) {
        reject(new AiError(400, 'EMPTY_BODY', 'No content was submitted.'));
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new AiError(400, 'BAD_JSON', 'The request could not be read.'));
      }
    });

    req.on('error', () => reject(new AiError(400, 'BAD_BODY', 'The request could not be read.')));
  });
}

export function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

/** Validate and normalise the client's analysis request. */
export function parseAnalysisRequest(body) {
  if (!body || typeof body !== 'object') {
    throw new AiError(400, 'BAD_REQUEST', 'The request could not be read.');
  }

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (text.length > MAX_TEXT_LENGTH) {
    throw new AiError(413, 'TEXT_TOO_LONG', 'The message is too long to analyse.');
  }

  let image = null;
  if (body.image && typeof body.image === 'object') {
    const { base64, mimeType } = body.image;
    if (typeof base64 !== 'string' || typeof mimeType !== 'string') {
      throw new AiError(400, 'BAD_IMAGE', 'The image could not be read.');
    }
    if (!ALLOWED_IMAGE_TYPES.includes(mimeType)) {
      throw new AiError(415, 'BAD_IMAGE_TYPE', 'Please choose a JPG or PNG image.');
    }
    if (base64.length > MAX_IMAGE_BASE64_LENGTH) {
      throw new AiError(413, 'IMAGE_TOO_LARGE', 'This image is larger than 3 MB. Please choose a smaller image.');
    }
    image = { base64, mimeType };
  }

  if (!text && !image) {
    throw new AiError(400, 'EMPTY', 'Please provide a message or an image.');
  }

  return { text, image };
}

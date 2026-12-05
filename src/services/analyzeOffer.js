/**
 * Client orchestration for offer analysis.
 *
 * 1. Always runs the Stage 1 rule-based analyser locally (instant, offline).
 * 2. Calls the server-side /api/analyze endpoint (Gemini). The API key never
 *    leaves the server.
 * 3. If the AI service fails for a TEXT offer, keeps the rule-based analysis
 *    as an honest fallback ("Basic analysis only").
 * 4. For IMAGE offers there is nothing to fall back to — the app says so
 *    instead of pretending to have analysed the image.
 */

import { analyseMessage } from '../analyser/analyse.js';
import { buildReport } from '../analyser/reportBuilder.js';

const REQUEST_TIMEOUT_MS = 60000;

function friendlyError(message) {
  if (!message) return 'The AI analysis service is temporarily unavailable.';
  return message;
}

export async function analyzeOffer({ text = '', image = null }) {
  const source = image ? 'image' : 'text';
  let ruleResult = null;
  if (text) {
    ruleResult = analyseMessage(text);
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, image }),
      signal: controller.signal,
    });
    clearTimeout(timer);

    const payload = await response.json().catch(() => null);
    if (!response.ok || !payload?.ok) {
      throw new Error(payload?.error?.message || 'AI analysis failed.');
    }

    const ai = payload.analysis;

    // For screenshots, run the local rules on the transcribed text too, so
    // rule-based and AI findings are combined.
    if (source === 'image' && ai.transcribedText) {
      ruleResult = analyseMessage(ai.transcribedText);
    }

    return {
      status: 'ok',
      report: buildReport({
        mode: 'ai',
        source,
        text,
        transcribedText: ai.transcribedText,
        ruleResult,
        ai,
      }),
    };
  } catch (error) {
    if (source === 'image') {
      return {
        status: 'error',
        reason: 'image-unavailable',
        message:
          'We could not read this screenshot with the AI service. Please paste the message text instead, or try a clearer image.',
      };
    }
    if (text && ruleResult) {
      return {
        status: 'ok',
        report: buildReport({ mode: 'basic', source, text, ruleResult, ai: null }),
      };
    }
    return {
      status: 'error',
      reason: 'unavailable',
      message: friendlyError(error?.message),
    };
  }
}

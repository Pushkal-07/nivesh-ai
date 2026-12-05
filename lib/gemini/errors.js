/**
 * Typed errors for the AI analysis layer.
 *
 * AiError carries an HTTP status and a short code; `clientMessage` is the only
 * text the frontend ever sees — raw SDK/model errors are never exposed.
 */

export class AiError extends Error {
  constructor(status, code, clientMessage) {
    super(clientMessage);
    this.name = 'AiError';
    this.status = status;
    this.code = code;
    this.clientMessage = clientMessage;
  }
}

export function mapSdkError(error) {
  const message = String(error?.message || error || '');

  if (/401|403|unauthor|api key|permission/i.test(message)) {
    return new AiError(503, 'AUTH', 'The AI service could not be authorised. Please check the server configuration.');
  }
  if (/404|not found|model.*not/i.test(message)) {
    return new AiError(502, 'MODEL', 'The configured AI model is not available. Please check GEMINI_MODEL.');
  }
  if (/429|rate ?limit|quota|resource exhausted/i.test(message)) {
    return new AiError(503, 'RATE_LIMIT', 'The AI service is busy right now. Please try again in a moment.');
  }
  if (/timeout|deadline|exceeded/i.test(message)) {
    return new AiError(504, 'TIMEOUT', 'The AI service took too long to respond. Please try again.');
  }
  return new AiError(502, 'UPSTREAM', 'The AI service could not be reached. Please try again later.');
}

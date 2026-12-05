/**
 * Validation / normalisation of the Gemini JSON response.
 *
 * The model output is untrusted until it passes through here: wrong types are
 * coerced or dropped, enums are clamped, arrays are capped, and quoted
 * evidence is checked against the submitted text. Nothing is invented —
 * anything unusable becomes null and is reported as a limitation.
 */

import { AiError } from './errors.js';

const RETURN_TYPES = ['guaranteed', 'fixed', 'variable', 'targeted', 'historical', 'unclear', 'unknown'];
const SEVERITIES = ['low', 'medium', 'high'];
const QUALITATIVE = ['low', 'moderate', 'high', 'unknown'];
const WARNING_CATEGORIES = [
  'unrealistic_returns',
  'urgency',
  'payment_fees',
  'secrecy_manipulation',
  'fake_trading_platform',
  'ponzi_referral',
  'identity_registration',
  'other',
];
const RISK_SIGNAL_KEYS = [
  'volatility',
  'issuerRisk',
  'liquidity',
  'leverageComplexity',
  'transparency',
  'concentration',
];

const MAX_STRINGS = 500;
const MAX_ARRAY_ITEMS = 12;

function asString(value, max = MAX_STRINGS) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function asEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

function asStringArray(value) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => asString(item, 300))
    .filter(Boolean)
    .slice(0, MAX_ARRAY_ITEMS);
}

function normalizeForMatch(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[\s]+/g, ' ')
    .replace(/[’']/g, "'")
    .trim();
}

export function validateAiResponse(parsed, { text = null, source = 'text' } = {}) {
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new AiError(502, 'BAD_RESPONSE', 'The AI service returned an unexpected response.');
  }

  const limitations = asStringArray(parsed.analysisLimitations);
  const originalText = text || '';

  // --- extracted details ------------------------------------------------
  const rawDetails = parsed.extractedDetails && typeof parsed.extractedDetails === 'object'
    ? parsed.extractedDetails
    : {};

  const extractedDetails = {
    investmentAmount: asString(rawDetails.investmentAmount, 120),
    currency: asString(rawDetails.currency, 40),
    advertisedReturn: asString(rawDetails.advertisedReturn, 120),
    returnFrequency: asString(rawDetails.returnFrequency, 120),
    returnType: asEnum(rawDetails.returnType, RETURN_TYPES, 'unknown'),
    investmentType: asString(rawDetails.investmentType, 200),
    providerName: asString(rawDetails.providerName, 200),
    adviserName: asString(rawDetails.adviserName, 200),
    registrationClaim: asString(rawDetails.registrationClaim, 300),
    fees: asString(rawDetails.fees, 300),
    paymentRequest: asString(rawDetails.paymentRequest, 300),
    deadline: asString(rawDetails.deadline, 200),
    withdrawalCondition: asString(rawDetails.withdrawalCondition, 300),
    referralRequirement: asString(rawDetails.referralRequirement, 300),
    profitExplanation: asString(rawDetails.profitExplanation, 500),
  };

  // --- warning signals ---------------------------------------------------
  const warningSignals = [];
  if (Array.isArray(parsed.warningSignals)) {
    for (const raw of parsed.warningSignals.slice(0, MAX_ARRAY_ITEMS)) {
      if (!raw || typeof raw !== 'object') continue;
      const exactQuote = asString(raw.exactQuote, 300);
      const explanation = asString(raw.explanation, 500);
      if (!explanation) continue;

      let quote = exactQuote;
      if (quote && source === 'text' && originalText) {
        // Evidence must actually appear in the submitted message.
        if (!normalizeForMatch(originalText).includes(normalizeForMatch(quote))) {
          limitations.push('One warning quote could not be matched to the original message, so it was shown without the exact wording.');
          quote = null;
        }
      }

      warningSignals.push({
        category: asEnum(raw.category, WARNING_CATEGORIES, 'other'),
        exactQuote: quote,
        severity: asEnum(raw.severity, SEVERITIES, 'medium'),
        explanation,
        whyItMatters: asString(raw.whyItMatters, 500),
      });
    }
  }

  // --- risk signals (qualitative — the JS rating engine does the maths) --
  const rawRisk = parsed.riskSignals && typeof parsed.riskSignals === 'object' ? parsed.riskSignals : {};
  const riskSignals = {};
  for (const key of RISK_SIGNAL_KEYS) {
    riskSignals[key] = asEnum(rawRisk[key], QUALITATIVE, 'unknown');
  }

  const pressureIndicatorsDetected =
    typeof parsed.pressureIndicatorsDetected === 'boolean'
      ? parsed.pressureIndicatorsDetected
      : warningSignals.some((signal) => signal.category === 'urgency');

  return {
    summary: asString(parsed.summary, 600) || null,
    transcribedText: asString(parsed.transcribedText, 8000),
    extractedDetails,
    warningSignals,
    missingInformation: asStringArray(parsed.missingInformation),
    recommendedActions: asStringArray(parsed.recommendedActions),
    pressureIndicatorsDetected,
    analysisLimitations: limitations,
    conflictingInformation: asStringArray(parsed.conflictingInformation),
    riskSignals,
  };
}

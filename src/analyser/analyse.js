/**
 * Stage 1 analysis engine.
 *
 * analyseMessage(text) runs the local rule-based analyser and returns a plain
 * data object that the UI renders as the Preliminary Safety Report.
 *
 * The analyser:
 *  - flags warning phrases and records the exact phrase found,
 *  - extracts the concrete facts it can find (and says "Not provided" for the rest),
 *  - chooses an overall tone (pause / caution / clear) based on what it found.
 *
 * It NEVER declares an offer fraudulent or safe. Keyword detection is a
 * screening aid, not proof. An offer with no warning words is not "safe" —
 * the report always says so.
 *
 * This module is deliberately UI-free so a later stage can replace or
 * supplement it with an AI backend.
 */

import { findIndicators } from './rules.js';
import { extractFacts } from './extract.js';

export function analyseMessage(text) {
  const indicators = findIndicators(text);
  const facts = extractFacts(text);

  const registrationClaims = indicators
    .filter((indicator) => indicator.category === 'registration')
    .flatMap((indicator) => indicator.phrases);

  const hasHighSeverity = indicators.some((indicator) => indicator.severity === 'high');
  const verdict = hasHighSeverity ? 'pause' : indicators.length > 0 ? 'caution' : 'clear';

  // --- C. Promised return -------------------------------------------
  const guaranteedPhrases = indicators
    .filter((indicator) => indicator.category === 'guaranteed')
    .flatMap((indicator) => indicator.phrases);

  const promised = facts.promisedReturns;
  let returnAssessment;

  if (guaranteedPhrases.length > 0) {
    returnAssessment = {
      tone: 'danger',
      title: 'Strong warning signs',
      detail: `The message promises “${guaranteedPhrases.join('”, “')}”. Real investments cannot guarantee profits or fixed returns, so treat this promise with caution.`,
    };
  } else if (promised.percent != null && promised.frequency) {
    returnAssessment = {
      tone: 'neutral',
      title: 'Some supporting information found',
      detail: `The message gives a concrete figure (${promised.display}). Concrete numbers can be checked — but a high advertised return is not proof that it is real. Ask how the return is generated and what could go wrong.`,
    };
  } else if (promised.percent != null || promised.qualitative) {
    const what = promised.qualitative ? `“${promised.qualitative}”` : `a ${promised.percent}% return`;
    returnAssessment = {
      tone: 'warn',
      title: 'Not enough information',
      detail: `The message mentions ${what}, but does not explain how it works. A big promise with no details is worth questioning.`,
    };
  } else {
    returnAssessment = {
      tone: 'neutral',
      title: 'Not provided',
      detail: 'The message does not state a specific promised return, so there is no return figure to assess.',
    };
  }

  // --- B. Investment risk --------------------------------------------
  const historicalMentioned = /\b(?:historical|past|previous)\s+(?:performance|returns?)\b/i.test(text);

  let risk;
  if (!facts.asset) {
    risk = {
      title: 'Where your money will go: unknown',
      detail:
        'We don’t know exactly where your money will be invested, so we cannot assess the actual investment risk yet.',
    };
  } else {
    risk = {
      title: `Mentioned: ${facts.asset}`,
      detail: `The message mentions “${facts.asset}”. To judge the real risk, we need more details — the specific scheme, where it invests, its track record and its fees. This message alone is not enough to assess it.`,
    };
  }
  if (historicalMentioned) {
    risk.historicalNote = 'Historical performance does not guarantee future returns.';
  }

  return {
    text,
    indicators,
    facts: { ...facts, registrationClaims },
    verdict,
    returnAssessment,
    risk,
  };
}

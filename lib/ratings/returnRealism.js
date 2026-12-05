/**
 * Rating Two — Expected Return Realism.
 *
 * How well is the advertised return supported by evidence? Deterministic
 * JavaScript rules only — the AI never assigns these numbers.
 *
 * This rating is about the *claim's support*, not about whether the investment
 * is good for the user, and we never estimate a probability of earning the
 * advertised return.
 */

export const REALISM_LEVELS = [
  {
    number: 1,
    title: 'Very weak support',
    plain: 'The promised profit is unusually high or “guaranteed”, and there is no credible information to back it up.',
  },
  {
    number: 2,
    title: 'Weak support',
    plain: 'There is some information, but the important details or evidence are missing.',
  },
  {
    number: 3,
    title: 'Unclear',
    plain: 'There is not enough information to judge the promise.',
  },
  {
    number: 4,
    title: 'Reasonable comparison',
    plain: 'The claim can be compared with what similar investments have done in the past — but future results are not guaranteed.',
  },
  {
    number: 5,
    title: 'Well-supported claim',
    plain: 'The offer explains its assumptions and provides relevant disclosures and evidence.',
  },
];

function textOf(value) {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function hasCategory(warnings, category) {
  return warnings.some((warning) => warning.category === category);
}

/** Extract a percentage from a string like "10% every month". */
export function parsePercent(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/(\d+(?:\.\d+)?)\s*(?:%|percent)/i);
  return match ? parseFloat(match[1]) : null;
}

/**
 * Rough annualisation used ONLY as a documented heuristic for "aggressive":
 * daily ×365, weekly ×52, monthly ×12, quarterly ×4, yearly ×1.
 * Anything at or above ~36% a year is treated as unusually aggressive.
 */
export function annualizedPercent(percent, frequency) {
  if (percent == null) return null;
  const f = textOf(frequency);
  if (/day/.test(f)) return percent * 365;
  if (/week/.test(f)) return percent * 52;
  if (/month/.test(f)) return percent * 12;
  if (/quarter/.test(f)) return percent * 4;
  if (/year|annual|p\.?\s?a\.?/.test(f)) return percent;
  return percent;
}

const AGGRESSIVE_ANNUAL_PERCENT = 36;

export function assessReturnRealism({ extracted = {}, warnings = [] } = {}) {
  const percent = parsePercent(extracted.advertisedReturn);
  const annual = annualizedPercent(percent, extracted.returnFrequency);
  const aggressive = annual != null && annual >= AGGRESSIVE_ANNUAL_PERCENT;
  const guaranteedish =
    extracted.returnType === 'guaranteed' ||
    extracted.returnType === 'fixed' ||
    hasCategory(warnings, 'unrealistic_returns');
  const hasExplanation = Boolean(extracted.profitExplanation);
  const hasDisclosures = Boolean(extracted.fees || extracted.withdrawalCondition);
  const returnType = extracted.returnType || 'unknown';

  let number;
  let reason;

  const hasReturnTypeBasis = ['historical', 'variable', 'targeted'].includes(returnType);

  if (percent == null && !guaranteedish && !hasReturnTypeBasis && !/double|triple/i.test(textOf(extracted.advertisedReturn))) {
    number = 3;
    reason = 'The message does not state a clear promised return, so there is nothing concrete to check.';
  } else if (guaranteedish && (aggressive || !hasExplanation)) {
    number = 1;
    reason =
      'The message promises a return with certainty, and no credible information is given to show how it could be delivered.';
  } else if (aggressive && !hasExplanation) {
    number = 1;
    reason =
      'The advertised return is unusually high and the message does not explain how it would be generated.';
  } else if (aggressive && hasExplanation) {
    number = 2;
    reason =
      'The advertised return is unusually high. An explanation is given, but it is not backed by evidence you can check.';
  } else if (guaranteedish) {
    number = 2;
    reason = 'The return is described as fixed or assured, which genuine investments rarely promise.';
  } else if (returnType === 'historical' || returnType === 'variable' || returnType === 'targeted') {
    number = hasDisclosures ? 4 : 3;
    reason =
      number === 4
        ? 'The message describes returns as market-linked or historical and gives some disclosures. Historical performance does not guarantee future returns.'
        : 'The message describes returns as market-linked or historical, but does not give enough detail to compare it properly.';
  } else if (hasExplanation && hasDisclosures && warnings.length === 0) {
    number = 5;
    reason = 'The offer explains how profits are supposed to be made and gives relevant disclosures.';
  } else {
    number = 3;
    reason = 'There is not enough detail to judge how realistic the promised return is.';
  }

  const level = REALISM_LEVELS.find((entry) => entry.number === number);
  return {
    levelNumber: number,
    title: level.title,
    plainExplanation: level.plain,
    detail: reason,
  };
}

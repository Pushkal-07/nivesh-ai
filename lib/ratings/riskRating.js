/**
 * Rating One — Investment Risk Rating.
 *
 * Pure, deterministic JavaScript. The AI only supplies *qualitative* signals
 * (low / moderate / high / unknown); all numbers are computed here and can be
 * checked by hand. These are provisional heuristic thresholds for a
 * prototype — not official financial ratings and not probabilities of losing
 * money.
 *
 * A high-risk investment is NOT automatically a scam.
 */

export const RISK_FACTORS = [
  {
    id: 'volatility',
    label: 'Asset volatility and uncertainty',
    plainLabel: 'How much your money’s value moves',
    weight: 0.25,
  },
  {
    id: 'issuer',
    label: 'Capital-loss and issuer risk',
    plainLabel: 'The risk that the provider fails',
    weight: 0.2,
  },
  {
    id: 'liquidity',
    label: 'Liquidity and withdrawal restrictions',
    plainLabel: 'Getting your money out',
    weight: 0.15,
  },
  {
    id: 'leverage',
    label: 'Leverage and complexity',
    plainLabel: 'Borrowed money and complicated products',
    weight: 0.15,
  },
  {
    id: 'transparency',
    label: 'Transparency and disclosures',
    plainLabel: 'How clearly the offer explains itself',
    weight: 0.15,
  },
  {
    id: 'concentration',
    label: 'Concentration and lock-in',
    plainLabel: 'Money tied up in one place',
    weight: 0.1,
  },
];

export const RISK_LEVELS = [
  { number: 1, max: 16, level: 'Low' },
  { number: 2, max: 33, level: 'Low to Moderate' },
  { number: 3, max: 50, level: 'Moderate' },
  { number: 4, max: 66, level: 'Moderately High' },
  { number: 5, max: 83, level: 'High' },
  { number: 6, max: 100, level: 'Very High' },
];

export const LEVEL_EXPLANATIONS = {
  1: 'From what we know, this investment is relatively stable. Your money can still go down in value — no investment is risk-free.',
  2: 'From what we know, this investment will have some ups and downs, but nothing extreme stands out yet.',
  3: 'Your money could go up and down noticeably. Be comfortable with that before you invest.',
  4: 'Your money could lose value quickly, and getting it back may not be easy.',
  5: 'Your money could lose value quickly because this investment depends heavily on market movements — and important details are still unclear.',
  6: 'This investment could put most of your money at risk, and the important details are unclear.',
};

const QUALITATIVE_SCORES = { low: 1, moderate: 3, high: 5, unknown: null };

/** Very rough, documented asset-class defaults (used only as a starting point). */
const ASSET_CLASS_SCORES = {
  'mutual fund': 3,
  'stocks / shares': 4,
  'fixed deposit': 1,
  gold: 2,
  cryptocurrency: 5,
  'real estate / property': 3,
  'bonds / debentures': 1,
  'chit fund': 4,
  insurance: 2,
  'startup / private equity': 5,
};

function clampScore(value) {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  return Math.max(0, Math.min(5, Math.round(value)));
}

function fromQualitative(riskSignals, key) {
  if (!riskSignals) return null;
  const raw = riskSignals[key];
  if (!raw || raw === 'unknown') return null;
  return QUALITATIVE_SCORES[raw] ?? null;
}

function textOf(value) {
  return typeof value === 'string' ? value.toLowerCase() : '';
}

function hasCategory(warnings, category) {
  return warnings.some((warning) => warning.category === category);
}

function withdrawalScore(extracted) {
  const text = `${textOf(extracted.withdrawalCondition)} ${textOf(extracted.paymentRequest)}`;
  if (/block|freeze|frozen|locked|delay|denied|refus|fee|charge|penalt|condition.*withdraw/i.test(text)) {
    if (/block|freeze|frozen|denied|refus/i.test(text)) return 5;
    return 4;
  }
  if (/withdraw|exit|redeem|lock-?in|tenure|maturity/i.test(text)) return 2;
  return null;
}

function transparencyScore(extracted, warnings) {
  const hasProfitExplanation = Boolean(extracted.profitExplanation);
  const hasFees = Boolean(extracted.fees);
  const hasWithdrawal = Boolean(extracted.withdrawalCondition);
  const hasDisclosures = Boolean(extracted.profitExplanation || extracted.fees || extracted.withdrawalCondition);
  const historical = extracted.returnType === 'historical';

  if (hasProfitExplanation && (hasFees || hasWithdrawal)) return 1;
  if (hasProfitExplanation || (hasDisclosures && historical)) return 2;
  if (hasDisclosures) return 3;
  if (warnings.length > 0) return 4;
  return null;
}

/**
 * Convert qualitative signals + extracted facts into 0–5 scores per factor.
 * Anything without a basis stays null (counted as missing, never guessed).
 */
export function scoreRiskFactors({ extracted = {}, warnings = [], riskSignals = null } = {}) {
  const scores = {};

  const assetKey = Object.keys(ASSET_CLASS_SCORES).find((key) =>
    textOf(extracted.investmentType).includes(key),
  );
  scores.volatility =
    fromQualitative(riskSignals, 'volatility') ?? (assetKey ? ASSET_CLASS_SCORES[assetKey] : null);

  scores.issuer = fromQualitative(riskSignals, 'issuerRisk') ?? null;
  if (scores.issuer === null) {
    if (hasCategory(warnings, 'fake_trading_platform')) scores.issuer = 4;
    else if (hasCategory(warnings, 'identity_registration')) scores.issuer = 3;
  }

  scores.liquidity = fromQualitative(riskSignals, 'liquidity') ?? withdrawalScore(extracted);

  scores.leverage =
    fromQualitative(riskSignals, 'leverageComplexity') ??
    (/borrow|loan|leverage|margin|derivative|futures|options|complex/i.test(
      `${textOf(extracted.profitExplanation)} ${textOf(extracted.investmentType)}`,
    )
      ? 4
      : null);

  scores.transparency =
    fromQualitative(riskSignals, 'transparency') ?? transparencyScore(extracted, warnings);

  scores.concentration =
    fromQualitative(riskSignals, 'concentration') ??
    (/lock-?in|concentrat|all your money|single investment/i.test(
      `${textOf(extracted.withdrawalCondition)} ${textOf(extracted.deadline)}`,
    )
      ? 4
      : textOf(extracted.deadline)
        ? 3
        : null);

  const missingFactors = RISK_FACTORS.filter((factor) => scores[factor.id] === null).map(
    (factor) => factor.label,
  );

  return { scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, clampScore(v)])), missingFactors };
}

export function levelForIndex(index) {
  const found = RISK_LEVELS.find((entry) => index <= entry.max) ?? RISK_LEVELS[RISK_LEVELS.length - 1];
  return { number: found.number, level: found.level };
}

/**
 * Weighted risk index (0–100).
 *
 * index = Σ(weight × score) / 5 × 100, over all six factors. Factors that
 * could not be judged are counted as zero in the index and are listed as
 * missing; the confidence level tells the user how much of the picture is
 * filled in. Missing information therefore lowers the index but is always
 * disclosed — never silently ignored.
 */
export function computeRiskIndex(scores) {
  let weighted = 0;
  for (const factor of RISK_FACTORS) {
    const score = scores?.[factor.id];
    if (score === null || score === undefined) continue; // counted as zero
    weighted += score * factor.weight;
  }
  const index = Math.round((weighted / 5) * 100);
  return { index, ...levelForIndex(index) };
}

/**
 * Full assessment.
 * Missing-data rule: if the underlying investment is unknown, we do NOT
 * manufacture a score — we say so.
 */
export function assessRisk({ extracted = {}, warnings = [], riskSignals = null } = {}) {
  const { scores, missingFactors } = scoreRiskFactors({ extracted, warnings, riskSignals });

  const hasAssetBasis = Boolean(extracted.investmentType) || scores.volatility !== null;
  if (!hasAssetBasis) {
    return {
      assessable: false,
      reason: 'Cannot assess investment risk — not enough information.',
      detail:
        'We don’t know exactly where your money will be invested, so we cannot assess the actual investment risk yet.',
      confidence: 'Low',
      missingFactors,
      factorScores: scores,
    };
  }

  const result = computeRiskIndex(scores);
  const scoredCount = RISK_FACTORS.filter((factor) => scores[factor.id] !== null).length;
  const confidence = scoredCount >= 5 ? 'Good' : scoredCount >= 3 ? 'Moderate' : 'Low';

  const topFactor = RISK_FACTORS.reduce((best, factor) =>
    (scores[factor.id] ?? 0) > (scores[best.id] ?? 0) ? factor : best,
  );
  const biggestConcern =
    (scores[topFactor.id] ?? 0) >= 4 ? ` Biggest concern: ${topFactor.plainLabel}.` : '';

  return {
    assessable: true,
    index: result.index,
    level: result.level,
    levelNumber: result.number,
    plainExplanation: LEVEL_EXPLANATIONS[result.number] + biggestConcern,
    confidence,
    missingFactors,
    factorScores: scores,
  };
}

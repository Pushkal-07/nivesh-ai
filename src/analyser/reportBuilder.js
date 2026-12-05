/**
 * Builds the unified report data consumed by ReportScreen.
 *
 * Combines the Stage 1 rule-based analysis with the Gemini analysis (when
 * available) without duplicating warning phrases. All ratings come from the
 * deterministic engine in lib/ratings — the AI never assigns scores.
 */

import { assessRisk } from '../../lib/ratings/riskRating.js';
import { assessReturnRealism, parsePercent } from '../../lib/ratings/returnRealism.js';
import { assessLegitimacy } from '../../lib/ratings/legitimacy.js';
import { detectPressure } from '../../lib/pressure.js';

const RULE_CATEGORY_MAP = {
  guaranteed: 'unrealistic_returns',
  urgency: 'urgency',
  payment: 'payment_fees',
  manipulation: 'secrecy_manipulation',
  registration: 'identity_registration',
};

const RETURN_TYPE_LABELS = {
  guaranteed: 'Guaranteed (promised as certain)',
  fixed: 'Fixed (promised at a set rate)',
  variable: 'Variable (can change)',
  targeted: 'Targeted (a goal, not a promise)',
  historical: 'Historical (past performance)',
  unclear: 'Unclear',
  unknown: 'Not stated',
};

const DEFAULT_ACTIONS = [
  'Do not rush into transferring money.',
  'Check the organisation independently — using its own official website, not links from the message.',
  'Verify any registration or approval claim with the official regulator.',
  'Never share your OTP, UPI PIN or banking password.',
];

function normalize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[’']/g, "'")
    .trim();
}

function extractAmountNumber(raw) {
  if (raw == null) return null;
  const match = String(raw).replace(/,/g, '').match(/(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : null;
}

function friendlyReturnType(type) {
  return RETURN_TYPE_LABELS[type] || RETURN_TYPE_LABELS.unknown;
}

// ---------------------------------------------------------------------------
// Extracted details → friendly rows
// ---------------------------------------------------------------------------

function rowsFromAi(details) {
  const rows = [];
  const amount = details.investmentAmount
    ? [details.investmentAmount, details.currency].filter(Boolean).join(' ')
    : null;
  rows.push(['Investment amount', amount]);
  rows.push(['Advertised return', details.advertisedReturn]);
  rows.push(['Return frequency', details.returnFrequency]);
  rows.push(['Return type', friendlyReturnType(details.returnType)]);
  rows.push(['Where the money goes', details.investmentType]);
  rows.push(['Company or provider', details.providerName]);
  rows.push(['Adviser or representative', details.adviserName]);
  rows.push(['Registration or approval claim', details.registrationClaim]);
  rows.push(['Fees asked', details.fees]);
  rows.push(['How to pay', details.paymentRequest]);
  rows.push(['Deadline', details.deadline]);
  rows.push(['Withdrawal conditions', details.withdrawalCondition]);
  rows.push(['Referral requirements', details.referralRequirement]);
  rows.push(['How profits are explained', details.profitExplanation]);
  return rows;
}

function rowsFromStage1(facts) {
  const pr = facts.promisedReturns;
  const rows = [
    ['Investment amount', facts.amount],
    ['Advertised return', pr.display],
    ['Return frequency', pr.frequency ? pr.frequency.charAt(0).toUpperCase() + pr.frequency.slice(1) : null],
    ['Where the money goes', facts.asset],
    ['Company or provider', facts.company ? `${facts.company.name} (possible name — please confirm)` : null],
    ['Registration or approval claim', facts.registrationClaims.length ? facts.registrationClaims.join('; ') : null],
    ['How to pay', facts.paymentRequest],
  ];
  return rows;
}

// ---------------------------------------------------------------------------
// Warning merge (AI first, then rule-based, deduplicated)
// ---------------------------------------------------------------------------

function mergeWarnings(ruleResult, ai) {
  const merged = [];

  if (ai) {
    for (const signal of ai.warningSignals) {
      merged.push({
        category: signal.category,
        exactQuote: signal.exactQuote,
        severity: signal.severity,
        explanation: signal.explanation,
        source: 'ai',
      });
    }
  }

  if (ruleResult) {
    for (const indicator of ruleResult.indicators) {
      const quote = indicator.phrases[0];
      const duplicate = merged.some((existing) => {
        const a = normalize(existing.exactQuote);
        const b = normalize(quote);
        if (!a || !b) return false;
        return a.includes(b) || b.includes(a);
      });
      if (duplicate) continue;
      merged.push({
        category: RULE_CATEGORY_MAP[indicator.category] || 'other',
        exactQuote: quote,
        severity: indicator.severity === 'high' ? 'high' : 'medium',
        explanation: indicator.explanation,
        source: 'rule',
      });
    }
  }

  const rank = { high: 0, medium: 1, low: 2 };
  return merged.sort((a, b) => rank[a.severity] - rank[b.severity]).slice(0, 8);
}

// ---------------------------------------------------------------------------
// Headline (section 1)
// ---------------------------------------------------------------------------

function buildHeadline({ ai, warnings, missingInformation, extracted }) {
  const high = warnings.some((warning) => warning.severity === 'high');

  if (high) {
    return {
      tone: 'danger',
      title: 'Pause and check before paying.',
      body: ai?.summary || 'This offer contains warning signs. Do not transfer money until you have checked the important details.',
    };
  }
  if (warnings.length > 0) {
    return {
      tone: 'warn',
      title: 'We found some warning signs.',
      body: ai?.summary || 'Some claims in this message should be verified before you send any money.',
    };
  }
  if (!extracted.investmentType) {
    return {
      tone: 'neutral',
      title: 'We do not have enough information to assess this offer.',
      body:
        ai?.summary ||
        'No obvious warning phrases were found, but important details are missing. That does not mean the offer is safe.',
    };
  }
  return {
    tone: 'clear',
    title: 'No obvious warning signs found.',
    body:
      ai?.summary ||
      'We did not find common warning phrases. That does not mean this offer is safe — some scams use ordinary words. Please still check the important details.',
  };
}

// ---------------------------------------------------------------------------
// Organisation check (names, claims — never a fake verification)
// ---------------------------------------------------------------------------

const ORG_STOPWORDS = new Set([
  'sebi', 'approved', 'registered', 'registration', 'investment', 'india', 'private', 'limited',
  'company', 'official', 'group', 'capital', 'finance', 'financial', 'securities', 'advisers',
  'advisors', 'brokers', 'partners', 'holdings', 'trading', 'asset', 'management', 'funds',
  'mutual', 'bank', 'insurance', 'board', 'market', 'government', 'www', 'com', 'org',
]);

function organisationWords(value) {
  return new Set(
    String(value || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((word) => word.length >= 4 && !ORG_STOPWORDS.has(word)),
  );
}

export function checkOrganisation({ providerName, registrationClaim } = {}) {
  if (!providerName && !registrationClaim) {
    return {
      provider: providerName || null,
      claim: registrationClaim || null,
      match: 'unknown',
      note: 'The organisation’s name and registration details were not stated, so nothing could be compared.',
    };
  }
  if (!providerName) {
    return { provider: null, claim: registrationClaim, match: 'unknown', note: 'The organisation’s name was not stated.' };
  }
  if (!registrationClaim) {
    return { provider: providerName, claim: null, match: 'unknown', note: 'No registration claim was made, so there is nothing to compare.' };
  }
  const shared = [...organisationWords(providerName)].filter((word) => organisationWords(registrationClaim).has(word));
  if (shared.length > 0) {
    return {
      provider: providerName,
      claim: registrationClaim,
      match: 'match',
      note: `The name “${providerName}” appears in the registration claim, but this is not an official verification.`,
    };
  }
  return {
    provider: providerName,
    claim: registrationClaim,
    match: 'mismatch',
    note: 'The organisation name and the registration claim do not appear to match. This needs to be checked carefully.',
  };
}

// ---------------------------------------------------------------------------
// Main builder
// ---------------------------------------------------------------------------

export function buildReport({ mode, source, text, transcribedText, ruleResult, ai }) {
  const warnings = mergeWarnings(ruleResult, ai);

  const extracted =
    mode === 'ai' && ai
      ? ai.extractedDetails
      : {
          investmentType: ruleResult?.facts.asset ?? null,
          returnType: 'unknown',
          advertisedReturn: ruleResult?.facts.promisedReturns.display ?? null,
          returnFrequency: ruleResult?.facts.promisedReturns.frequency ?? null,
          fees: null,
          withdrawalCondition: null,
          paymentRequest: ruleResult?.facts.paymentRequest ?? null,
          deadline: null,
          profitExplanation: null,
          providerName: ruleResult?.facts.company?.name ?? null,
          registrationClaim: ruleResult?.facts.registrationClaims[0] ?? null,
        };

  const rows = mode === 'ai' && ai ? rowsFromAi(ai.extractedDetails) : rowsFromStage1(ruleResult.facts);

  const riskInput = { extracted, warnings, riskSignals: ai?.riskSignals ?? null };
  const risk = assessRisk(riskInput);
  const realism = assessReturnRealism({ extracted, warnings });
  const legitimacy = assessLegitimacy({
    extracted,
    warnings,
    conflicts: ai?.conflictingInformation ?? [],
  });

  const missingInformation =
    mode === 'ai' && ai
      ? ai.missingInformation
      : buildStage1Missing(ruleResult, extracted);

  const recommendedActions =
    mode === 'ai' && ai && ai.recommendedActions.length > 0 ? ai.recommendedActions : DEFAULT_ACTIONS;

  const limitations = [...(ai?.analysisLimitations ?? [])];
  if (mode === 'basic') {
    limitations.unshift('The AI analysis service could not be reached, so this report uses basic keyword screening only.');
  }

  const headline = buildHeadline({ ai, warnings, missingInformation, extracted });

  const stageNote =
    mode === 'basic' && ruleResult?.risk?.historicalNote ? ruleResult.risk.historicalNote : null;

  const pressure = detectPressure(warnings, ai?.pressureIndicatorsDetected, extracted);
  const organisationCheck = checkOrganisation({
    providerName: extracted.providerName,
    registrationClaim: extracted.registrationClaim,
  });

  const amountRaw =
    mode === 'ai' && ai
      ? [ai.extractedDetails.investmentAmount, ai.extractedDetails.currency].filter(Boolean).join(' ')
      : ruleResult?.facts.amount;
  const rateRaw =
    mode === 'ai' && ai ? ai.extractedDetails.advertisedReturn : ruleResult?.facts.promisedReturns.display;
  const frequencyRaw =
    mode === 'ai' && ai ? ai.extractedDetails.returnFrequency : ruleResult?.facts.promisedReturns.frequency;

  return {
    mode,
    source,
    text,
    transcribedText,
    headline,
    stageNote,
    extractedRows: rows,
    risk,
    realism,
    legitimacy,
    organisationCheck,
    pressure,
    warnings,
    missingInformation,
    recommendedActions,
    limitations,
    pressureDetected: ai?.pressureIndicatorsDetected ?? warnings.some((w) => w.category === 'urgency'),
    calculator: {
      principal: extractAmountNumber(amountRaw),
      ratePct: parsePercent(rateRaw),
      ratePeriod: /year|annual|p\.?\s?a\.?/i.test(frequencyRaw || '') ? 'yearly' : 'monthly',
    },
  };
}

function buildStage1Missing(ruleResult, extracted) {
  const missing = [];
  if (!extracted.investmentType) missing.push('Where your money will actually be invested');
  if (!extracted.providerName) missing.push('The company or provider’s name');
  if (!extracted.advertisedReturn) missing.push('A clear promised return');
  if (!extracted.registrationClaim) missing.push('Any registration or approval details');
  if (!extracted.paymentRequest) missing.push('How you are asked to pay');
  return missing;
}

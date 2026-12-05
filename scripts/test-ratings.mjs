/**
 * Tests for the deterministic Stage 2/3 engine:
 * risk rating, return realism, legitimacy, return calculator and the
 * AI-response validator. No network, no API key needed.
 *
 * Run with:  npm run test:ratings
 */

import {
  computeRiskIndex,
  levelForIndex,
  assessRisk,
  RISK_FACTORS,
} from '../lib/ratings/riskRating.js';
import { assessReturnRealism, annualizedPercent, parsePercent } from '../lib/ratings/returnRealism.js';
import { assessLegitimacy } from '../lib/ratings/legitimacy.js';
import {
  simpleReturn,
  compoundReturn,
  toMonthlyTerms,
  validateCalculatorInputs,
} from '../lib/ratings/returnCalculator.js';
import { validateAiResponse } from '../lib/gemini/validate.js';

let failures = 0;
function check(name, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
  if (!condition) failures += 1;
}

const allZero = Object.fromEntries(RISK_FACTORS.map((f) => [f.id, 0]));
const allFive = Object.fromEntries(RISK_FACTORS.map((f) => [f.id, 5]));

// --------------------------- Risk rating ----------------------------
check('risk: all-zero scores → index 0, Low', computeRiskIndex(allZero).index === 0 && computeRiskIndex(allZero).level === 'Low');
check('risk: all-five scores → index 100, Very High', computeRiskIndex(allFive).index === 100 && computeRiskIndex(allFive).level === 'Very High');
check(
  'risk: only volatility=5 → index 25 (Low to Moderate), not inflated',
  computeRiskIndex({ ...allZero, volatility: 5 }).index === 25,
);

// Thresholds
const boundaries = [
  [16, 'Low'], [17, 'Low to Moderate'], [33, 'Low to Moderate'], [34, 'Moderate'],
  [50, 'Moderate'], [51, 'Moderately High'], [66, 'Moderately High'], [67, 'High'],
  [83, 'High'], [84, 'Very High'], [100, 'Very High'],
];
check(
  'risk: all threshold boundaries map to the right level',
  boundaries.every(([index, level]) => levelForIndex(index).level === level),
);

// Missing-data rule
const noData = assessRisk({ extracted: {}, warnings: [] });
check('risk: unknown investment → cannot assess', noData.assessable === false);
check(
  'risk: missing-data message shown',
  noData.reason === 'Cannot assess investment risk — not enough information.',
);

const mutualFund = assessRisk({
  extracted: { investmentType: 'Mutual fund', returnType: 'variable', profitExplanation: 'Invests in a mix of stocks.' },
  warnings: [],
});
check('risk: mutual fund with explanation → assessable', mutualFund.assessable === true);
check('risk: confidence reported', ['Low', 'Moderate', 'Good'].includes(mutualFund.confidence));
check(
  'risk: high-risk is not a fraud label',
  !JSON.stringify(mutualFund).includes('scam'),
);

// --------------------------- Return realism -------------------------
const guaranteed = assessReturnRealism({
  extracted: { advertisedReturn: '10% every month', returnFrequency: 'monthly', returnType: 'guaranteed' },
  warnings: [{ category: 'unrealistic_returns', severity: 'high' }],
});
check('realism: guaranteed 10% monthly → Very weak support', guaranteed.levelNumber === 1 && guaranteed.title === 'Very weak support');

const nothing = assessReturnRealism({ extracted: {}, warnings: [] });
check('realism: no return stated → Unclear', nothing.levelNumber === 3);

const factsheet = assessReturnRealism({
  extracted: { returnType: 'historical', profitExplanation: 'Market-linked equity fund', fees: '1% expense ratio' },
  warnings: [],
});
check('realism: historical + disclosures → Reasonable comparison', factsheet.levelNumber === 4);

check('realism: parsePercent reads "10% every month"', parsePercent('10% every month') === 10);
check('realism: annualized 10% monthly = 120%', annualizedPercent(10, 'monthly') === 120);
check('realism: annualized 12% yearly = 12%', annualizedPercent(12, 'yearly') === 12);

// ---------------------------- Legitimacy ----------------------------
const noProvider = assessLegitimacy({ extracted: {}, warnings: [] });
check('legitimacy: no provider → Unverified', noProvider.status === 'Unverified');
check('legitimacy: never claims verified', noProvider.independentlyVerified === false);

const withClaim = assessLegitimacy({
  extracted: { providerName: 'ABC Capital', registrationClaim: 'SEBI approved' },
  warnings: [],
});
check('legitimacy: registration claim stays Unverified', withClaim.status === 'Unverified');
check(
  'legitimacy: registration listed as not checked',
  withClaim.notChecked.some((item) => item.includes('registration claim')),
);

const conflicting = assessLegitimacy({ extracted: {}, warnings: [], conflicts: ['Two different company names'] });
check('legitimacy: conflicts → Conflicting information', conflicting.status === 'Conflicting information');

const impersonation = assessLegitimacy({
  extracted: { providerName: 'XYZ' },
  warnings: [{ category: 'identity_registration', severity: 'high', explanation: 'x' }],
});
check('legitimacy: impersonation warning → Warning signs detected', impersonation.status === 'Warning signs detected');

check(
  'legitimacy: "Verified details" is unreachable without external service',
  !['Verified details', 'Partially verified'].includes(withClaim.status),
);

// ---------------------------- Calculator ----------------------------
const simple = simpleReturn(10000, 10, 12);
check('calc: simple 10,000 @10% ×12 → profit 12,000, final 22,000', simple.profit === 12000 && simple.final === 22000);

const compound = compoundReturn(10000, 10, 12);
check(
  'calc: compound 10,000 @10% ×12 → final ≈ 31,384.28',
  Math.abs(compound.final - 31384.28) < 0.01,
);

const terms = toMonthlyTerms({ duration: 1, durationUnit: 'years', ratePeriod: 'yearly', ratePct: 12 });
check('calc: yearly 12% converts to 1% monthly over 12 periods', terms.periods === 12 && Math.abs(terms.monthlyRate - 1) < 0.0001);
const yearlyCompound = compoundReturn(10000, terms.monthlyRate, terms.periods);
check('calc: 12% yearly compound ≈ 11,268.25', Math.abs(yearlyCompound.final - 11268.25) < 0.01);

check('calc: negative principal rejected', !validateCalculatorInputs({ principal: -5, ratePct: 10, duration: 12 }).ok);
check('calc: missing duration rejected', !validateCalculatorInputs({ principal: 100, ratePct: 10, duration: NaN }).ok);
check('calc: huge rate rejected', !validateCalculatorInputs({ principal: 100, ratePct: 5000, duration: 12 }).ok);
check('calc: valid inputs accepted', validateCalculatorInputs({ principal: 10000, ratePct: 10, duration: 12 }).ok);

// --------------------------- AI validation --------------------------
const goodAi = validateAiResponse(
  {
    summary: 'Test summary',
    extractedDetails: { returnType: 'guaranteed', advertisedReturn: '10% monthly' },
    warningSignals: [
      { category: 'urgency', exactQuote: 'Only 5 slots left', severity: 'high', explanation: 'Pressure' },
      { category: 'weird', exactQuote: 'not in the message', severity: 'extreme', explanation: 'Should be dropped/flagged' },
    ],
    missingInformation: ['Company name'],
    recommendedActions: ['Do not rush'],
    pressureIndicatorsDetected: true,
    analysisLimitations: [],
    riskSignals: { volatility: 'high', issuerRisk: 'unknown' },
  },
  { text: 'Invest today. Only 5 slots left.', source: 'text' },
);
check('validate: summary kept', goodAi.summary === 'Test summary');
check('validate: matching quote kept', goodAi.warningSignals[0].exactQuote === 'Only 5 slots left');
check(
  'validate: non-matching quote flagged and limitation added',
  goodAi.warningSignals[1].exactQuote === null && goodAi.analysisLimitations.some((l) => l.includes('could not be matched')),
);
check('validate: bad enum severity clamped to medium', goodAi.warningSignals[1].severity === 'medium');
check('validate: bad category clamped to other', goodAi.warningSignals[1].category === 'other');
check('validate: risk signals normalised', goodAi.riskSignals.volatility === 'high' && goodAi.riskSignals.issuerRisk === 'unknown');
check('validate: pressure flag kept', goodAi.pressureIndicatorsDetected === true);

console.log(`\n${failures === 0 ? 'ALL RATING CHECKS PASSED' : `${failures} RATING CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);

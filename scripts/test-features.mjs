/**
 * Tests for the hackathon final features:
 * pressure detection, trusted-person sharing (masking), organisation check,
 * website address safety (SSRF blocks + heuristics), and report integration.
 *
 * No network calls are made — the URL *fetcher* is not exercised here.
 *
 * Run with:  npm run test:features
 */

import { detectPressure } from '../lib/pressure.js';
import { maskSensitive, buildShareText } from '../lib/share.js';
import { analyzeUrl } from '../lib/website/checkWebsite.js';
import { checkOrganisation, buildReport } from '../src/analyser/reportBuilder.js';
import { analyseMessage } from '../src/analyser/analyse.js';

let failures = 0;
function check(name, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
  if (!condition) failures += 1;
}

function expectThrow(name, fn) {
  try {
    fn();
    check(name, false);
  } catch {
    check(name, true);
  }
}

// ------------------------- Pressure Pause ---------------------------
const pressureUrgency = detectPressure([
  { category: 'urgency', severity: 'high', exactQuote: 'Only 5 slots left', explanation: 'Pressure.' },
]);
check('pressure: urgency warning is detected', pressureUrgency.detected === true);
check('pressure: exact phrase recorded', pressureUrgency.triggers[0].exactQuote === 'Only 5 slots left');

const pressureNone = detectPressure([{ category: 'other', severity: 'low', exactQuote: 'x', explanation: 'y' }]);
check('pressure: no pressure warnings → not detected', pressureNone.detected === false);

const pressureAiFlag = detectPressure([], true);
check('pressure: AI pressure flag alone is detected', pressureAiFlag.detected === true);

const pressureWithdrawal = detectPressure([
  { category: 'payment_fees', severity: 'high', exactQuote: 'Pay a fee to withdraw', explanation: 'Withdrawal fee demand.' },
]);
check('pressure: withdrawal-fee demand is detected', pressureWithdrawal.detected === true);

// ------------------------- Organisation check -----------------------
const orgMatch = checkOrganisation({ providerName: 'Rohan Mehta Wealth', registrationClaim: 'Rohan Mehta Wealth is SEBI approved' });
check('organisation: shared name → match (still unverified)', orgMatch.match === 'match');

const orgMismatch = checkOrganisation({ providerName: 'Rohan Mehta Wealth', registrationClaim: 'Krishna Securities is SEBI approved' });
check('organisation: different names → mismatch', orgMismatch.match === 'mismatch');

const orgMissing = checkOrganisation({ providerName: null, registrationClaim: null });
check('organisation: nothing stated → unknown', orgMissing.match === 'unknown');

// ------------------------- Sharing / masking ------------------------
check('mask: long digit strings masked', maskSensitive('account 1234567890') !== 'account 1234567890');
check('mask: ordinary text untouched', maskSensitive('Please verify the company') === 'Please verify the company');

const sampleReport = buildReport({
  mode: 'basic',
  source: 'text',
  text: 'Invest ₹10,000 today and receive guaranteed 10% returns every month. SEBI approved. Only 5 slots left. Transfer a joining fee immediately.',
  ruleResult: analyseMessage(
    'Invest ₹10,000 today and receive guaranteed 10% returns every month. SEBI approved. Only 5 slots left. Transfer a joining fee immediately.',
  ),
  ai: null,
});
const shareText = buildShareText(sampleReport);
check('share: includes the three ratings', shareText.includes('Investment risk') && shareText.includes('Promised return') && shareText.includes('Company verification'));
check('share: includes warning signs', shareText.includes('Warning signs'));
check('share: includes recommended actions', shareText.includes('What to do next'));
check('share: includes disclaimer', shareText.includes('not financial advice'));
check('share: no raw JSON', !shareText.includes('{') && !shareText.includes('"mode"'));

// ------------------------- Website analyser -------------------------
expectThrow('website: localhost blocked', () => analyzeUrl('http://localhost:3000'));
expectThrow('website: 127.0.0.1 blocked', () => analyzeUrl('http://127.0.0.1'));
expectThrow('website: 192.168.x blocked', () => analyzeUrl('http://192.168.1.50/invest'));
expectThrow('website: 10.x blocked', () => analyzeUrl('http://10.0.0.5'));
expectThrow('website: 169.254.x blocked', () => analyzeUrl('http://169.254.169.254/latest'));
expectThrow('website: non-http scheme blocked', () => analyzeUrl('ftp://example.com/file'));
expectThrow('website: garbage blocked', () => analyzeUrl('not a website'));

const good = analyzeUrl('https://example.com');
check('website: clean https address passes with no warnings', good.warnings.length === 0 && good.secure === true);

const insecure = analyzeUrl('http://example.com');
check('website: http flagged as insecure', insecure.warnings.some((w) => w.includes('secure')));

const lookalike = analyzeUrl('https://sebi-verify.example.com');
check('website: SEBI lookalike flagged', lookalike.warnings.some((w) => w.includes('sebi.gov.in')));

const oddTld = analyzeUrl('https://invest-fast.xyz');
check('website: suspicious ending flagged', oddTld.warnings.some((w) => w.includes('.xyz')));

const ipAddress = analyzeUrl('http://203.0.113.5/invest');
check('website: IP-literal address flagged', ipAddress.warnings.some((w) => w.includes('IP address')));

// ------------------------- Extra scam patterns ----------------------
const tradingGroup = analyseMessage(
  'Join our expert trading group. Deposit more money to withdraw your profits. Limited slots for new members.',
);
check(
  'patterns: deposit-more-to-withdraw is flagged',
  tradingGroup.indicators.some((i) => i.category === 'payment'),
);
check('patterns: limited slots flagged', tradingGroup.indicators.some((i) => i.category === 'urgency'));

// ------------------------- Report integration -----------------------
check('report: pressure detected for urgent offer', sampleReport.pressure.detected === true);
check('report: organisation check present', sampleReport.organisationCheck.match === 'unknown');
check('report: three ratings present', Boolean(sampleReport.risk && sampleReport.realism && sampleReport.legitimacy));

console.log(`\n${failures === 0 ? 'ALL FEATURE CHECKS PASSED' : `${failures} FEATURE CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);

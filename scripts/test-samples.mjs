/**
 * Runs the three sample offers through the Stage 1 analyser and checks the
 * expected findings. Run with:  npm run test:samples
 *
 * This is a plain Node script (the analyser is UI-free), so no test framework
 * is required.
 */

import { analyseMessage } from '../src/analyser/analyse.js';
import { SAMPLES } from '../src/data/samples.js';

let failures = 0;

function check(name, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
  if (!condition) failures += 1;
}

function show(title, result) {
  console.log(`\n=== ${title} ===`);
  console.log(`verdict: ${result.verdict}`);
  console.log(
    `indicators: ${
      result.indicators
        .map((i) => `${i.label} [${i.category}/${i.severity}] "${i.phrases.join('", "')}"`)
        .join(' | ') || '(none)'
    }`,
  );
  console.log(`facts: ${JSON.stringify(result.facts, null, 2)}`);
}

for (const sample of SAMPLES) {
  show(sample.name, analyseMessage(sample.text));
}

// --- Expected findings: Sample 1 -----------------------------------
const r1 = analyseMessage(SAMPLES[0].text);
check('sample 1: investment amount ₹10,000', r1.facts.amount === '₹10,000');
check('sample 1: promised return 10%', r1.facts.promisedReturns.percent === 10);
check('sample 1: return frequency monthly', r1.facts.promisedReturns.frequency === 'monthly');
check('sample 1: guaranteed-return warning', r1.indicators.some((i) => i.category === 'guaranteed'));
check('sample 1: urgency warning', r1.indicators.some((i) => i.category === 'urgency'));
check('sample 1: payment warning', r1.indicators.some((i) => i.category === 'payment'));
check('sample 1: payment request extracted', Boolean(r1.facts.paymentRequest));
check('sample 1: registration claim recorded', r1.facts.registrationClaims.includes('SEBI approved'));
check('sample 1: verdict is PAUSE AND VERIFY', r1.verdict === 'pause');
check('sample 1: underlying investment unknown', r1.facts.asset === null);
check('sample 1: strong warning signs on return', r1.returnAssessment.title === 'Strong warning signs');

// --- Expected findings: Sample 2 -----------------------------------
const r2 = analyseMessage(SAMPLES[1].text);
check('sample 2: large return promise mentioned', r2.facts.promisedReturns.qualitative === 'double your money');
check('sample 2: verdict is PAUSE AND VERIFY', r2.verdict === 'pause');
check('sample 2: no company found', r2.facts.company === null);
check('sample 2: amount not provided', r2.facts.amount === null);
check('sample 2: underlying investment unknown', r2.facts.asset === null);

// --- Expected findings: Sample 3 -----------------------------------
const r3 = analyseMessage(SAMPLES[2].text);
check('sample 3: not marked as a scam', r3.verdict === 'clear');
check('sample 3: “not guaranteed” is not flagged', !r3.indicators.some((i) => i.category === 'guaranteed'));
check('sample 3: mutual fund detected', r3.facts.asset === 'Mutual fund');
check(
  'sample 3: historical performance note shown',
  Boolean(r3.risk.historicalNote && /does not guarantee future returns/i.test(r3.risk.historicalNote)),
);

console.log(`\n${failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);

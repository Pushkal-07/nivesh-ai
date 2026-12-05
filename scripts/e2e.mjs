/**
 * End-to-end smoke test for Nivesh.ai (Stages 1–3).
 *
 * Mode-tolerant: works whether or not GEMINI_API_KEY is configured.
 *  - With a key: the report shows "AI analysis completed" and real Gemini findings.
 *  - Without a key: text offers fall back to "Basic analysis only" (Stage 1
 *    rules), and screenshots show an honest failure notice.
 *
 * Run with:  npm run test:e2e   (requires the dev server to be running)
 */

import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE_URL = process.env.BASE_URL || 'http://localhost:5173';
const SHOTS = new URL('../test-shots/', import.meta.url).pathname;
mkdirSync(SHOTS, { recursive: true });

let failures = 0;
function check(name, condition) {
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
  if (!condition) failures += 1;
}

const tinyPng = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const SECTIONS = [
  'What the offer says',
  'Investment risk',
  'Promised return',
  'Company verification',
  'Warning signs',
  'Return calculator',
  'What should you do now?',
];

// Probe the API once: if no key is configured the server answers 503 NO_KEY,
// and the browser's "Failed to load resource: 503" console notes are expected.
let keyConfigured = true;
try {
  const probe = await fetch(`${BASE_URL}/api/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Connection check: invest 1000 rupees, guaranteed 5% monthly returns.' }),
  });
  const probeBody = await probe.json().catch(() => null);
  keyConfigured = probeBody?.ok === true;
  console.log(keyConfigured ? 'API probe: AI key configured' : 'API probe: no AI key (fallback mode)');
} catch {
  console.log('API probe: server unreachable');
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });

const consoleErrors = [];
let deliberateBadRequests = 0;
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text());
});
page.on('pageerror', (err) => consoleErrors.push(String(err)));

async function analyseSample(sampleName) {
  await page.waitForSelector('#offer-text');
  await page.getByRole('button', { name: sampleName }).click();
  await page.getByRole('button', { name: 'Analyse Offer' }).click();
  await page.waitForSelector('.banner, .analysis-error', { timeout: 90000 });
  if (await page.locator('.analysis-error').count()) return 'error';
  return page.locator('.mode-chip').innerText().then((text) => (text.includes('AI analysis') ? 'ai' : 'basic'));
}

async function checkCommonSections() {
  const text = await page.locator('main').innerText();
  for (const section of SECTIONS) {
    check(`report has section “${section}”`, text.includes(section));
  }
  check('report has disclaimer', /not financial advice/i.test(text));
  check('report has company verification wording', text.includes('We have not independently verified'));
}

async function runCalculator() {
  const amount = page.locator('.calc-field input').nth(0);
  const rate = page.locator('.calc-field input').nth(1);
  await amount.fill('10000');
  await rate.fill('10');
  await page.locator('.calc-field select').nth(0).selectOption('monthly');
  await page.locator('.calc-field input').nth(1).fill('10');
  await page.locator('.calc-field input').nth(2).fill('12');
  await page.locator('.calc-field select').nth(1).selectOption('months');

  const results = await page.locator('.calc-results').innerText();
  check('calculator: simple final ₹22,000.00', /22,000\.00/.test(results));
  check('calculator: compound final ₹31,384.28', /31,384\.28/.test(results));
  check('calculator: difference ₹9,384.28', /9,384\.28/.test(results));
  check(
    'calculator: disclaimer shown',
    (await page.locator('.calc-disclaimer').innerText()).includes('do not mean you will actually receive this money'),
  );
}

try {
  // ---------------- Homepage ----------------
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.screenshot({ path: `${SHOTS}home-desktop.png`, fullPage: true });
  check('home: main heading', (await page.locator('h1').innerText()) === 'Check before you invest.');
  check('home: reassurance', await page.getByText('Easy to use. No financial knowledge required.').isVisible());
  await page.getByRole('button', { name: 'Paste a message' }).first().click();

  // ---------------- Submit screen ----------------
  await page.waitForSelector('#offer-text');
  check('submit: placeholder', await page.getByPlaceholder('Paste the investment message you received here...').isVisible());
  check('submit: Analyse disabled when empty', await page.getByRole('button', { name: 'Analyse Offer' }).isDisabled());
  await page.fill('#offer-text', 'Hello');
  check('submit: character count', (await page.locator('.char-count').innerText()).includes('5 characters'));
  await page.getByRole('button', { name: 'Clear' }).click();

  // ---------------- Sample 1 ----------------
  const mode1 = await analyseSample(/Sample 1/);
  check('sample 1: report produced', mode1 === 'ai' || mode1 === 'basic');
  await page.screenshot({ path: `${SHOTS}report-sample1-desktop.png`, fullPage: true });
  await checkCommonSections();

  const report1 = await page.locator('main').innerText();
  if (mode1 === 'basic') {
    check('sample 1: basic-mode chip', report1.includes('Basic analysis only'));
    check('sample 1: pause headline', report1.includes('Pause and check before paying.'));
    check('sample 1: amount ₹10,000', report1.includes('₹10,000'));
    check('sample 1: 10% a month', report1.includes('10% a month'));
    check('sample 1: exact rule phrase', report1.includes('guaranteed 10% returns'));
    check('sample 1: payment phrase', report1.includes('joining fee'));
    check('sample 1: registration claim', report1.includes('SEBI approved'));
    check('sample 1: risk cannot be assessed', report1.includes('Cannot assess investment risk — not enough information.'));
    check('sample 1: weak return support', report1.includes('Very weak support'));
  } else {
    check('sample 1: AI-mode chip', report1.includes('AI analysis completed'));
    check('sample 1: AI produced warnings', (await page.locator('.indicator').count()) > 0);
    check('sample 1: AI headline is a pause/check message', /pause|warning signs|enough information/i.test(report1));
  }
  await runCalculator();

  // ---------------- Sample 2 ----------------
  await page.getByRole('button', { name: 'Check another offer' }).click();
  const mode2 = await analyseSample(/Sample 2/);
  check('sample 2: report produced', mode2 === 'ai' || mode2 === 'basic');
  const report2 = await page.locator('main').innerText();
  if (mode2 === 'basic') {
    check('sample 2: pause headline', report2.includes('Pause and check before paying.'));
    check('sample 2: double your money', report2.includes('double your money'));
    check('sample 2: amount not provided', /Investment amount\s*Not provided/.test(report2));
    check('sample 2: risk cannot be assessed', report2.includes('Cannot assess investment risk — not enough information.'));
  } else {
    check('sample 2: missing information shown', report2.includes('Important details the message does not tell'));
  }

  // ---------------- Sample 3 ----------------
  await page.getByRole('button', { name: 'Check another offer' }).click();
  const mode3 = await analyseSample(/Sample 3/);
  check('sample 3: report produced', mode3 === 'ai' || mode3 === 'basic');
  await page.screenshot({ path: `${SHOTS}report-sample3-desktop.png`, fullPage: true });
  const report3 = await page.locator('main').innerText();
  if (mode3 === 'basic') {
    check('sample 3: no warning-signs headline', report3.includes('No obvious warning signs found.'));
    check('sample 3: mutual fund mentioned', report3.includes('Mutual fund'));
    check('sample 3: historical note', report3.includes('Historical performance does not guarantee future returns.'));
    check('sample 3: not called a scam', !report3.includes('Pause and check before paying.'));
  } else {
    check('sample 3: not a pause headline', !report3.includes('Pause and check before paying.'));
  }

  // ---------------- Custom: fake trading group ----------------
  await page.getByRole('button', { name: 'Check another offer' }).click();
  await page.waitForSelector('#offer-text');
  await page.fill(
    '#offer-text',
    'Join our expert trading group. Deposit more money to withdraw your profits. Limited slots for new members.',
  );
  await page.getByRole('button', { name: 'Analyse Offer' }).click();
  await page.waitForSelector('.banner, .analysis-error', { timeout: 90000 });
  check('trading group: report produced', (await page.locator('.banner').count()) === 1);
  const reportT = await page.locator('main').innerText();
  if (reportT.includes('Basic analysis only')) {
    check('trading group: deposit-to-withdraw flagged', /deposit more money to withdraw/i.test(reportT));
    check('trading group: pressure card shown', await page.locator('.pressure-card').isVisible());
  }

  // ---------------- Calculator validation ----------------
  await page.locator('.calc-field input').nth(0).fill('-5');
  check('calculator: negative amount rejected', await page.getByText('Please enter an investment amount greater than zero.').isVisible());

  // ---------------- Screenshot flow ----------------
  await page.getByRole('button', { name: 'Check another offer' }).click();
  await page.waitForSelector('#offer-text');
  await page.getByRole('tab', { name: 'Upload a screenshot' }).click();
  check('image tab: privacy note', await page.getByText(/sent to our AI service/).isVisible());

  const fileInput = page.locator('input[type="file"]');
  await fileInput.setInputFiles({ name: 'offer.png', mimeType: 'image/png', buffer: tinyPng });
  check('image tab: preview shown', await page.locator('img.preview').isVisible());
  check('image tab: analyse enabled', await page.getByRole('button', { name: 'Analyse screenshot' }).isEnabled());

  await fileInput.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  check('image tab: wrong type rejected', await page.getByText('Please choose a JPG or PNG image.').isVisible());

  await fileInput.setInputFiles({ name: 'offer.png', mimeType: 'image/png', buffer: tinyPng });
  await page.getByRole('button', { name: 'Analyse screenshot' }).click();
  await page.waitForSelector('.banner, .analysis-error', { timeout: 90000 });

  if (await page.locator('.analysis-error').count()) {
    // No key (or the AI service failed): must be honest, never pretend.
    const errorText = await page.locator('.analysis-error').innerText();
    check('image: honest failure notice', /could not read this screenshot|could not analyse/i.test(errorText));
    await page.getByRole('button', { name: 'Paste the message text instead' }).click();
    check('image: fallback returns to text input', await page.waitForSelector('#offer-text').then(() => true));
  } else {
    check('image: AI read the screenshot', (await page.locator('.mode-chip').innerText()).includes('AI analysis'));
    check('image: transcription shown', (await page.locator('main').innerText()).includes('Text we could read from the image'));
  }

  // ---------------- Help screen ----------------
  await page.locator('.header-help').click();
  check('help: title', (await page.locator('h1').innerText()) === 'Pressure Pause and Help');
  const helpText = await page.locator('main').innerText();
  check('help: already-paid actions', helpText.includes('I’ve already transferred money') && helpText.includes('1930'));
  check('help: emergency links', await page.getByRole('link', { name: /cybercrime\.gov\.in/ }).isVisible());
  check('help: RBI Sachet link', await page.locator('a[href="https://sachet.rbi.org.in/"]').isVisible());

  await page.getByRole('button', { name: 'Open Pause and Verify' }).click();
  check('pause: step 1 PAUSE', (await page.locator('.modal').innerText()).includes('PAUSE'));
  await page.getByRole('button', { name: 'Next step' }).click();
  check('pause: step 2 VERIFY', (await page.locator('.modal').innerText()).includes('VERIFY'));
  await page.getByRole('button', { name: 'Next step' }).click();
  const askStep = await page.locator('.modal').innerText();
  check('pause: step 3 ASK SOMEONE YOU TRUST', askStep.includes('ASK SOMEONE YOU TRUST'));
  check(
    'pause: share button inside step 3',
    await page.getByRole('dialog').getByRole('button', { name: 'Share with someone I trust' }).isVisible(),
  );
  await page.getByRole('button', { name: 'Back to my report' }).click();
  check('pause: modal closed', (await page.locator('.modal').count()) === 0);

  await page.getByLabel('Investment website address').fill('http://localhost:3000');
  await page.getByRole('button', { name: 'Check address' }).click();
  check(
    'website: private address refused',
    (await page.locator('.error').innerText()).includes('private or local network'),
  );
  deliberateBadRequests += 1; // this deliberate 400 is expected, not a bug

  await page.getByLabel('Investment website address').fill('https://sebi-verify.example.com');
  await page.getByRole('button', { name: 'Check address' }).click();
  await page.waitForSelector('.website-result', { timeout: 20000 });
  check(
    'website: SEBI lookalike flagged',
    (await page.locator('.website-result').innerText()).includes('sebi.gov.in'),
  );

  // ---------------- Report: pressure + sharing ----------------
  await page.getByRole('button', { name: 'Check an offer' }).first().click();
  const modeP = await analyseSample(/Sample 1/);
  check('report: produced after help flow', modeP === 'ai' || modeP === 'basic');

  if (modeP === 'basic') {
    check('report: pressure card shown', await page.locator('.pressure-card').isVisible());
    await page.getByRole('button', { name: 'Pause and Verify' }).click();
    check('report: pause modal opens', (await page.locator('.modal').innerText()).includes('PAUSE. TAKE A MOMENT.'));
    await page.getByRole('button', { name: 'Close' }).click();
  }

  await page.getByRole('button', { name: 'Share with someone I trust' }).click();
  await page.waitForSelector('.report .hint', { timeout: 10000 });
  check('report: share feedback shown', (await page.locator('.report .hint').innerText()).length > 0);

  // ---------------- Mobile layout ----------------
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Back to home' }).click();
  await page.waitForSelector('.hero');
  await page.screenshot({ path: `${SHOTS}home-mobile.png`, fullPage: true });
  await page.getByRole('button', { name: 'Paste a message' }).first().click();
  await analyseSample(/Sample 1/);
  await page.screenshot({ path: `${SHOTS}report-sample1-mobile.png`, fullPage: true });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
  );
  check('mobile: no horizontal overflow', !overflow);

  const unexpectedErrors = consoleErrors.filter((message) => {
    if (keyConfigured === false && /503/.test(message)) return false; // no key → expected
    if (deliberateBadRequests > 0 && /400/.test(message)) {
      deliberateBadRequests -= 1; // deliberate private-URL test
      return false;
    }
    return true;
  });
  check('no unexpected console or page errors', unexpectedErrors.length === 0);
  if (unexpectedErrors.length > 0) console.log('Console errors:\n' + unexpectedErrors.join('\n'));
} catch (error) {
  console.error('E2E run crashed:', error);
  failures += 1;
} finally {
  await browser.close();
}

console.log(`\n${failures === 0 ? 'ALL E2E CHECKS PASSED' : `${failures} E2E CHECK(S) FAILED`}`);
process.exit(failures === 0 ? 0 : 1);

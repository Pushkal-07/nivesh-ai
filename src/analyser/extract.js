/**
 * Fact extraction for the Stage 1 analyser.
 *
 * These functions pull out concrete details from the message (amount, return,
 * frequency, company, payment request, asset type). Everything is heuristic:
 * if something cannot be found, we return null and the UI shows
 * "Not provided" — we never invent a value.
 */

// ---------------------------------------------------------------------
// Investment amount
// ---------------------------------------------------------------------
const AMOUNT_PATTERNS = [
  /(?:₹|rs\.?|inr)\s*([\d,]+(?:\.\d{1,2})?)\s*(crore|lakh|thousand)?/gi,
  /([\d,]+(?:\.\d{1,2})?)\s*(?:rupees|rs\.?)\b/gi,
  /([\d,]+(?:\.\d{1,2})?)\s*(crore|lakh|thousand)\b/gi,
];

export function extractAmount(text) {
  for (const re of AMOUNT_PATTERNS) {
    re.lastIndex = 0;
    const m = re.exec(text);
    if (m) {
      const scale = (m[2] || '').toLowerCase();
      return scale ? `₹${m[1]} ${scale}` : `₹${m[1]}`;
    }
  }
  return null;
}

// ---------------------------------------------------------------------
// Return frequency
// ---------------------------------------------------------------------
const FREQUENCY_PATTERNS = [
  { label: 'daily', re: /\b(?:daily|every day|per day|each day)\b/i },
  { label: 'weekly', re: /\b(?:weekly|every week|per week|each week)\b/i },
  { label: 'monthly', re: /\b(?:monthly|every month|per month|each month)\b/i },
  { label: 'quarterly', re: /\b(?:quarterly|every quarter|per quarter|each quarter)\b/i },
  { label: 'yearly', re: /\b(?:yearly|annually|annual|every year|per year|each year|p\.?\s?a\.?)\b/i },
];

export function extractFrequency(text) {
  for (const { label, re } of FREQUENCY_PATTERNS) {
    if (re.test(text)) return label;
  }
  return null;
}

// ---------------------------------------------------------------------
// Promised return
// ---------------------------------------------------------------------
const FREQUENCY_WORD = {
  daily: 'a day',
  weekly: 'a week',
  monthly: 'a month',
  quarterly: 'a quarter',
  yearly: 'a year',
};

export function extractPromisedReturns(text) {
  const frequency = extractFrequency(text);

  let percent = null;
  const percentRe = /(\d+(?:\.\d+)?)\s*(?:%|percent\b)/gi;
  const pm = percentRe.exec(text);
  if (pm) percent = parseFloat(pm[1]);

  let qualitative = null;
  if (/\bdouble your money\b/i.test(text)) qualitative = 'double your money';
  else if (/\btriple your money\b/i.test(text)) qualitative = 'triple your money';

  let display = null;
  if (percent != null && frequency) {
    display = `${percent}% ${FREQUENCY_WORD[frequency]}`;
  } else if (percent != null) {
    display = `${percent}%`;
  } else if (qualitative) {
    display = qualitative;
  }

  return { percent, frequency, qualitative, display };
}

// ---------------------------------------------------------------------
// Company or organisation name (best guess, always flagged as unconfirmed)
// ---------------------------------------------------------------------
const ORG_RE =
  /\b([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,3}\s+(?:Capital|Investments?|Securities|Group|Finance|Financial|Advisors?|Advisers?|Brokers?|Trading|Asset\s+Management|Funds?|Partners|Holdings?|Bank|Insurance|Mutual\s+Fund))\b/g;
const FROM_RE = /\b(?:from|by|via)\s+([A-Z][\w&.'-]*(?:\s+[A-Z][\w&.'-]*){0,2})\b/g;
const NAME_STOPLIST =
  /^(?:India|Today|Tomorrow|Yesterday|Contact|Thanks|Thank|Hello|Hi|Sir|Madam|SEBI|UPI|God|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)$/i;

export function extractCompany(text) {
  ORG_RE.lastIndex = 0;
  const org = ORG_RE.exec(text);
  if (org) return { name: org[1], possible: true };

  FROM_RE.lastIndex = 0;
  let m;
  while ((m = FROM_RE.exec(text)) !== null) {
    const name = m[1];
    if (!NAME_STOPLIST.test(name) && !NAME_STOPLIST.test(name.split(/\s+/)[0])) {
      return { name, possible: true };
    }
  }
  return null;
}

// ---------------------------------------------------------------------
// Payment instructions
// ---------------------------------------------------------------------
const PAYMENT_PATTERNS = [
  /\btransfer\b[^.!?]{0,90}/i,
  /\bpay\b[^.!?]{0,60}\b(?:fee|amount|to)\b/i,
  /\b(?:joining|registration|processing|activation|advance)\s+fees?\b/i,
  /\b(?:upi|phone\s?pe|google\s?pay|paytm|bank\s+(?:transfer|account)|account\s+number|net\s+banking)\b/i,
];

export function extractPaymentRequest(text) {
  for (const re of PAYMENT_PATTERNS) {
    re.lastIndex = 0;
    const m = re.exec(text);
    if (m) {
      let snippet = m[0].replace(/\s+/g, ' ').trim();
      if (snippet.length > 120) {
        snippet = `${snippet.slice(0, 117).replace(/\s+\S*$/, '')}…`;
      }
      return snippet.charAt(0).toUpperCase() + snippet.slice(1);
    }
  }
  return null;
}

// ---------------------------------------------------------------------
// Underlying asset / where the money goes
// ---------------------------------------------------------------------
const ASSET_PATTERNS = [
  { label: 'Mutual fund', re: /\bmutual\s+funds?\b/i },
  { label: 'Stocks / shares', re: /\b(?:stocks?|shares?|equity)\b/i },
  { label: 'Fixed deposit', re: /\bfixed\s+deposits?\b|\bFDs?\b/i },
  { label: 'Gold', re: /\bgold\b/i },
  { label: 'Cryptocurrency', re: /\bcrypto(?:currency)?\b|\bbitcoin\b|\beth\b/i },
  { label: 'Real estate / property', re: /\breal\s+estate\b|\bpropert(?:y|ies)\b|\bland\b/i },
  { label: 'Bonds / debentures', re: /\bbonds?\b|\bdebentures?\b/i },
  { label: 'Chit fund', re: /\bchit\s+funds?\b/i },
  { label: 'Insurance', re: /\binsurance\b/i },
  { label: 'Startup / private equity', re: /\bstartups?\b|\bprivate\s+equity\b|\bpre-?ipo\b/i },
];

export function detectAsset(text) {
  for (const { label, re } of ASSET_PATTERNS) {
    if (re.test(text)) return label;
  }
  return null;
}

// ---------------------------------------------------------------------
// Combined facts
// ---------------------------------------------------------------------
export function extractFacts(text) {
  return {
    amount: extractAmount(text),
    promisedReturns: extractPromisedReturns(text),
    company: extractCompany(text),
    paymentRequest: extractPaymentRequest(text),
    asset: detectAsset(text),
  };
}

/**
 * Stage 1 warning-sign rules.
 *
 * This is a transparent, local, rule-based analyser. Every rule looks for a
 * specific kind of phrase in the user's message and explains, in plain English,
 * why that phrase deserves attention.
 *
 * Rules only *flag* language for attention. They never label an offer as
 * fraudulent, and they never declare an offer safe.
 *
 * NOTE: phrase matching is a screening aid, not proof of anything. Overlapping
 * or overly broad phrases may match innocent messages — the report always says
 * so.
 */

export const CATEGORIES = {
  guaranteed: { title: 'Guaranteed-return language', short: 'Guaranteed returns' },
  urgency: { title: 'Urgency and pressure', short: 'Pressure / urgency' },
  payment: { title: 'Payment-related warning', short: 'Payment request' },
  manipulation: { title: 'Manipulation and secrecy', short: 'Secrecy / manipulation' },
  registration: { title: 'Registration or identity claim', short: 'Registration claim' },
};

// If a "guaranteed"-style match is preceded by a negation ("not guaranteed"),
// it is not a warning sign, so we skip it.
const NEGATION_BEFORE = /\b(?:not|no|never|isn't|aren't|wasn't|weren't|cannot|can't|won't|doesn't|don't)\s*$/i;

export const RULES = [
  // ------------------------------------------------------------------
  // A. Guaranteed-return language
  // ------------------------------------------------------------------
  {
    id: 'guaranteed-profit',
    category: 'guaranteed',
    severity: 'high',
    guardNegation: true,
    label: 'Guaranteed profit',
    patterns: [/\bguaranteed profits?\b/gi],
    explanation:
      'No genuine investment can promise a profit with certainty. “Guaranteed profit” is a common warning sign.',
  },
  {
    id: 'guaranteed-returns',
    category: 'guaranteed',
    severity: 'high',
    guardNegation: true,
    label: 'Guaranteed returns',
    patterns: [/\bguaranteed returns?\b/gi, /\bguaranteed\b[^.!?]{0,30}\breturns?\b/gi],
    explanation:
      'Legitimate investments do not guarantee returns. This phrase is often used to make an offer look safer than it really is.',
  },
  {
    id: 'fixed-returns',
    category: 'guaranteed',
    severity: 'high',
    guardNegation: true,
    label: 'Fixed returns',
    patterns: [
      /\bfixed\s+(?:daily|weekly|monthly|yearly)?\s*returns?\b/gi,
      /\b\d+(?:\.\d+)?\s*%\s*(?:returns?|profit|income)\s*(?:every|per)\s+(?:day|week|month)\b/gi,
    ],
    explanation:
      'A fixed return paid every day or month is not typical of genuine long-term investments and is a common warning sign.',
  },
  {
    id: 'no-risk',
    category: 'guaranteed',
    severity: 'high',
    label: '“No risk” claim',
    patterns: [/\bno risk\b/gi, /\bzero risk\b/gi, /\brisk[-\s]?free\b/gi],
    explanation:
      'Every real investment carries some risk. “No risk” claims are used to stop you from asking questions.',
  },
  {
    id: 'double-money',
    category: 'guaranteed',
    severity: 'high',
    label: '“Double your money” promise',
    patterns: [/\bdouble your money\b/gi, /\btriple your money\b/gi, /\b\d+\s*[x×]\s*your money\b/gi],
    explanation:
      'Promises to quickly multiply your money are unrealistic and are a classic warning sign.',
  },
  {
    id: 'assured-income',
    category: 'guaranteed',
    severity: 'high',
    guardNegation: true,
    label: 'Assured income',
    patterns: [/\bassured (?:income|returns?|profits?)\b/gi],
    explanation:
      '“Assured” income or returns suggests a promise that genuine investments cannot make.',
  },

  // ------------------------------------------------------------------
  // B. Urgency and pressure
  // ------------------------------------------------------------------
  {
    id: 'limited-slots',
    category: 'urgency',
    severity: 'high',
    label: 'Limited slots',
    patterns: [/\blimited slots?\b/gi, /\bonly \d+ slots?\b/gi, /\b\d+ slots? (?:left|remaining)\b/gi],
    explanation:
      'Pressure to act fast stops you from checking the offer properly. Genuine offers do not run out in minutes.',
  },
  {
    id: 'act-immediately',
    category: 'urgency',
    severity: 'high',
    label: 'Pressure to act immediately',
    patterns: [
      /\binvest (?:now|immediately|today|right away|asap)\b/gi,
      /\bact (?:now|fast|quickly|immediately)\b/gi,
      /\bhurry(?:ing)?\b/gi,
      /\b(?:transfer|pay|send|deposit|respond|reply)\b[^.!?]{0,30}\bimmediately\b/gi,
    ],
    explanation:
      'Being told to hurry or act immediately is a pressure tactic. It is meant to stop you from verifying the offer.',
  },
  {
    id: 'only-today',
    category: 'urgency',
    severity: 'high',
    label: 'Time limit',
    patterns: [/\bonly today\b/gi, /\btoday (?:only|is the last day)\b/gi, /\boffer (?:ends|closes|expires?)\b/gi],
    explanation:
      'Fake deadlines (“only today”) are used to rush you into sending money without thinking.',
  },
  {
    id: 'last-chance',
    category: 'urgency',
    severity: 'high',
    label: 'Last chance',
    patterns: [/\blast chance\b/gi, /\bfinal (?:call|offer|chance|reminder)\b/gi, /\bspots? (?:filling|running)\b/gi],
    explanation:
      '“Last chance” wording creates false urgency. Take the time to check the offer properly.',
  },
  {
    id: 'minutes-deadline',
    category: 'urgency',
    severity: 'high',
    label: 'Very short payment deadline',
    patterns: [/\b(?:transfer|pay|send|deposit|invest)\b[^.!?]{0,25}\bwithin \d+ minutes?\b/gi],
    explanation:
      'Being asked to transfer money within a few minutes is a strong pressure tactic. Genuine offers give you time.',
  },

  // ------------------------------------------------------------------
  // C. Payment-related warnings
  // ------------------------------------------------------------------
  {
    id: 'joining-fee',
    category: 'payment',
    severity: 'high',
    label: 'Joining fee',
    patterns: [/\bjoining fees?\b/gi],
    explanation:
      'Asking for a fee before you can invest is a common warning sign. Genuine investments rarely ask for a “joining fee” first.',
  },
  {
    id: 'registration-fee',
    category: 'payment',
    severity: 'high',
    label: 'Registration fee',
    patterns: [/\bregistration fees?\b/gi],
    explanation:
      'A “registration fee” demanded before investing is often just a way to take your money first.',
  },
  {
    id: 'processing-fee',
    category: 'payment',
    severity: 'high',
    label: 'Processing fee',
    patterns: [/\bprocessing fees?\b/gi],
    explanation:
      'Upfront “processing fees” are a common way scams collect money before disappearing.',
  },
  {
    id: 'pay-to-withdraw',
    category: 'payment',
    severity: 'high',
    label: 'Pay to withdraw',
    patterns: [/\bpay to withdraw\b/gi, /\bpay\b[^.!?]{0,40}\bto (?:get|receive) your (?:money|funds|profit)\b/gi],
    explanation:
      'If you are asked to pay money to get your money back, that is a well-known warning sign.',
  },
  {
    id: 'deposit-to-withdraw',
    category: 'payment',
    severity: 'high',
    label: 'Deposit more to withdraw',
    patterns: [
      /\b(?:deposit|add|transfer|top\s?up|pay)\b[^.!?]{0,40}\bto (?:withdraw|get|receive|unlock|release)\b/gi,
      /\b(?:additional|extra|more|further)\s+(?:deposit|funds|money|payment)\b[^.!?]{0,30}\b(?:withdraw|unlock|release|profit)\b/gi,
    ],
    explanation:
      'Being asked to deposit or pay more money before you can withdraw is a well-known warning sign.',
  },
  {
    id: 'transfer-to-activate',
    category: 'payment',
    severity: 'high',
    label: 'Transfer to activate',
    patterns: [/\btransfer (?:money |funds )?to activate\b/gi],
    explanation:
      'Asking you to transfer money to “activate” an account or investment is a common warning sign.',
  },
  {
    id: 'other-upfront-fees',
    category: 'payment',
    severity: 'high',
    label: 'Upfront fee',
    patterns: [
      /\bactivation fees?\b/gi,
      /\badvance (?:fee|payment|deposit)\b/gi,
      /\btoken (?:money|amount)\b/gi,
      /\bupfront (?:fee|payment|charge)\b/gi,
    ],
    explanation:
      'Any fee asked before you have seen real returns deserves caution and independent checking.',
  },

  // ------------------------------------------------------------------
  // D. Manipulation and secrecy
  // ------------------------------------------------------------------
  {
    id: 'secrecy',
    category: 'manipulation',
    severity: 'high',
    label: 'Asked to keep it secret',
    patterns: [
      /\bdon'?t tell anyone\b/gi,
      /\bdo not tell anyone\b/gi,
      /\bkeep (?:this|it) (?:a )?secret\b/gi,
      /\bdon'?t share (?:this|the offer)\b/gi,
    ],
    explanation:
      'Genuine offers do not ask you to hide them from family or friends. Secrecy protects scammers, not you.',
  },
  {
    id: 'exclusive',
    category: 'manipulation',
    severity: 'medium',
    label: 'Exclusive opportunity',
    patterns: [
      /\bexclusive opportunity\b/gi,
      /\bexclusive (?:deal|offer|invitation)\b/gi,
      /\bselected (?:customers|investors|people) only\b/gi,
    ],
    explanation:
      '“Exclusive” offers make you feel special so you stop asking questions. Check whether the offer is really exclusive.',
  },
  {
    id: 'insider',
    category: 'manipulation',
    severity: 'high',
    label: 'Insider information',
    patterns: [/\binsider tips?\b/gi, /\binsider (?:information|advice)\b/gi],
    explanation:
      'Claims of “insider tips” are used to make an offer seem privileged. Real insider trading is illegal.',
  },
  {
    id: 'borrow-to-invest',
    category: 'manipulation',
    severity: 'high',
    label: 'Borrow money to invest',
    patterns: [
      /\bborrow (?:money|funds) to invest\b/gi,
      /\btake (?:a |out a )?(?:loan|credit) to invest\b/gi,
      /\bloan to invest\b/gi,
    ],
    explanation:
      'Never borrow money to invest. If the investment fails, you still have to repay the loan.',
  },

  // ------------------------------------------------------------------
  // E. Registration and identity claims
  //    These are claims that must be verified — not proof of a scam,
  //    and not proof of legitimacy either. Severity is medium.
  // ------------------------------------------------------------------
  {
    id: 'sebi-claim',
    category: 'registration',
    severity: 'medium',
    label: 'SEBI approval claim',
    patterns: [/\bsebi[-\s]*(?:approved|registered|licensed|regulated)\b/gi, /\b(?:approved|registered|licensed) by sebi\b/gi],
    explanation:
      'Anyone can type “SEBI approved” in a message. Approval must be checked on SEBI’s own website before you trust it.',
  },
  {
    id: 'adviser-claim',
    category: 'registration',
    severity: 'medium',
    label: 'Investment adviser claim',
    patterns: [
      /\bregistered investment advis(?:e?or|er)s?\b/gi,
      /\bcertified (?:investment|financial) advis(?:o|e)r\b/gi,
    ],
    explanation:
      'Claims of being a registered adviser should be checked on the regulator’s public register.',
  },
  {
    id: 'broker-claim',
    category: 'registration',
    severity: 'medium',
    label: 'Official broker claim',
    patterns: [/\bofficial brokers?\b/gi, /\bauthorized brokers?\b/gi, /\blicensed brokers?\b/gi],
    explanation:
      '“Official broker” claims must be confirmed with the exchange or regulator, not taken at face value.',
  },
  {
    id: 'affiliation-claim',
    category: 'registration',
    severity: 'medium',
    label: 'Ties to a known company',
    patterns: [
      /\baffiliated with\b/gi,
      /\bin partnership with\b/gi,
      /\bofficial partner of\b/gi,
      /\bassociated with\b/gi,
    ],
    explanation:
      'Claims of ties to a known company should be checked on that company’s own website. Scammers borrow trusted names.',
  },
];

/**
 * Find every rule match in the message.
 * Returns a list of indicators, each with the exact phrases found.
 */
export function findIndicators(text) {
  const found = [];

  for (const rule of RULES) {
    const matches = [];

    for (const pattern of rule.patterns) {
      const re = new RegExp(pattern.source, pattern.flags);
      let m;
      while ((m = re.exec(text)) !== null) {
        if (m[0].length === 0) {
          re.lastIndex += 1;
          continue;
        }
        const start = m.index;
        if (rule.guardNegation && NEGATION_BEFORE.test(text.slice(Math.max(0, start - 20), start))) {
          continue;
        }
        const phrase = text.slice(start, start + m[0].length);
        const alreadyRecorded = matches.some(
          (existing) => existing.phrase === phrase && Math.abs(existing.index - start) < 2,
        );
        if (!alreadyRecorded) {
          matches.push({ phrase, index: start });
        }
      }
    }

    // Drop matches that sit fully inside another match of the same rule
    // (e.g. "5 slots left" inside "Only 5 slots left").
    const distinct = matches.filter((match) =>
      matches.every((other) => {
        if (other === match) return true;
        const otherStart = other.index;
        const otherEnd = other.index + other.phrase.length;
        const matchEnd = match.index + match.phrase.length;
        const contained =
          otherStart <= match.index && matchEnd <= otherEnd &&
          (otherEnd - otherStart) > (matchEnd - match.index);
        return !contained;
      }),
    );

    if (distinct.length > 0) {
      found.push({
        id: rule.id,
        category: rule.category,
        categoryTitle: CATEGORIES[rule.category].title,
        severity: rule.severity,
        label: rule.label,
        explanation: rule.explanation,
        phrases: distinct.map((match) => match.phrase),
      });
    }
  }

  return found;
}

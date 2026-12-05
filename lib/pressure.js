/**
 * Pressure Pause detection.
 *
 * Strong pressure tactics: limited-time offers, "pay immediately", artificial
 * countdowns, limited slots, pressure to deposit more, secrecy requests,
 * threats of losing the opportunity, and withdrawal-fee demands.
 *
 * Works on the unified warning list (AI + rules), so it behaves the same in
 * AI mode and basic mode.
 */

export const PRESSURE_CATEGORIES = ['urgency', 'secrecy_manipulation'];

export function detectPressure(warnings = [], aiPressureFlag = false, extracted = {}) {
  const triggers = warnings.filter((warning) => PRESSURE_CATEGORIES.includes(warning.category));

  const withdrawalFee = warnings.find(
    (warning) =>
      warning.category === 'payment_fees' &&
      /withdraw|unlock|release|fee|charge/i.test(`${warning.explanation} ${warning.exactQuote || ''}`),
  );

  const all = withdrawalFee ? [...triggers, withdrawalFee] : triggers;

  return {
    detected: all.length > 0 || Boolean(aiPressureFlag),
    triggers: all.map((warning) => ({
      exactQuote: warning.exactQuote,
      explanation: warning.explanation,
    })),
    // Payment details are useful in the Pause steps; passed through untouched.
    paymentRequest: extracted.paymentRequest || null,
  };
}

/** True when the withdrawal/payment warnings suggest extra payments to get money back. */
export function hasWithdrawalFeePressure(warnings = []) {
  return warnings.some(
    (warning) =>
      warning.category === 'payment_fees' &&
      /withdraw|unlock|release/i.test(`${warning.explanation} ${warning.exactQuote || ''}`),
  );
}

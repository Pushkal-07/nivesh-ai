/**
 * Return Calculator — pure arithmetic, no AI.
 *
 * Simple:  final = principal × (1 + periodic rate × periods)
 * Compound: final = principal × (1 + periodic rate) ^ periods
 *
 * Rates and durations are converted to the same period (months) so the
 * percentage and the duration always line up.
 */

export function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function formatINR(value) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value);
}

/**
 * @param principal number (rupees)
 * @param ratePct  periodic rate in percent (already per-period)
 * @param periods  number of periods
 */
export function simpleReturn(principal, ratePct, periods) {
  const rate = ratePct / 100;
  const profit = principal * rate * periods;
  return { profit: round2(profit), final: round2(principal + profit) };
}

export function compoundReturn(principal, ratePct, periods) {
  const rate = ratePct / 100;
  const final = principal * Math.pow(1 + rate, periods);
  return { profit: round2(final - principal), final: round2(final) };
}

/**
 * Convert the user's inputs into monthly periods and a monthly rate.
 * @param duration       number entered
 * @param durationUnit   'months' | 'years'
 * @param ratePeriod     'monthly' | 'yearly'
 */
export function toMonthlyTerms({ duration, durationUnit, ratePeriod, ratePct }) {
  const months = durationUnit === 'years' ? duration * 12 : duration;
  const monthlyRate = ratePeriod === 'yearly' ? ratePct / 12 : ratePct;
  return { periods: months, monthlyRate };
}

/** Safe input validation — returns human-readable errors, never throws. */
export function validateCalculatorInputs({ principal, ratePct, duration }) {
  const errors = [];

  if (principal == null || Number.isNaN(principal) || principal <= 0) {
    errors.push('Please enter an investment amount greater than zero.');
  }
  if (ratePct == null || Number.isNaN(ratePct) || ratePct < 0) {
    errors.push('Please enter a return percentage of zero or more.');
  }
  if (ratePct != null && ratePct > 1000) {
    errors.push('The return percentage looks too large to be realistic — please check it.');
  }
  if (duration == null || Number.isNaN(duration) || duration <= 0) {
    errors.push('Please enter a duration greater than zero.');
  }
  if (duration != null && duration > 1200) {
    errors.push('The duration looks too long — please check it.');
  }

  return { ok: errors.length === 0, errors };
}

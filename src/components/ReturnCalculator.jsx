import { useState } from 'react';
import {
  simpleReturn,
  compoundReturn,
  toMonthlyTerms,
  validateCalculatorInputs,
  formatINR,
} from '../../lib/ratings/returnCalculator.js';

/**
 * Interactive illustrative return calculator.
 * All maths is local and deterministic (lib/ratings/returnCalculator.js).
 * It never presents advertised returns as predicted or guaranteed outcomes.
 */
export default function ReturnCalculator({ prefill }) {
  const [principal, setPrincipal] = useState(prefill.principal != null ? String(prefill.principal) : '');
  const [ratePct, setRatePct] = useState(prefill.ratePct != null ? String(prefill.ratePct) : '');
  const [ratePeriod, setRatePeriod] = useState(prefill.ratePeriod || 'monthly');
  const [duration, setDuration] = useState('12');
  const [durationUnit, setDurationUnit] = useState('months');
  const [method, setMethod] = useState('compound');

  const numbers = {
    principal: parseFloat(principal),
    ratePct: parseFloat(ratePct),
    duration: parseFloat(duration),
  };

  const { ok, errors } = validateCalculatorInputs(numbers);

  let terms = null;
  let simple = null;
  let compound = null;
  let firstPeriodProfit = null;
  if (ok) {
    terms = toMonthlyTerms({
      duration: numbers.duration,
      durationUnit,
      ratePeriod,
      ratePct: numbers.ratePct,
    });
    simple = simpleReturn(numbers.principal, terms.monthlyRate, terms.periods);
    compound = compoundReturn(numbers.principal, terms.monthlyRate, terms.periods);
    firstPeriodProfit = Math.round((numbers.principal * (terms.monthlyRate / 100) + Number.EPSILON) * 100) / 100;
  }

  const difference = simple && compound ? compound.final - simple.final : null;

  return (
    <section className="card calculator" aria-label="Return calculator">
      <h2>Return calculator</h2>
      <p className="muted">
        Change the numbers to see what the advertised return would mean. The amount is pre-filled
        from the offer where we could read it.
      </p>

      <div className="calc-grid">
        <label className="calc-field">
          <span>Investment amount (₹)</span>
          <input
            type="text"
            inputMode="decimal"
            value={principal}
            onChange={(event) => setPrincipal(event.target.value)}
            placeholder="e.g. 10000"
          />
        </label>

        <label className="calc-field">
          <span>Promised return (%)</span>
          <input
            type="text"
            inputMode="decimal"
            value={ratePct}
            onChange={(event) => setRatePct(event.target.value)}
            placeholder="e.g. 10"
          />
        </label>

        <label className="calc-field">
          <span>Return period</span>
          <select value={ratePeriod} onChange={(event) => setRatePeriod(event.target.value)}>
            <option value="monthly">Per month</option>
            <option value="yearly">Per year</option>
          </select>
        </label>

        <label className="calc-field">
          <span>Duration</span>
          <input
            type="text"
            inputMode="decimal"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
            placeholder="e.g. 12"
          />
        </label>

        <label className="calc-field">
          <span>Duration unit</span>
          <select value={durationUnit} onChange={(event) => setDurationUnit(event.target.value)}>
            <option value="months">Months</option>
            <option value="years">Years</option>
          </select>
        </label>

        <div className="calc-field">
          <span>Calculation method</span>
          <div className="method-toggle" role="radiogroup" aria-label="Calculation method">
            <label>
              <input
                type="radio"
                name="calc-method"
                checked={method === 'simple'}
                onChange={() => setMethod('simple')}
              />
              Simple
            </label>
            <label>
              <input
                type="radio"
                name="calc-method"
                checked={method === 'compound'}
                onChange={() => setMethod('compound')}
              />
              Compound
            </label>
          </div>
        </div>
      </div>

      {errors.length > 0 && (
        <div className="calc-errors" role="alert">
          {errors.map((error) => (
            <p key={error}>{error}</p>
          ))}
        </div>
      )}

      {ok && simple && compound && (
        <div className="calc-results">
          <div className="calc-result-main">
            <span className="calc-result-label">Illustrative final amount ({method} method)</span>
            <span className="calc-result-value">
              {formatINR(method === 'simple' ? simple.final : compound.final)}
            </span>
            <span className="calc-result-sub">
              over {terms.periods} month{terms.periods === 1 ? '' : 's'} at{' '}
              {terms.monthlyRate.toFixed(2)}% per month
            </span>
          </div>

          <dl className="calc-rows">
            <div className="calc-row">
              <dt>Original investment</dt>
              <dd>{formatINR(numbers.principal)}</dd>
            </div>
            <div className="calc-row">
              <dt>Profit in the first month</dt>
              <dd>{formatINR(firstPeriodProfit)}</dd>
            </div>
            <div className={`calc-row ${method === 'simple' ? 'is-selected' : ''}`}>
              <dt>Simple method — total profit</dt>
              <dd>{formatINR(simple.profit)}</dd>
            </div>
            <div className={`calc-row ${method === 'simple' ? 'is-selected' : ''}`}>
              <dt>Simple method — final amount</dt>
              <dd>{formatINR(simple.final)}</dd>
            </div>
            <div className={`calc-row ${method === 'compound' ? 'is-selected' : ''}`}>
              <dt>Compound method — total profit</dt>
              <dd>{formatINR(compound.profit)}</dd>
            </div>
            <div className={`calc-row ${method === 'compound' ? 'is-selected' : ''}`}>
              <dt>Compound method — final amount</dt>
              <dd>{formatINR(compound.final)}</dd>
            </div>
            <div className="calc-row calc-difference">
              <dt>Difference (compound minus simple)</dt>
              <dd>
                {difference >= 0 ? '+' : '−'} {formatINR(Math.abs(difference))}
                {difference >= 0 ? ' more with compounding' : ' less with compounding'}
              </dd>
            </div>
          </dl>
        </div>
      )}

      <p className="calc-disclaimer">
        These calculations show what the advertised return would mean mathematically. They do not
        mean you will actually receive this money.
      </p>
    </section>
  );
}

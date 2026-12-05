import { useEffect, useState } from 'react';
import { analyzeOffer } from '../services/analyzeOffer.js';
import { useHeadingFocus } from '../hooks.js';
import MrTigo from './MrTigo.jsx';

const STEPS = [
  'Reading the investment message',
  'Finding promised returns and payment requests',
  'Checking for suspicious language',
  'Preparing your safety report',
];

export default function AnalysingScreen({ payload, onDone, onPasteText, onGoHome }) {
  const headingRef = useHeadingFocus();
  const [current, setCurrent] = useState(0); // index of the active step
  const [error, setError] = useState(null);
  const [runId, setRunId] = useState(0);
  const [reduceMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );

  useEffect(() => {
    let cancelled = false;
    setError(null);

    const stepMs = reduceMotion ? 150 : 650;
    const interval = setInterval(() => {
      setCurrent((value) => (value >= STEPS.length ? value : value + 1));
    }, stepMs);

    analyzeOffer(payload)
      .then((result) => {
        if (cancelled) return;
        if (result.status === 'ok') {
          onDone(result.report);
        } else {
          setError(result.message);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Something went wrong while analysing. Please try again.');
      });

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runId, reduceMotion]);

  const stepsDone = current >= STEPS.length;

  return (
    <main className="container">
      <section className="card analysing">
        <MrTigo message="Let's look beyond the promises. I'm checking the details!" size="small" />

        <h1 ref={headingRef} tabIndex={-1} className="screen-title">
          Checking your offer…
        </h1>
        <p className="muted">This usually takes a few seconds.</p>

        <ol className="steps">
          {STEPS.map((label, index) => {
            const state = index < current ? 'done' : index === current ? 'active' : 'todo';
            return (
              <li key={label} className={`step step-${state}`}>
                <span className="step-dot" aria-hidden="true">
                  {state === 'done' ? (
                    '✓'
                  ) : state === 'active' ? (
                    <span className="spinner" />
                  ) : (
                    index + 1
                  )}
                </span>
                <span className="step-label">
                  {label}
                  {state === 'active' ? '…' : ''}
                </span>
              </li>
            );
          })}
        </ol>

        {error ? (
          <div className="analysis-error" role="alert">
            <p className="analysis-error-title">We could not analyse this offer</p>
            <p>{error}</p>
            <div className="row gap">
              <button type="button" className="btn btn-primary" onClick={() => setRunId((id) => id + 1)}>
                Try again
              </button>
              {payload.image && (
                <button type="button" className="btn btn-secondary" onClick={onPasteText}>
                  Paste the message text instead
                </button>
              )}
              <button type="button" className="btn btn-ghost" onClick={onGoHome}>
                Back to home
              </button>
            </div>
          </div>
        ) : (
          !stepsDone && (
            <p className="visually-hidden" role="status" aria-live="polite">
              Step {current + 1} of {STEPS.length}
            </p>
          )
        )}

        {!error && stepsDone && (
          <p className="still-checking">
            <span className="spinner" aria-hidden="true" /> The AI is still reading the offer — this
            can take up to a minute.
          </p>
        )}
      </section>
    </main>
  );
}

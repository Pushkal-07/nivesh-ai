import { useEffect, useRef, useState } from 'react';
import { Pause, SearchCheck, HeartHandshake, X, Copy, Check, ExternalLink } from 'lucide-react';
import { shareReport, copyText } from '../../lib/share.js';

const STEPS = [
  {
    id: 'pause',
    icon: Pause,
    title: 'PAUSE',
    body: 'Do not transfer money just because someone has given you a deadline. Real opportunities do not disappear in minutes, and no genuine investment demands an instant decision.',
  },
  {
    id: 'verify',
    icon: SearchCheck,
    title: 'VERIFY',
    body: 'Check the organisation, the promised returns and the payment details independently — using official websites, not links or numbers sent by the person.',
  },
  {
    id: 'ask',
    icon: HeartHandshake,
    title: 'ASK SOMEONE YOU TRUST',
    body: 'Share this report with a family member or a friend before you decide. A second opinion helps more than a deadline.',
  },
];

/**
 * The Pause and Verify three-step panel. Calm by design: no countdowns, no
 * flashing, and it never blocks the report — closing it returns to the report.
 */
export default function PauseVerifyModal({ open, onClose, report }) {
  const [step, setStep] = useState(0);
  const [copied, setCopied] = useState(false);
  const [shareState, setShareState] = useState(null);
  const modalRef = useRef(null);

  useEffect(() => {
    if (open) {
      setStep(0);
      setCopied(false);
      setShareState(null);
      modalRef.current?.focus();
      const onKey = (event) => {
        if (event.key === 'Escape') onClose();
      };
      window.addEventListener('keydown', onKey);
      return () => window.removeEventListener('keydown', onKey);
    }
  }, [open, onClose]);

  if (!open) return null;

  const current = STEPS[step];
  const Icon = current.icon;

  async function handleShare() {
    if (!report) return;
    const result = await shareReport(report);
    setShareState(
      result.ok
        ? result.method === 'share'
          ? 'Report shared.'
          : 'Report copied — paste it to someone you trust.'
        : 'Copying did not work on this device. Please take a screenshot of the report instead.',
    );
  }

  async function handleCopyPayment() {
    if (!report?.pressure?.paymentRequest) return;
    const ok = await copyText(report.pressure.paymentRequest);
    setCopied(ok);
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-verify-title"
        ref={modalRef}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>

        <p className="modal-kicker">PAUSE. TAKE A MOMENT.</p>
        <h2 id="pause-verify-title" className="modal-title">
          Step {step + 1} of 3 — {current.title}
        </h2>

        <div className="modal-icon" aria-hidden="true">
          <Icon size={30} />
        </div>

        <p className="modal-body">{current.body}</p>

        {current.id === 'verify' && (
          <div className="modal-extra">
            {report?.pressure?.paymentRequest ? (
              <div className="payment-copy">
                <p className="payment-copy-label">Payment details from the offer:</p>
                <p className="payment-copy-value">{report.pressure.paymentRequest}</p>
                <button type="button" className="btn btn-secondary small" onClick={handleCopyPayment}>
                  {copied ? <Check size={16} /> : <Copy size={16} />}
                  {copied ? 'Copied' : 'Copy details'}
                </button>
              </div>
            ) : null}
            <p className="modal-note">
              Open the official verification pages yourself — never through a link sent by the offer.
            </p>
            <a
              className="btn btn-secondary small"
              href="https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes"
              target="_blank"
              rel="noreferrer"
            >
              <ExternalLink size={16} /> SEBI registered entities
            </a>
          </div>
        )}

        {current.id === 'ask' && (
          <div className="modal-extra">
            <button type="button" className="btn btn-primary" onClick={handleShare}>
              Share with someone I trust
            </button>
            {shareState && <p className="modal-note">{shareState}</p>}
          </div>
        )}

        <div className="modal-nav">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={() => setStep(step - 1)}>
              Back
            </button>
          )}
          {step < STEPS.length - 1 ? (
            <button type="button" className="btn btn-primary" onClick={() => setStep(step + 1)}>
              Next step
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Back to my report
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

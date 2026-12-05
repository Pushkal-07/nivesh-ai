import { useState } from 'react';
import {
  Pause,
  Share2,
  PhoneCall,
  ExternalLink,
  Landmark,
  ShieldCheck,
  HeartHandshake,
  Siren,
} from 'lucide-react';
import MrTigo from './MrTigo.jsx';
import PauseVerifyModal from './PauseVerifyModal.jsx';
import WebsiteCheck from './WebsiteCheck.jsx';
import { useHeadingFocus } from '../hooks.js';
import { shareReport } from '../../lib/share.js';

const SEBI_LINKS = [
  { label: 'SEBI registered entities and intermediaries', href: 'https://www.sebi.gov.in/sebiweb/other/OtherAction.do?doRecognised=yes' },
  { label: 'SEBI investor support and resources', href: 'https://investor.sebi.gov.in/Investor-support.html' },
];

const PAYMENT_LINKS = [
  { label: 'SEBI UPI verification', href: 'https://www.sebi.gov.in/upi-verification.html' },
  { label: 'SEBI QR code verification', href: 'https://www.sebi.gov.in/qr-verification.html' },
  { label: 'SEBI bank account verification', href: 'https://www.sebi.gov.in/account-verification.html' },
];

const EMERGENCY_LINKS = [
  { label: 'National cyber financial fraud helpline — call 1930', href: 'tel:1930' },
  { label: 'Report online at cybercrime.gov.in', href: 'https://cybercrime.gov.in/' },
  { label: 'RBI Sachet — complaints about financial services', href: 'https://sachet.rbi.org.in/' },
];

const ALREADY_PAID_ACTIONS = [
  'Contact your bank or payment provider immediately through their official channels and ask them to stop or flag the transfer.',
  'Report the suspected fraud online at cybercrime.gov.in or at your local police station.',
  'Call India’s cyber financial fraud helpline 1930 as soon as possible — quick reporting matters.',
  'Preserve the messages, screenshots, transaction receipts and any payment IDs. Do not delete them.',
  'Never send additional money to anyone promising to recover your loss — that is another common scam.',
  'Never share your OTP, UPI PIN, passwords or card details with anyone, including people claiming to help.',
];

export default function HelpScreen({ report, onBack, onCheckOffer }) {
  const headingRef = useHeadingFocus();
  const [pauseOpen, setPauseOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState(null);

  async function handleShare() {
    if (!report) return;
    const result = await shareReport(report);
    setShareMessage(
      result.ok
        ? result.method === 'share'
          ? 'Report shared.'
          : 'Report copied — paste it to someone you trust.'
        : 'Copying did not work on this device. Please take a screenshot of the report instead.',
    );
  }

  return (
    <main className="container">
      <button type="button" className="btn btn-ghost back-link" onClick={onBack}>
        ← Back to home
      </button>

      <MrTigo message="Don't rush. You can take a moment to verify." size="medium" />

      <section className="card">
        <h1 ref={headingRef} tabIndex={-1} className="screen-title">
          Pressure Pause and Help
        </h1>
        <p>
          If someone is rushing you to invest, you can take all the time you need. This page helps
          you pause, verify, share and — if money has already gone — know exactly what to do next.
        </p>
      </section>

      <section className="card">
        <h2>
          <Pause size={20} /> Pause and Verify
        </h2>
        <p>
          Three calm steps before you decide: <strong>pause</strong>, <strong>verify</strong>, and{' '}
          <strong>ask someone you trust</strong>. There is no countdown and no hurry.
        </p>
        <button type="button" className="btn btn-primary" onClick={() => setPauseOpen(true)}>
          <Pause size={18} /> Open Pause and Verify
        </button>
      </section>

      <section className="card">
        <h2>
          <Share2 size={20} /> Share with someone I trust
        </h2>
        {report ? (
          <>
            <p>
              Send a plain-language summary of this report to a family member or friend before you
              decide. We never access your contacts or send anything automatically.
            </p>
            <button type="button" className="btn btn-primary" onClick={handleShare}>
              <Share2 size={18} /> Share with someone I trust
            </button>
            {shareMessage && <p className="hint">{shareMessage}</p>}
          </>
        ) : (
          <p>
            Check an offer first, then you can share its report here.{' '}
            <button type="button" className="btn btn-secondary small" onClick={onCheckOffer}>
              Check an offer
            </button>
          </p>
        )}
      </section>

      <section className="card">
        <MrTigo message="Don't blame yourself. Let's focus on what you can do next." size="small" />
        <h2>
          <Siren size={20} /> I’ve already transferred money
        </h2>
        <p>
          Do not blame yourself — these tricks are designed to fool people. Focus on what you can do
          next.
        </p>
        <ol className="actions">
          {ALREADY_PAID_ACTIONS.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
        <div className="help-links">
          {EMERGENCY_LINKS.map((link) => (
            <a key={link.href} className="btn btn-secondary small" href={link.href} target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> {link.label}
            </a>
          ))}
        </div>
        <p className="note">
          We cannot promise that money can be recovered. Quick reporting and preserving evidence
          give you the best chance.
        </p>
      </section>

      <section className="card">
        <h2>
          <Landmark size={20} /> Official verification
        </h2>
        <p>
          Always check through these official pages yourself. If a page asks you to complete a
          CAPTCHA or does not open, the check must be completed by you — we will never show you a
          fake “verified” result.
        </p>

        <p className="verify-title">SEBI registration</p>
        <div className="help-links">
          {SEBI_LINKS.map((link) => (
            <a key={link.href} className="btn btn-secondary small" href={link.href} target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> {link.label}
            </a>
          ))}
        </div>

        <p className="verify-title">Payment verification</p>
        <div className="help-links">
          {PAYMENT_LINKS.map((link) => (
            <a key={link.href} className="btn btn-secondary small" href={link.href} target="_blank" rel="noreferrer">
              <ExternalLink size={16} /> {link.label}
            </a>
          ))}
        </div>

        <p className="verify-title">Website address check</p>
        <WebsiteCheck />

        <p className="verify-title">Organisation check</p>
        <p className="muted">
          Compare the organisation’s name, registration claim, website and payment details. A
          registration number copied from a real company does not prove that the person contacting
          you represents that company. Your report’s “Company verification” section shows what
          could and could not be checked.
        </p>
      </section>

      <div className="row gap actions-row">
        <button type="button" className="btn btn-primary" onClick={onCheckOffer}>
          <ShieldCheck size={18} /> Check an offer
        </button>
        <button type="button" className="btn btn-secondary" onClick={onBack}>
          Back to home
        </button>
      </div>

      <PauseVerifyModal open={pauseOpen} onClose={() => setPauseOpen(false)} report={report} />
    </main>
  );
}

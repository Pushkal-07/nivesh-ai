import { ClipboardPaste, ImageUp, ShieldCheck, PhoneCall } from 'lucide-react';
import { useHeadingFocus } from '../hooks.js';
import MrTigo from './MrTigo.jsx';

export default function HomeScreen({ onChoosePaste, onChooseImage, onTrySample, onOpenHelp }) {
  const headingRef = useHeadingFocus();

  return (
    <main className="container">
      <section className="card hero">
        <MrTigo message="Hey! Got an investment offer? Let's check it before you invest!" />

        <h1 ref={headingRef} tabIndex={-1} className="screen-title">
          Check before you invest.
        </h1>
        <p className="lead">
          Received an investment offer? Check for warning signs before you send money.
        </p>
        <p>
          Nivesh.ai helps you understand investment offers, identify suspicious claims and know
          what to verify.
        </p>

        <div className="option-grid">
          <button type="button" className="option-card" onClick={onChoosePaste}>
            <span className="option-icon" aria-hidden="true">
              <ClipboardPaste size={26} />
            </span>
            <span className="option-title">Paste a message</span>
            <span className="option-sub">Copy the text of the offer and check it.</span>
          </button>

          <button type="button" className="option-card" onClick={onChooseImage}>
            <span className="option-icon" aria-hidden="true">
              <ImageUp size={26} />
            </span>
            <span className="option-title">Upload a screenshot</span>
            <span className="option-sub">Choose a JPG or PNG image of the offer.</span>
          </button>
        </div>

        <button type="button" className="btn btn-ghost sample-cta" onClick={onTrySample}>
          Try a sample offer
        </button>

        <p className="reassure">Easy to use. No financial knowledge required.</p>

        <div className="hero-help">
          <button type="button" className="btn btn-secondary small" onClick={onOpenHelp}>
            <PhoneCall size={16} /> Pressure pause and help
          </button>
          <p className="hero-help-note">
            Already paid money to a suspicious offer?{' '}
            <button type="button" className="link-button" onClick={onOpenHelp}>
              See what to do now
            </button>
            .
          </p>
        </div>
      </section>
    </main>
  );
}

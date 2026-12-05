import { useState } from 'react';
import { Share2, Pause, PhoneCall, Check } from 'lucide-react';
import { useHeadingFocus } from '../hooks.js';
import ReturnCalculator from './ReturnCalculator.jsx';
import PauseVerifyModal from './PauseVerifyModal.jsx';
import MrTigo from './MrTigo.jsx';
import { shareReport } from '../../lib/share.js';

const CATEGORY_LABELS = {
  unrealistic_returns: 'Unrealistic profit promise',
  urgency: 'Pressure and urgency',
  payment_fees: 'Payment or fee request',
  secrecy_manipulation: 'Secrecy or manipulation',
  fake_trading_platform: 'Fake trading platform',
  ponzi_referral: 'Ponzi or referral scheme',
  identity_registration: 'Identity or registration claim',
  other: 'Other concern',
};

const SEVERITY_LABELS = { high: 'High', medium: 'Medium', low: 'Low' };

function Fact({ label, value }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      {value ? <dd>{value}</dd> : <dd className="not-provided">Not provided</dd>}
    </div>
  );
}

function SectionCard({ title, children }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function ReportScreen({ report, onCheckAnother, onGoHome, onOpenHelp }) {
  const headingRef = useHeadingFocus();
  const { headline, risk, realism, legitimacy, warnings, pressure, organisationCheck } = report;
  const [pauseOpen, setPauseOpen] = useState(false);
  const [shareMessage, setShareMessage] = useState(null);

  async function handleShare() {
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
    <main className="container report">
      {/* 1. Main safety message -------------------------------------- */}
      <section className={`banner banner-${headline.tone}`}>
        <p className="mode-chip">
          {report.mode === 'ai'
            ? 'AI analysis completed'
            : 'Basic analysis only — AI temporarily unavailable'}
        </p>
        <h1 ref={headingRef} tabIndex={-1} className="banner-title">
          {headline.title}
        </h1>
        <p className="banner-body">{headline.body}</p>
        {report.limitations.length > 0 && (
          <p className="banner-limit">
            <strong>Limits of this check:</strong> {report.limitations[0]}
          </p>
        )}
      </section>

      {/* Mr. Tigo's report note (warning message lives in the pressure card) */}
      {!pressure.detected && <MrTigo message="I found a few things you should know." size="small" />}

      {/* Pressure Pause — calm, prominent, never blocking ------------- */}
      {pressure.detected && (
        <section className="card pressure-card">
          <MrTigo message="Don't rush. You can take a moment to verify." size="small" />
          <h2 className="pressure-title">PAUSE. TAKE A MOMENT.</h2>
          <p className="pressure-body">
            Someone is pressuring you to transfer money quickly. You do not need to make this
            decision right now.
          </p>
          {pressure.triggers.length > 0 && (
            <div className="pressure-triggers">
              {pressure.triggers.map((trigger, index) => (
                <div className="pressure-trigger" key={`${trigger.exactQuote}-${index}`}>
                  <p className="phrase">“{trigger.exactQuote}”</p>
                  <p>{trigger.explanation}</p>
                </div>
              ))}
            </div>
          )}
          <button type="button" className="btn btn-gold" onClick={() => setPauseOpen(true)}>
            <Pause size={18} /> Pause and Verify
          </button>
        </section>
      )}

      {/* 2. What the offer says -------------------------------------- */}
      <SectionCard title="What the offer says">
        {report.source === 'image' && report.transcribedText && (
          <div className="transcription">
            <p className="transcription-label">Text we could read from the image</p>
            <p className="transcription-text">“{report.transcribedText}”</p>
          </div>
        )}
        <dl className="facts">
          {report.extractedRows.map(([label, value]) => (
            <Fact key={label} label={label} value={value} />
          ))}
        </dl>
        {report.missingInformation.length > 0 && (
          <div className="missing-box">
            <p className="missing-title">Important details the message does not tell</p>
            <ul>
              {report.missingInformation.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        )}
        {report.stageNote && <p className="note-line">{report.stageNote}</p>}
      </SectionCard>

      {/* 3. Investment risk ------------------------------------------ */}
      <SectionCard title="Investment risk">
        {risk.assessable ? (
          <>
            <div className="risk-head">
              <span className={`risk-chip risk-chip-${risk.levelNumber}`}>{risk.level}</span>
              <span className="risk-index" aria-label={`Risk index ${risk.index} out of 100`}>
                <span className="risk-index-bar">
                  <span className="risk-index-fill" style={{ width: `${risk.index}%` }} />
                </span>
                <span className="risk-index-value">{risk.index}/100</span>
              </span>
            </div>
            <p>{risk.plainExplanation}</p>
            <p className="confidence">
              How confident we are: <strong>{risk.confidence}</strong>
            </p>
            <p className="heuristic-note">
              This is a heuristic assessment to help you think — it is not a probability of losing
              money.
            </p>
            {risk.missingFactors.length > 0 && (
              <p className="missing-note">What we still need to know: {risk.missingFactors.join('; ')}.</p>
            )}
          </>
        ) : (
          <div className="risk-unknown">
            <p className="risk-unknown-title">{risk.reason}</p>
            <p>{risk.detail}</p>
            {risk.missingFactors.length > 0 && (
              <p className="missing-note">What would help: {risk.missingFactors.join('; ')}.</p>
            )}
          </div>
        )}
      </SectionCard>

      {/* 4. Promised return ------------------------------------------ */}
      <SectionCard title="Promised return">
        <p
          className={`assess assess-${realism.levelNumber <= 2 ? 'danger' : realism.levelNumber === 3 ? 'warn' : 'neutral'}`}
        >
          {realism.title}
        </p>
        <p>{realism.plainExplanation}</p>
        <p className="note-line">{realism.detail}</p>
      </SectionCard>

      {/* 5. Company verification ------------------------------------- */}
      <SectionCard title="Company verification">
        <span className={`status-chip status-${legitimacy.status.replace(/\s+/g, '-').toLowerCase()}`}>
          {legitimacy.status}
        </span>
        <p>{legitimacy.explanation}</p>

        <div className="org-check">
          <p className="verify-title">Organisation check</p>
          <dl className="facts">
            <Fact label="Organisation name" value={organisationCheck.provider} />
            <Fact label="Registration claim" value={organisationCheck.claim} />
          </dl>
          <p className={`org-note org-${organisationCheck.match}`}>{organisationCheck.note}</p>
        </div>

        <div className="verify-columns">
          <div>
            <p className="verify-title">What we checked</p>
            <ul>
              {legitimacy.checked.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="verify-title">What we could not check</p>
            <ul>
              {legitimacy.notChecked.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </SectionCard>

      {/* 6. Warning signs -------------------------------------------- */}
      <SectionCard title="Warning signs">
        {warnings.length === 0 ? (
          <p>
            We did not find specific suspicious phrases. That does not prove the offer is genuine —
            some scams use ordinary words. If anything feels unclear, ask someone you trust before
            paying.
          </p>
        ) : (
          <>
            <p className="muted">
              These are indicators, not proof of fraud. Each one deserves a careful look.
            </p>
            <ul className="indicator-list">
              {warnings.map((warning, index) => (
                <li
                  key={`${warning.exactQuote}-${index}`}
                  className={`indicator sev-${warning.severity}`}
                >
                  <p className="indicator-head">
                    {warning.exactQuote ? (
                      <span className="phrase">“{warning.exactQuote}”</span>
                    ) : (
                      <span className="phrase phrase-empty">Exact wording could not be confirmed</span>
                    )}
                    <span className={`severity-chip sev-${warning.severity}`}>
                      {SEVERITY_LABELS[warning.severity]}
                    </span>
                  </p>
                  <p className="indicator-cat">
                    {CATEGORY_LABELS[warning.category] || CATEGORY_LABELS.other}
                  </p>
                  <p className="indicator-why">{warning.explanation}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </SectionCard>

      {/* 7. Return calculator ---------------------------------------- */}
      <ReturnCalculator prefill={report.calculator} />

      {/* 8. What should you do now? ---------------------------------- */}
      <SectionCard title="What should you do now?">
        <ol className="actions">
          {report.recommendedActions.map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ol>
      </SectionCard>

      <p className="disclaimer">
        This is a preliminary screening based only on what you submitted. It is not financial advice,
        and it does not prove that this offer is safe or a scam.
      </p>

      <div className="row gap actions-row">
        <button type="button" className="btn btn-primary" onClick={onCheckAnother}>
          Check another offer
        </button>
        <button type="button" className="btn btn-secondary" onClick={handleShare}>
          {shareMessage && shareMessage.includes('copied') ? <Check size={18} /> : <Share2 size={18} />}
          Share with someone I trust
        </button>
        <button type="button" className="btn btn-secondary" onClick={onOpenHelp}>
          <PhoneCall size={18} /> Help and official links
        </button>
        <button type="button" className="btn btn-ghost" onClick={onGoHome}>
          Back to home
        </button>
      </div>
      {shareMessage && <p className="hint">{shareMessage}</p>}

      <PauseVerifyModal open={pauseOpen} onClose={() => setPauseOpen(false)} report={report} />
    </main>
  );
}

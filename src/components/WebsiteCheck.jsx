import { useState } from 'react';
import { Globe, AlertTriangle, CheckCircle, ExternalLink } from 'lucide-react';

/**
 * Basic website address check. Server-side, safety-limited (see
 * lib/website/checkWebsite.js). Never claims malware scanning or
 * authentication.
 */
export default function WebsiteCheck() {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  async function handleCheck(event) {
    event.preventDefault();
    if (!url.trim()) {
      setError('Please enter a website address to check.');
      return;
    }
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const response = await fetch('/api/check-website', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload?.ok) {
        setError(payload?.error?.message || 'The website check could not be completed.');
      } else {
        setResult(payload.result);
      }
    } catch {
      setError('The website check could not be completed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="website-check">
      <form onSubmit={handleCheck} className="website-form">
        <label htmlFor="website-url">Investment website address</label>
        <div className="row gap">
          <input
            id="website-url"
            type="text"
            inputMode="url"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            placeholder="e.g. https://example.com"
          />
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? 'Checking…' : 'Check address'}
          </button>
        </div>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {result && (
        <div className="website-result">
          <p className="website-result-url">
            <Globe size={18} /> {result.url}
          </p>

          {result.warnings.length === 0 ? (
            <p className="website-ok">
              <CheckCircle size={18} /> We found no basic warning signs in this address. That does
              not prove the website is genuine — please still be careful.
            </p>
          ) : (
            <div className="website-warnings">
              <p className="website-warnings-title">
                <AlertTriangle size={18} /> Things to be careful about:
              </p>
              <ul>
                {result.warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </div>
          )}

          {result.title && (
            <p className="website-title">
              Page title we could read: <strong>{result.title}</strong>
            </p>
          )}
          {result.note && <p className="website-note">{result.note}</p>}
          <p className="website-scope">{result.scope}</p>
          <a className="website-official" href={result.url} target="_blank" rel="noreferrer">
            <ExternalLink size={16} /> Open the address yourself (at your own risk)
          </a>
        </div>
      )}
    </div>
  );
}

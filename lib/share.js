/**
 * Trusted-person sharing.
 *
 * Builds a plain-text summary of the report (no technical JSON) and either
 * hands it to the browser's native share sheet or copies it to the clipboard.
 * Long number sequences (account numbers, UPI handles, card-like digits) are
 * masked — we never know what is personal or sensitive.
 */

export function maskSensitive(text) {
  if (!text) return '';
  return String(text).replace(/\d[\d\s\-().]{4,}\d/g, (match) => 'X'.repeat(Math.min(match.length, 10)));
}

function ratingLines(report) {
  const risk = report.risk.assessable ? `${report.risk.level} (heuristic index ${report.risk.index}/100)` : 'Cannot be assessed — not enough information';
  return [
    `Investment risk: ${risk}`,
    `Promised return: ${report.realism.title}`,
    `Company verification: ${report.legitimacy.status}`,
  ];
}

export function buildShareText(report) {
  const lines = [];
  lines.push('Nivesh.ai — Investment Safety Report');
  lines.push('');
  lines.push(`Main finding: ${report.headline.title}`);
  lines.push(report.headline.body);
  lines.push('');
  lines.push('The three ratings:');
  ratingLines(report).forEach((line) => lines.push(`• ${line}`));
  lines.push('');
  if (report.warnings.length > 0) {
    lines.push('Warning signs:');
    report.warnings.forEach((warning) => {
      const quote = warning.exactQuote ? `“${maskSensitive(warning.exactQuote)}”` : '(wording could not be confirmed)';
      lines.push(`• ${quote} — ${maskSensitive(warning.explanation)}`);
    });
    lines.push('');
  }
  if (report.missingInformation.length > 0) {
    lines.push('Missing information:');
    report.missingInformation.forEach((item) => lines.push(`• ${maskSensitive(item)}`));
    lines.push('');
  }
  lines.push('What to do next:');
  report.recommendedActions.forEach((action, index) => lines.push(`${index + 1}. ${maskSensitive(action)}`));
  lines.push('');
  lines.push('This is a preliminary screening, not financial advice.');

  return lines.join('\n');
}

/**
 * Share the report. Uses the native share sheet when available, otherwise
 * copies to the clipboard. Returns what happened so the UI can give feedback.
 */
export async function shareReport(report) {
  const text = buildShareText(report);
  const title = 'Nivesh.ai — Investment Safety Report';

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text });
      return { ok: true, method: 'share' };
    } catch (error) {
      // User cancelled the share sheet — not an error worth reporting.
      if (error && error.name === 'AbortError') return { ok: false, method: 'share', cancelled: true };
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return { ok: true, method: 'copy' };
    } catch {
      return { ok: false, method: 'copy' };
    }
  }

  return { ok: false, method: 'none' };
}

/** Copy an arbitrary string, with a fallback for older browsers. */
export async function copyText(text) {
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through */
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'absolute';
    area.style.left = '-9999px';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

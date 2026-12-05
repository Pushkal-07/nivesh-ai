/**
 * Basic website warning checks.
 *
 * This is deliberately NOT a malware scanner or an authentication service.
 * It applies a small set of transparent heuristics to the address itself and,
 * when possible, fetches the page (server-side, with strict safety limits) to
 * report the title it finds.
 *
 * SSRF protections:
 *  - only http/https URLs
 *  - localhost, loopback, private and link-local IP ranges are blocked
 *  - redirects are validated hop by hop and limited to 3
 *  - 8 second timeout, 512 KB response cap
 *  - pages are treated as plain text only — nothing is ever executed
 */

const BLOCKED_TLDS = [
  '.xyz', '.top', '.club', '.click', '.loan', '.win', '.bid', '.stream',
  '.gq', '.tk', '.ml', '.cf', '.ga', '.work', '.date', '.racing', '.review',
  '.country', '.download', '.faith', '.party', '.science', '.trade',
];

const MAX_URL_LENGTH = 300;
const MAX_RESPONSE_BYTES = 512 * 1024;
const MAX_REDIRECTS = 3;
const FETCH_TIMEOUT_MS = 8000;

export class WebsiteCheckError extends Error {
  constructor(message) {
    super(message);
    this.name = 'WebsiteCheckError';
  }
}

function isPrivateHostname(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  if (host === 'localhost' || host === '0.0.0.0' || host === '::1' || host === '::') return true;

  // IPv4
  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = ipv4.slice(1).map(Number);
    if ([a, b].some((part) => part > 255)) return true;
    if (a === 0 || a === 10 || a === 127 || a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // carrier-grade NAT
    return false;
  }

  // IPv6 unique-local / link-local
  if (/^f[cd]/.test(host) || /^fe[89ab]/.test(host)) return true;

  return false;
}

/** Address-only heuristics. Returns { url, secure, warnings }. */
export function analyzeUrl(rawUrl) {
  const warnings = [];
  let url;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new WebsiteCheckError('That does not look like a valid website address.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new WebsiteCheckError('Only website addresses starting with http:// or https:// can be checked.');
  }

  if (rawUrl.trim().length > MAX_URL_LENGTH) {
    warnings.push('The address is unusually long.');
  }

  if (url.protocol !== 'https:') {
    warnings.push('The address does not use a secure (https) connection.');
  }

  const hostname = url.hostname.toLowerCase();

  if (isPrivateHostname(hostname)) {
    throw new WebsiteCheckError('This address points to a private or local network and cannot be checked.');
  }

  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(hostname)) {
    warnings.push('The address uses numbers (an IP address) instead of a normal website name.');
  }

  const labels = hostname.split('.');
  if (labels.length >= 5) {
    warnings.push('The address has many sub-sections, which fake websites sometimes use.');
  }

  const tld = `.${labels[labels.length - 1]}`;
  if (BLOCKED_TLDS.includes(tld)) {
    warnings.push(`The address ending “${tld}” is commonly used by fake or temporary websites.`);
  }

  if (/@/.test(url.username) || url.pathname.includes('@')) {
    warnings.push('The address contains an “@”, which is sometimes used to hide the real destination.');
  }

  if ((url.pathname.match(/\?/g) || []).length > 1 || (url.search + url.pathname).includes('..')) {
    warnings.push('The address contains unusual characters or paths.');
  }

  // Brand lookalikes: mentions SEBI / RBI but is not the official domain.
  if (/sebi/.test(hostname) && hostname !== 'sebi.gov.in' && !hostname.endsWith('.sebi.gov.in')) {
    warnings.push('The address mentions “SEBI” but is not the official sebi.gov.in website.');
  }
  if (/\brbi\b/.test(hostname) && hostname !== 'rbi.org.in' && !hostname.endsWith('.rbi.org.in')) {
    warnings.push('The address mentions “RBI” but is not the official rbi.org.in website.');
  }

  // Common lookalike spellings of official domains.
  const official = ['sebi.gov.in', 'rbi.org.in', 'nsdl.co.in', 'cdslindia.com'];
  for (const name of official) {
    const label = name.split('.')[0];
    const fuzzy = new RegExp(`^${label}[-\\.]|^${label}(gov|rbi|bank|verify|support|login)`, 'i');
    if (fuzzy.test(hostname) && !hostname.endsWith(name)) {
      warnings.push(`The address looks similar to “${name}” but is not that official website.`);
      break;
    }
  }

  return { url: url.href, secure: url.protocol === 'https:', hostname, warnings };
}

async function fetchLimited(url, redirectCount = 0) {
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: { 'User-Agent': 'Nivesh-ai-basic-check/1.0', Accept: 'text/html' },
  });

  if (response.status >= 300 && response.status < 400) {
    const location = response.headers.get('location');
    if (!location) return { response: null, redirect: null, blocked: false };
    if (redirectCount >= MAX_REDIRECTS) {
      return { response: null, redirect: null, blocked: false, tooManyRedirects: true };
    }
    const next = new URL(location, url);
    const nextAnalysis = analyzeUrl(next.href); // throws if private/invalid
    const result = await fetchLimited(nextAnalysis.url, redirectCount + 1);
    return { ...result, redirect: nextAnalysis.url };
  }

  if (!response.ok) {
    return { response: null, redirect: null, blocked: false, httpError: response.status };
  }

  const reader = response.body.getReader();
  const chunks = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    if (received > MAX_RESPONSE_BYTES) {
      await reader.cancel().catch(() => {});
      break;
    }
    chunks.push(value);
  }
  const html = Buffer.concat(chunks).toString('utf8');
  return { response: { html }, redirect: null, blocked: false };
}

function extractTitle(html) {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (!match) return null;
  return match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || null;
}

/**
 * Full check. Never throws for content problems — returns a result object.
 */
export async function checkWebsite(rawUrl) {
  const { url, secure, hostname, warnings } = analyzeUrl(rawUrl);

  let title = null;
  let fetched = false;
  let note = null;

  try {
    const result = await fetchLimited(url);
    if (result.tooManyRedirects) {
      warnings.push('The address redirected too many times.');
    } else if (result.redirect) {
      warnings.push(`The address redirected to ${result.redirect}.`);
    }
    if (result.httpError) {
      note = `We could not open the page (the server answered with an error). That does not prove it is fake, but be careful.`;
    } else if (result.response) {
      fetched = true;
      title = extractTitle(result.response.html);
    }
  } catch (error) {
    if (error instanceof WebsiteCheckError) throw error;
    note = 'We could not open this address right now. That does not prove it is fake, but be careful.';
  }

  return {
    ok: true,
    result: {
      url,
      hostname,
      secure,
      title,
      fetched,
      warnings,
      note,
      scope:
        'This is a basic check of the address only. It is not malware scanning and it does not prove the website is genuine.',
    },
  };
}

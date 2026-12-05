# Nivesh.ai — Complete Prototype (Stages 1–3 + Final Build)

Nivesh.ai is an investment safety assistant that helps ordinary people —
elderly parents, first-time smartphone users, students — check suspicious
investment offers **before** transferring money.

You paste the offer or upload a screenshot. **Mr. Tigo** the tiger and the
Gemini AI read it, the app explains what it says in plain English, and shows
three separate ratings, warning signs, a return calculator, a calm
pressure-pause flow, trusted-person sharing and honest next-step guidance.

> **Design principle:** a person with no financial or technical knowledge must
> be able to use this app and understand its results without help.

---

## Feature summary

**Analysis**
- Paste WhatsApp / Telegram / Instagram / SMS messages, or upload a JPG/PNG
  screenshot (3 MB limit, preview, replace/remove).
- Real screenshot reading via Gemini (transcription shown; unreadable parts
  reported, never guessed).
- Contextual detection of: guaranteed returns, unusually high promises,
  urgent payment demands, fake trading groups, withdrawal-fee traps,
  referral/Ponzi patterns, impersonation and registration claims, secrecy and
  manipulation.
- Exact suspicious phrases quoted with plain-English explanations.
- Honest fallback: if the AI is unavailable for a text offer, the local
  rule-based analysis is used and the report says
  **“Basic analysis only — AI temporarily unavailable.”** Screenshots that
  cannot be read are reported as such — never faked.

**Three separate ratings** (deterministic JavaScript in `lib/ratings/` — the
AI never assigns scores)
1. **Investment risk** — weighted 0–100 heuristic index, six levels
   (Low → Very High). Unknown underlying investment → *“Cannot assess
   investment risk — not enough information.”* Never a low rating just
   because data is missing; always labelled as a heuristic, not a probability.
2. **Expected return realism** — five levels (Very weak support →
   Well-supported claim). No invented benchmarks or probabilities.
3. **Offer legitimacy** — Verified details / Partially verified / Unverified /
   Conflicting information / Warning signs detected. No live registry exists,
   so the app always shows *“We have not independently verified this company’s
   registration.”* plus an organisation name-vs-claim check.

**Return calculator** — simple and compound, monthly or annual rates, any
duration, first-period profit, totals, final amounts and the difference
between methods, with the required “not guaranteed earnings” disclaimer.

**Pressure Pause Mode** — when strong pressure tactics are detected, a calm
amber card says **“PAUSE. TAKE A MOMENT.”** with the exact phrases and a
**Pause and Verify** button opening three steps: PAUSE → VERIFY → ASK SOMEONE
YOU TRUST. No countdowns, no flashing; the report is never blocked.

**Trusted-person sharing** — “Share with someone I trust” uses the browser’s
native share sheet, or copies a plain-language report (ratings, warnings,
missing information, actions). Long number sequences are masked. No contacts
are accessed and nothing is sent automatically.

**Already-paid help** — a calm, non-judgemental section with the seven
actions (bank, 1930 helpline, cybercrime.gov.in, preserve evidence, no
recovery-fee payments, never share OTPs) and links to cybercrime.gov.in,
helpline 1930 and RBI Sachet.

**Official verification** — direct links to SEBI registration pages and SEBI
payment-verification pages, plus a **basic website address check**
(server-side, SSRF-safe) that flags lookalike domains, insecure connections,
suspicious endings and IP-literal addresses — always with the note that it is
not malware scanning or authentication.

**Mr. Tigo** — the tiger mascot (artwork in `public/mr-tigo.png`) appears on
the homepage, analysis screen, report, pressure warning and already-paid
guidance with short dismissible speech bubbles.

---

## Environment variables (server-side only)

| Variable | Purpose | Default |
|---|---|---|
| `GEMINI_API_KEY` | Gemini API key — never in the browser, never `VITE_`-prefixed | — (required for AI features) |
| `GEMINI_MODEL` | Model name (text + image + structured JSON) | `gemini-3.8-flash` |

```bash
cp .env.example .env.local   # then paste your real key
```

`.env.local` is gitignored. Without a key the app still works in basic mode.

---

## Running locally

**Node.js 18+** and npm.

```bash
npm install
npm run dev          # http://localhost:5173 — AI + website check included
```

The Vite dev server mounts the **same handlers** used by the Vercel functions,
so `/api/analyze` and `/api/check-website` work locally without Vercel.

```bash
npm run build        # static site in dist/
npm run preview      # serves the build on http://localhost:4173
```

---

## Deploying on Vercel

1. Push to GitHub, import into Vercel (framework **Vite**, build `npm run
   build`, output `dist`). No `vercel.json` needed — `api/analyze.js` and
   `api/check-website.js` are detected and served at `/api/analyze` and
   `/api/check-website`.
2. Add `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`) under **Settings →
   Environment Variables** for Production and Preview.
3. Deploy. The frontend calls both endpoints relatively, so they work on any
   Vercel domain.

Optional local serverless testing:

```bash
npm i -g vercel
vercel link
vercel env pull .env.local
vercel dev
```

---

## Tests

```bash
npm test               # = test:samples + test:ratings + test:features (no network)
npm run test:samples   # Stage 1 analyser vs the three sample offers
npm run test:ratings   # risk index, realism, legitimacy, calculator, AI validator
npm run test:features  # pressure, sharing/masking, organisation check, URL safety
npm run test:e2e       # full click-through in headless Chromium (dev server must run)
```

`test:e2e` covers all three samples, the report sections, calculator numbers,
image upload/validation, the help screen, the Pause and Verify steps, the
website check (private address refused, SEBI lookalike flagged), pressure
card, sharing feedback, and mobile layout. It auto-detects whether a Gemini
key is configured and exercises the real AI path when one is present.
Screenshots are written to `test-shots/`.

---

## Project structure

```
api/
├── analyze.js           # Vercel function: POST /api/analyze (Gemini)
└── check-website.js     # Vercel function: POST /api/check-website
lib/
├── gemini/              # server-side AI layer (never imported by the UI)
│   ├── analyze.js       #   runs the Gemini request (Vercel + Vite)
│   ├── handler.js       #   framework-agnostic /api/analyze handler
│   ├── http.js          #   body limits, type checks, JSON helpers
│   ├── prompt.js        #   system instruction, prompts, response schema
│   ├── validate.js      #   validates/normalises every AI response
│   └── errors.js        #   typed errors; raw model errors never reach the UI
├── ratings/             # deterministic rating engine (pure JS, no AI)
│   ├── riskRating.js    #   Rating 1: weighted 0–100 investment risk
│   ├── returnRealism.js #   Rating 2: return-claim support
│   ├── legitimacy.js    #   Rating 3: organisation verifiability
│   └── returnCalculator.js
├── website/
│   ├── checkWebsite.js  #   safe URL heuristics + limited fetch
│   └── handler.js       #   /api/check-website handler
├── pressure.js          # pressure-pause detection
└── share.js             # share text, masking, native share / clipboard
src/
├── analyser/            # Stage 1 rule engine + report assembly (UI-free)
├── components/          # Home, Submit, Analysing, Report, Help screens,
│                        # ReturnCalculator, PauseVerifyModal, WebsiteCheck, MrTigo
├── services/analyzeOffer.js
├── data/samples.js
├── App.jsx              # screen state machine
├── hooks.js
└── styles.css           # navy / gold / cream identity, mobile-first
public/
└── mr-tigo.png          # the tiger mascot artwork
scripts/                 # test:samples, test:ratings, test:features, e2e
```

---

## Safety and privacy

- Gemini runs **server-side only**; the key is never in the frontend, never
  `VITE_`-prefixed, never committed.
- Submissions are **not stored** and **not logged**; content is sent to the AI
  service only to produce the analysis, and the UI says so beforehand.
- Uploaded content is treated as **untrusted data**.
- Website checks block localhost/private IP ranges, validate redirects, use
  an 8-second timeout and a 512 KB response cap, and never execute remote
  content.
- The app never asks for OTPs, UPI PINs, passwords or seed phrases, and never
  shows a fake “verified” result.
- Everything is educational: **preliminary screening, not financial advice.**

## Known limitations (intentional, later stages)

- No live SEBI / official-registry lookup — legitimacy stays “not independently
  verified”; the verification links help the user check manually.
- Website checks are basic heuristics only — not malware scanning or
  authentication.
- Screenshot reading depends on Gemini and image quality.
- Ratings are heuristic screening aids, not official ratings or probabilities.
- No login, accounts, report history, Pressure Pause scheduling, trusted-person
  contacts integration, or bank-account verification.

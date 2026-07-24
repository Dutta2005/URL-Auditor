# URL Auditor

A small full-stack tool that audits any URL: fetches the page and reports
HTTP status, response time, title, meta description, H1 count, images
missing `alt` text, and an approximate word count.

- **Backend:** Node.js + Express (`/backend`)
- **Frontend:** React + Vite (`/frontend`)

**Github URL:** [https://github.com/Dutta2005/URL-Auditor](https://github.com/Dutta2005/URL-Auditor)

**Live app:** [https://url-auditor.vercel.app](https://url-auditor.vercel.app)

**Live API:** [https://url-auditor-backend.vercel.app/](https://url-auditor-backend.vercel.app)

**Demo:** [Demo Video](https://drive.google.com/file/d/156lbsR8-_raAvQ33e9n0lustYvaZvewY/view?usp=sharing)

---

## Project structure

```
audit-tool/
├── backend/
│   ├── api/
│   │   └── [...path].js      # Vercel catch-all function entrypoint
│   ├── server.js             # Express app, routes, error handling
│   ├── vercel.json           # Vercel function config
│   ├── package.json
│   └── src/
│       ├── audit.js          # fetch + HTML parsing (the audit logic)
│       ├── validateUrl.js    # URL validation / basic SSRF guard
│       ├── AuditError.js     # typed error used across the API
│       └── __tests__/        # test files
│           ├── audit.test.js
│           ├── fetchWithLimits.test.js
│           └── validateUrl.test.js
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── public/
    │   └── favicon.svg
    ├── src/
    │   ├── api.js            # fetch wrapper for the backend
    │   ├── App.jsx
    │   ├── index.css
    │   ├── main.jsx
    │   └── components/
    │       ├── ErrorPanel.jsx
    │       ├── ReportPanel.jsx
    │       ├── StatusDot.jsx
    │       └── UrlForm.jsx
    └── package.json
```

## Running locally

### 1. Backend

```bash
cd backend
npm install
npm run dev      # listens on http://localhost:3000
```

Requires **Node.js 18+** (uses the built-in `fetch`).

### 2. Frontend

```bash
cd frontend
npm install
cp .env.example .env   # points VITE_API_BASE_URL at the backend
npm run dev             # http://localhost:5173
```

## API

### `POST /api/audit`

**Request body**

```json
{ "url": "https://example.com" }
```

A bare domain like `"example.com"` is accepted and treated as `https://`.

**Success — `200 OK`**

```json
{
  "success": true,
  "report": {
    "requestedUrl": "https://example.com",
    "finalUrl": "https://example.com/",
    "status": 200,
    "responseTimeMs": 214,
    "contentType": "text/html; charset=utf-8",
    "title": "Example Domain",
    "metaDescription": null,
    "h1Count": 1,
    "images": { "total": 0, "missingAlt": 0 },
    "wordCount": 28
  }
}
```

**Failure — `4xx` / `5xx`**

```json
{
  "success": false,
  "error": {
    "code": "TIMEOUT",
    "message": "The page didn't respond within 10 seconds."
  }
}
```

| `code`           | HTTP status | Meaning                                                 |
| ---------------- | ----------- | ------------------------------------------------------- |
| `INVALID_URL`    | 400         | Missing or unparseable URL                              |
| `BLOCKED_HOST`   | 400         | Localhost / private network address                     |
| `TIMEOUT`        | 504         | No response within 10s                                  |
| `UNREACHABLE`    | 502         | DNS failure, connection refused, etc.                   |
| `NON_HTML`       | 415         | Response `Content-Type` isn't `text/html`               |
| `TOO_LARGE`      | 413         | Response body over 5 MB                                 |
| `RATE_LIMITED`   | 429         | More than 20 requests/minute from one client            |
| `INTERNAL_ERROR` | 500         | Unexpected server error (logged, never crashes process) |

The endpoint never throws an unhandled exception — every failure path is
caught and turned into one of the codes above. See `backend/src/audit.js`
and `backend/server.js`.

### `GET /api/health`

Returns `{ "status": "ok" }`. Useful for uptime checks / deploy platform
health probes.

## Design decisions

Three decisions worth calling out, with the reasoning and trade-offs behind
each:

### 1. Block localhost/private-network targets before fetching (basic SSRF guard)

This endpoint's entire job is to make the server fetch a URL someone else
supplies — the textbook setup for [SSRF](https://owasp.org/www-community/attacks/Server_Side_Request_Forgery).
Without a guard, `POST /api/audit { "url": "http://169.254.169.254/..." }`
would turn this tool into a way to probe internal services or cloud
metadata endpoints from the server's network position.

`validateUrl.js` rejects `localhost`, loopback addresses, and RFC1918/
link-local IP ranges before any request goes out. This is a **literal
hostname/IP check**, not a DNS-based one — I chose it because it's cheap,
synchronous, and stops the obvious cases within the time budget.

**Trade-off:** it does _not_ stop DNS rebinding (a domain that resolves to
a public IP at validation time but a private one at request time). Closing
that gap properly means resolving the hostname first and validating the
resolved IP — worth doing before this tool touches anything more sensitive
than a demo.

### 2. Stream the response body with a hard size cap, instead of buffering it whole

`fetchWithLimits` reads the response via `response.body.getReader()` chunk
by chunk, tracking bytes read and aborting once it crosses 5 MB — rather
than the simpler `await response.text()`.

**Reasoning:** the brief explicitly asks for graceful handling of
unpredictable input. `response.text()` will happily buffer an arbitrarily
large body into memory before you get a chance to reject it; a huge page
(or a slow-loris style response that trickles bytes forever) could tie up
server memory or a request slot indefinitely. Checking `Content-Length` up
front is a nice fast-path, but it's an optional, spoofable header —
checking it alone is not a real cap.

**Trade-off:** this is more code than a one-line `await response.text()`,
and it's the part of the codebase most likely to have an edge case I
haven't hit yet.

### 3. Treat `alt=""` as valid, not as a missing-alt violation

Images are only counted in `missingAlt` if the `alt` attribute is **absent
entirely**. An `alt=""` is left alone.

**Reasoning:** per the HTML spec and WCAG guidance, `alt=""` is the
correct way to mark a purely decorative image (so screen readers skip it) —
it's a deliberate signal, not an oversight. Counting it as "missing" would
push people toward filling every decorative image with junk alt text just
to clear the audit, which makes the page _less_ accessible, not more.

**Trade-off:** this is a judgment call some SEO tools disagree with — a few
flag `alt=""` too, on the theory that it's often used lazily rather than
deliberately. I'd rather under-flag here than train people to write noise
into `alt` attributes.

## Other notes

- **Timeouts:** requests abort after 10s via `AbortController`.
- **Non-HTML responses:** checked via `Content-Type` before parsing, so a
  PDF, image, or JSON API endpoint gets a clear `NON_HTML` error instead of
  a crash.
- **Rate limiting:** `express-rate-limit` caps `/api/audit` at 20 requests/
  minute per client, since the endpoint fetches arbitrary third-party URLs.
- **Typed errors:** every failure path throws an `AuditError` with a stable
  `code`, an HTTP status, and a human-readable message, caught centrally in
  `server.js`. The frontend switches on `code`, not on message text.

## Tests

```bash
cd backend
npm install
npm test
```

20 tests across three files, all in `backend/src/__tests__/`:

- **`audit.test.js`** — unit tests for `analyzeHtml`, the pure HTML-parsing
  function. Happy path (title/meta/H1/alt-text/word-count all extracted
  correctly from a well-formed page), plus failure/edge cases: missing
  title and meta description, malformed/unclosed HTML, script/style
  content excluded from word count, an empty document, and multiple H1s.
- **`validateUrl.test.js`** — unit tests for URL validation and the SSRF
  guard. Happy path (valid URL, bare-domain-defaults-to-https), plus
  failure cases: empty input, unparseable strings, non-http(s) protocols,
  localhost/loopback, and private IP ranges (including a check that a
  public IP merely _resembling_ a private range isn't wrongly blocked).
- **`fetchWithLimits.test.js`** — tests the network layer against a mocked
  `fetch`, so failure modes don't depend on real timeouts or flaky network
  calls: a successful HTML fetch, a non-HTML response, a rejected fetch
  (DNS/connection failure), an aborted request (timeout), and an oversized
  `Content-Length` response (confirming the body is never even read once
  the cap is exceeded).

These tests caught a real bug while being written: the IPv6-loopback block
(`::1`) never actually fired, because `URL.hostname` returns it bracketed
(`[::1]`), not bare. Fixed in `validateUrl.js` — see the git history / diff
for the one-line fix.

## Deployment (free tier)

**Backend → [Render](https://render.com) (Web Service)**

1. Push this repo to GitHub.
2. New Web Service → connect the repo → set root directory to `backend`.
3. Build command: `npm install` · Start command: `npm start`.
4. Note the deployed URL, e.g. `https://your-api.onrender.com`.

**Frontend → [Vercel](https://vercel.com) or [Netlify](https://netlify.com)**

1. Import the repo → set root directory to `frontend`.
2. Framework preset: Vite. Build command: `npm run build`. Output dir: `dist`.
3. Add an environment variable `VITE_API_BASE_URL` = your Render backend URL.
4. Deploy, then paste both URLs into this README.

---

Built for [Digital Heroes Training Task](https://digitalheroesco.com).

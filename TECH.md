# Technical Documentation (`TECH.md`)

## Stack
- **Runtime**: Cloudflare Workers
- **Backend Framework**: Hono (`src/index.ts`)
- **Static Assets**: Cloudflare Workers `ASSETS` binding serving `./public`
- **Client-Side LaTeX Engine**: `latex.js` (browser-side LaTeX parser & HTML/CSS renderer)
- **AI Provider**: Google Gemini REST API (`generativelanguage.googleapis.com`) using user-supplied API keys

## Project Structure
```text
├── src/
│   └── index.ts          # Hono app: /api/health, /api/gemini, static asset fallback
├── public/
│   ├── index.html        # 3-pane IDE layout (Editor, Preview, Gemini Assistant)
│   ├── styles.css        # Dark academic IDE theme
│   └── app.js            # Client-side LaTeX compilation, localStorage persistence, Gemini client
├── wrangler.jsonc        # Cloudflare Workers + static assets configuration
├── package.json          # Scripts and dependencies
└── tsconfig.json         # TypeScript configuration
```

## API Endpoints

### `GET /api/health`
Returns `{ "ok": true, "service": "prism-for-ease" }`.

### `POST /api/gemini`
Proxies a prompt + LaTeX context to the Google Gemini API using the user's own API key.
- **Request JSON**:
  - `apiKey` (string, required): User's Google Gemini API key.
  - `model` (string, optional): Defaults to `gemini-2.5-flash`.
  - `prompt` (string, required): User instruction.
  - `latexContext` (string, optional): Current `.tex` document (truncated to 24,000 chars).
  - `selectedText` (string, optional): Currently selected text in the editor.
  - `compileLog` (string, optional): Latest LaTeX compile error message.
- **Response JSON**:
  - `{ "text": "..." }` on success, or `{ "error": "..." }` with an HTTP error status.

## Local Development
```bash
npm install
npm run typecheck
npm run dev
```
Wrangler will start a local dev server (typically `http://localhost:8787`).

## Deployment (Cloudflare Workers)
```bash
npx wrangler login
npm run deploy
```

## Security & Cost Notes
- **Zero server-side secrets**: The Worker does not store any Gemini API keys. Each user provides their own key, which is stored in their browser's `localStorage`.
- **Zero server-side LaTeX execution**: LaTeX is parsed in the browser, eliminating server-side RCE/`\write18` risks and compute costs.

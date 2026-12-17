# How Prism for Ease Works

Prism for Ease is designed to run **for \$0 on Cloudflare Workers** by shifting both **LaTeX compilation** and **AI token costs** to the user's side:

1. **Static Frontend + Hono API on Cloudflare Workers**
   - When you open the app, Cloudflare Workers serves the HTML/CSS/JS IDE from `public/`.
   - Your `.tex` document is automatically saved in your browser's `localStorage`, so nothing is lost on refresh.

2. **Client-Side LaTeX Compilation**
   - As you type in `main.tex`, `public/app.js` debounces your input (350ms) and runs `latex.js` directly inside your browser.
   - The compiled paper is rendered immediately in the **Live Paper Preview** iframe.
   - If there is a syntax error, it appears in the compile log below the editor without crashing the preview.

3. **Google Gemini AI Assistant (Bring Your Own Key)**
   - You enter your own Google Gemini API key in **Gemini Key** (stored only in your browser).
   - When you ask Gemini a question or click a quick action (**Fix Errors**, **Academic Tone**, **Write Abstract**), the frontend sends your prompt, current `.tex` document, selected text, and any compile error to `/api/gemini`.
   - The Hono Worker forwards the request to Google's Gemini API using your key and returns the response to the chat sidebar.

# Prism for Ease

## Core Idea
Build a self-hosted / open-source LaTeX writing and paper-authoring workspace inspired by OpenAI's Prism project, with built-in AI assistance powered by the user's own **Google Gemini** account instead of OpenAI.

## Key Requirements
1. **LaTeX Editor & Compiler**:
   - Full-featured LaTeX code editor (syntax highlighting, autocomplete, multi-file project support, BibTeX/references).
   - Real-time or on-demand LaTeX compilation to PDF with side-by-side preview and SyncTeX support (click-to-jump between source and PDF).
2. **Inbuilt AI Assistant (Google Gemini)**:
   - Users sign in with their own Google account (OAuth / Gemini API key or Google Sign-In) so they use their own Gemini quota/access.
   - Context-aware AI assistance for academic writing: drafting sections, fixing LaTeX syntax/compilation errors, formatting tables/equations, summarizing/rewriting text, and managing citations.
3. **Architecture**:
   - **Frontend**: Web-based IDE (e.g., Next.js / React + Monaco or CodeMirror 6 + PDF.js for preview).
   - **LaTeX Compilation**: Either client-side WebAssembly (e.g., SwiftLaTeX / TeXLive.js) or a sandboxed backend container running TeX Live (`pdflatex` / `xelatex` / `latexmk`).
   - **AI Integration**: Google Gemini API via `@google/genai` (or server-side proxy / client-side with user-provided OAuth or API key).

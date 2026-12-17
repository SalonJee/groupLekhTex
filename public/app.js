const DEFAULT_LATEX = `\\documentclass{article}
\\title{Prism for Ease: Client-Side LaTeX with Gemini}
\\author{Your Name}
\\date{\\today}

\\begin{document}
\\maketitle

\\begin{abstract}
This is a live client-side LaTeX paper compiled directly in your browser. Use the Gemini Assistant on the right to draft sections, fix errors, and polish your writing.
\\end{abstract}

\\section{Introduction}
Writing academic papers is faster when compilation and AI assistance live side by side. For example, Einstein's mass-energy equivalence is $E = mc^2$.

\\section{Methodology}
We compile LaTeX locally in the browser and route AI prompts to Google Gemini using your own API key.

\\end{document}
`;

const STORAGE_TEX_KEY = "prism_for_ease_tex";
const STORAGE_API_KEY = "prism_for_ease_gemini_key";

const editor = document.getElementById("latexEditor");
const previewFrame = document.getElementById("previewFrame");
const compileBtn = document.getElementById("compileBtn");
const compileStatus = document.getElementById("compileStatus");
const compileLog = document.getElementById("compileLog");
const downloadTexBtn = document.getElementById("downloadTexBtn");
const printPdfBtn = document.getElementById("printPdfBtn");

const landingView = document.getElementById("landingView");
const projectsView = document.getElementById("projectsView");
const editorView = document.getElementById("editorView");
const projectsList = document.getElementById("projectsList");
const newProjectBtn = document.getElementById("newProjectBtn");
const backToProjectsBtn = document.getElementById("backToProjectsBtn");
const projectTitleDisplay = document.getElementById("projectTitleDisplay");

const settingsBtn = document.getElementById("settingsBtn");
const loginBtn = document.getElementById("loginBtn");
const logoutBtn = document.getElementById("logoutBtn");
const peersBadge = document.getElementById("peersBadge");
const shareBtn = document.getElementById("shareBtn");
const settingsDialog = document.getElementById("settingsDialog");
const apiKeyInput = document.getElementById("apiKeyInput");
const saveSettingsBtn = document.getElementById("saveSettingsBtn");
const closeSettingsBtn = document.getElementById("closeSettingsBtn");

const aiForm = document.getElementById("aiForm");
const aiPrompt = document.getElementById("aiPrompt");
const aiMessages = document.getElementById("aiMessages");
const modelSelect = document.getElementById("modelSelect");

let lastCompileError = "";

editor.value = localStorage.getItem(STORAGE_TEX_KEY) || DEFAULT_LATEX;

let latexModule = null;

async function loadLatexEngine() {
  if (latexModule) return latexModule;
  const urls = [
    "https://cdn.jsdelivr.net/npm/latex.js@0.12.6/+esm",
    "https://esm.sh/latex.js@0.12.6",
  ];
  let lastErr;
  for (const url of urls) {
    try {
      latexModule = await import(url);
      return latexModule;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Failed to load latex.js");
}

async function compileLatex() {
  const source = editor.value;
  localStorage.setItem(STORAGE_TEX_KEY, source);

  compileStatus.textContent = "Compiling...";
  compileStatus.className = "status";

  try {
    const { parse, HtmlGenerator } = await loadLatexEngine();
    const generator = new HtmlGenerator({ hyphenate: false });
    const doc = parse(source, { generator }).htmlDocument();
    const extraHead = `
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/latex.js@0.12.6/dist/css/article.css" />
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" />
      <style>
        html, body {
          background: #e5e7eb;
          margin: 0;
          padding: 24px 0;
          font-family: "Latin Modern Roman", "Computer Modern", Georgia, serif;
        }
        body > .body, .latex-paper {
          background: #ffffff;
          max-width: 816px;
          min-height: 1056px;
          margin: 0 auto;
          padding: 72px 84px;
          box-shadow: 0 4px 24px rgba(0, 0, 0, 0.12);
          box-sizing: border-box;
        }
        @media print {
          html, body { background: #ffffff; padding: 0; }
          body > .body, .latex-paper { box-shadow: none; margin: 0; padding: 0; max-width: none; }
        }
      </style>
    `;
    const html = `<!DOCTYPE html>${doc.documentElement.outerHTML.replace("</head>", `${extraHead}</head>`)}`;
    previewFrame.srcdoc = html;

    lastCompileError = "";
    compileLog.classList.add("hidden");
    compileLog.textContent = "";
    compileStatus.textContent = "Compiled";
    compileStatus.className = "status ok";
  } catch (err) {
    lastCompileError = err instanceof Error ? err.message : String(err);
    compileLog.textContent = lastCompileError;
    compileLog.classList.remove("hidden");
    compileStatus.textContent = "Error";
    compileStatus.className = "status err";
  }
}

let compileTimer;
editor.addEventListener("input", () => {
  clearTimeout(compileTimer);
  compileTimer = setTimeout(compileLatex, 350);
});

// --- Real-Time Collaboration (Yjs + Cloudflare Durable Objects WebSocket) ---
const params = new URLSearchParams(window.location.search);
let roomId = params.get("room");
let currentUser = null;

function getProjectsKey() {
  return `prism_projects_${currentUser?.email || "anon"}`;
}

function loadProjects() {
  try {
    return JSON.parse(localStorage.getItem(getProjectsKey()) || "[]");
  } catch {
    return [];
  }
}

function saveProjects(list) {
  localStorage.setItem(getProjectsKey(), JSON.stringify(list));
}

function openProject(id, title) {
  const url = new URL(window.location.href);
  url.searchParams.set("room", id);
  window.history.pushState({}, "", url.toString());
  roomId = id;
  if (projectTitleDisplay && title) {
    projectTitleDisplay.textContent = title;
  }
  landingView.classList.add("hidden");
  projectsView.classList.add("hidden");
  editorView.classList.remove("hidden");
  compileLatex();
  startCollab(id);
}

function renderProjects() {
  const projects = loadProjects();
  projectsList.innerHTML = "";
  if (projects.length === 0) {
    projectsList.innerHTML = `<p class="muted-text">No projects yet. Click "+ New Blank Project" to start.</p>`;
    return;
  }
  for (const p of projects) {
    const card = document.createElement("div");
    card.className = "project-card";
    card.innerHTML = `
      <div class="project-card-title">${p.title}</div>
      <div class="project-card-meta">Room: ${p.id}</div>
      <div class="project-card-actions">
        <button class="btn small rename-btn">Rename</button>
        <button class="btn small delete-btn">Delete</button>
      </div>
    `;
    card.addEventListener("click", (e) => {
      if (e.target.closest("button")) return;
      openProject(p.id, p.title);
    });
    card.querySelector(".rename-btn").addEventListener("click", () => {
      const next = prompt("Project name:", p.title);
      if (next && next.trim()) {
        p.title = next.trim();
        saveProjects(projects);
        renderProjects();
      }
    });
    card.querySelector(".delete-btn").addEventListener("click", () => {
      saveProjects(projects.filter((x) => x.id !== p.id));
      renderProjects();
    });
    projectsList.appendChild(card);
  }
}

newProjectBtn?.addEventListener("click", () => {
  const id = Math.random().toString(36).slice(2, 8);
  const projects = loadProjects();
  const newProj = { id, title: "Untitled Project", createdAt: Date.now() };
  projects.unshift(newProj);
  saveProjects(projects);
  editor.value = DEFAULT_LATEX;
  openProject(id, newProj.title);
});

backToProjectsBtn?.addEventListener("click", () => {
  const url = new URL(window.location.href);
  url.searchParams.delete("room");
  window.history.pushState({}, "", url.toString());
  roomId = null;
  editorView.classList.add("hidden");
  projectsView.classList.remove("hidden");
  renderProjects();
});

projectTitleDisplay?.addEventListener("click", () => {
  if (!roomId) return;
  const next = prompt("Rename project:", projectTitleDisplay.textContent);
  if (next && next.trim()) {
    projectTitleDisplay.textContent = next.trim();
    const projects = loadProjects();
    const found = projects.find((p) => p.id === roomId);
    if (found) {
      found.title = next.trim();
      saveProjects(projects);
    }
  }
});

shareBtn.addEventListener("click", async () => {
  await navigator.clipboard.writeText(window.location.href);
  shareBtn.textContent = "Copied!";
  setTimeout(() => (shareBtn.textContent = "Copy Share Link"), 1500);
});

let activeWs = null;
function startCollab(targetRoomId) {
  if (activeWs) {
    activeWs.close();
  }
  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  const ws = new WebSocket(`${proto}//${window.location.host}/ws/${encodeURIComponent(targetRoomId)}`);
  activeWs = ws;
  let isRemote = false;
  const incomingChunks = new Map();

  function sendChunked(text) {
    if (ws.readyState !== WebSocket.OPEN) return;
    const id = Math.random().toString(36).slice(2, 8);
    const chunkSize = 350;
    const total = Math.max(1, Math.ceil(text.length / chunkSize));
    for (let i = 0; i < total; i++) {
      const data = text.slice(i * chunkSize, (i + 1) * chunkSize);
      ws.send(JSON.stringify({ type: "chunk", id, index: i, total, data }));
    }
  }

  ws.addEventListener("open", () => {
    peersBadge.textContent = "1 online";
  });

  ws.addEventListener("close", () => {
    peersBadge.textContent = "Disconnected";
  });

  ws.addEventListener("error", () => {
    peersBadge.textContent = "WS Error";
  });

  ws.addEventListener("message", (event) => {
    if (typeof event.data !== "string") return;
    try {
      const msg = JSON.parse(event.data);
      if (msg.type === "peers") {
        peersBadge.textContent = `${msg.count} online`;
        return;
      }
      if (msg.type === "chunk") {
        let entry = incomingChunks.get(msg.id);
        if (!entry) {
          entry = new Array(msg.total);
          incomingChunks.set(msg.id, entry);
        }
        entry[msg.index] = msg.data;
        if (entry.filter((x) => x !== undefined).length === msg.total) {
          incomingChunks.delete(msg.id);
          const next = entry.join("");
          if (next !== editor.value) {
            isRemote = true;
            const start = editor.selectionStart;
            const end = editor.selectionEnd;
            editor.value = next;
            editor.setSelectionRange(Math.min(start, next.length), Math.min(end, next.length));
            compileLatex();

(async function initAuth() {
  try {
    const res = await fetch("/api/me");
    const { user } = await res.json();
    if (user) {
      loginBtn.textContent = user.name || user.email;
      loginBtn.removeAttribute("href");
      logoutBtn.classList.remove("hidden");
    }
  } catch {}
})();

logoutBtn.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.reload();
});
            isRemote = false;
          }
        }
      }
    } catch {}
  });

  let syncTimer;
  editor.addEventListener("input", () => {
    if (isRemote) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => sendChunked(editor.value), 120);
  });
}

(async function initApp() {
  try {
    const res = await fetch("/api/me");
    const { user } = await res.json();
    currentUser = user;
    if (user) {
      loginBtn.textContent = user.name || user.email;
      loginBtn.removeAttribute("href");
      logoutBtn.classList.remove("hidden");
      if (roomId) {
        const found = loadProjects().find((p) => p.id === roomId);
        openProject(roomId, found?.title || "Shared Project");
      } else {
        projectsView.classList.remove("hidden");
        renderProjects();
      }
    } else {
      landingView.classList.remove("hidden");
    }
  } catch {
    landingView.classList.remove("hidden");
  }
})();

compileBtn.addEventListener("click", compileLatex);

downloadTexBtn.addEventListener("click", () => {
  const blob = new Blob([editor.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "main.tex";
  a.click();
  URL.revokeObjectURL(url);
});

printPdfBtn.addEventListener("click", () => {
  previewFrame.contentWindow?.focus();
  previewFrame.contentWindow?.print();
});

settingsBtn?.addEventListener("click", () => {
  apiKeyInput.value = localStorage.getItem(STORAGE_API_KEY) || "";
  settingsDialog.showModal();
});

closeSettingsBtn?.addEventListener("click", () => settingsDialog.close());

saveSettingsBtn?.addEventListener("click", (e) => {
  e.preventDefault();
  localStorage.setItem(STORAGE_API_KEY, apiKeyInput.value.trim());
  settingsDialog.close();
});

function appendMessage(role, text) {
  const div = document.createElement("div");
  div.className = `msg ${role}`;
  div.textContent = text;
  aiMessages.appendChild(div);
  aiMessages.scrollTop = aiMessages.scrollHeight;
}

async function sendToGemini(promptText) {
  const apiKey = localStorage.getItem(STORAGE_API_KEY) || "";
  if (!apiKey) {
    appendMessage("system", "Please set your Gemini API key first (click 'Gemini Key' in the top bar).");
    settingsDialog.showModal();
    return;
  }

  appendMessage("user", promptText);
  const selectedText = editor.value.substring(editor.selectionStart, editor.selectionEnd);

  try {
    const res = await fetch("/api/gemini", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        apiKey,
        model: modelSelect.value,
        prompt: promptText,
        latexContext: editor.value,
        selectedText,
        compileLog: lastCompileError,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      appendMessage("system", `Error: ${data.error || res.statusText}`);
      return;
    }

    appendMessage("assistant", data.text || "(Empty response)");
  } catch (err) {
    appendMessage("system", `Network error: ${err instanceof Error ? err.message : String(err)}`);
  }
}

aiForm?.addEventListener("submit", (e) => {
  e.preventDefault();
  const promptText = aiPrompt.value.trim();
  if (!promptText) return;
  aiPrompt.value = "";
  sendToGemini(promptText);
});

document.querySelectorAll(".chip").forEach((btn) => {
  btn.addEventListener("click", () => {
    const promptText = btn.getAttribute("data-prompt");
    if (promptText) sendToGemini(promptText);
  });
});

compileLatex();

(async function initAuth() {
  try {
    const res = await fetch("/api/me");
    const { user } = await res.json();
    if (user) {
      loginBtn.textContent = user.name || user.email;
      loginBtn.removeAttribute("href");
      logoutBtn.classList.remove("hidden");
    }
  } catch {}
})();

logoutBtn.addEventListener("click", async () => {
  await fetch("/api/logout", { method: "POST" });
  window.location.reload();
});

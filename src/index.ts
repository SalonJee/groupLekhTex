import { Hono } from "hono";
import { cors } from "hono/cors";
export { CollabRoom } from "./room";

type Bindings = {
  ASSETS: Fetcher;
  COLLAB_ROOM: DurableObjectNamespace;
};

interface GeminiRequestBody {
  apiKey?: string;
  model?: string;
  prompt?: string;
  latexContext?: string;
  selectedText?: string;
  compileLog?: string;
}

const SYSTEM_INSTRUCTION = `You are Prism AI, an expert academic LaTeX writing assistant.
Help the user write, edit, debug, and format LaTeX papers.
- When asked to write or fix LaTeX, provide clean, valid LaTeX code.
- If a compilation log is provided, diagnose the exact error and provide the corrected LaTeX snippet.
- Keep explanations concise and academic.`;

const app = new Hono<{ Bindings: Bindings }>();

app.use("/api/*", cors());

app.get("/api/health", (c) => {
  return c.json({ ok: true, service: "prism-for-ease" });
});

app.get("/ws/:roomId", (c) => {
  const roomId = c.req.param("roomId") || "default";
  const id = c.env.COLLAB_ROOM.idFromName(roomId);
  const stub = c.env.COLLAB_ROOM.get(id);
  return stub.fetch(c.req.raw);
});

app.post("/api/gemini", async (c) => {
  let body: GeminiRequestBody;
  try {
    body = await c.req.json<GeminiRequestBody>();
  } catch {
    return c.json({ error: "Invalid JSON body" }, 400);
  }

  const apiKey = body.apiKey?.trim();
  if (!apiKey) {
    return c.json({ error: "Missing Gemini API key. Please add your key in Settings." }, 400);
  }

  const prompt = body.prompt?.trim();
  if (!prompt) {
    return c.json({ error: "Prompt is required." }, 400);
  }

  const model = body.model?.trim() || "gemini-2.5-flash";
  const parts: string[] = [];

  if (body.latexContext) {
    parts.push(`Current LaTeX document:\n\`\`\`latex\n${body.latexContext.slice(0, 24000)}\n\`\`\``);
  }
  if (body.selectedText) {
    parts.push(`Selected text:\n\`\`\`latex\n${body.selectedText.slice(0, 4000)}\n\`\`\``);
  }
  if (body.compileLog) {
    parts.push(`Recent compile log:\n\`\`\`\n${body.compileLog.slice(0, 4000)}\n\`\`\``);
  }
  parts.push(`User request: ${prompt}`);

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents: [{ role: "user", parts: [{ text: parts.join("\n\n") }] }],
        generationConfig: {
          temperature: 0.3,
        },
      }),
    });

    const data = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      error?: { message?: string };
    };

    if (!res.ok) {
      return c.json(
        { error: data.error?.message || `Gemini API error (${res.status})` },
        res.status as 400 | 401 | 403 | 429 | 500
      );
    }

    const text =
      data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") || "";
    return c.json({ text });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to reach Gemini API";
    return c.json({ error: message }, 502);
  }
});

app.all("*", (c) => {
  return c.env.ASSETS.fetch(c.req.raw);
});

export default app;

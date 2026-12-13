// Provider-agnostic LLM helper. Returns null when no key is set, so every tool
// falls back to its deterministic demo mode and runs out of the box.
// Env: ANTHROPIC_API_KEY (+ANTHROPIC_MODEL) | OPENAI_API_KEY (+OPENAI_MODEL) | AI_GATEWAY_API_KEY (+AI_GATEWAY_MODEL)
const ENV = (typeof process !== "undefined" && process.env) ? process.env : {};

export function llmProvider(env = ENV) {
  if (env.ANTHROPIC_API_KEY) return "anthropic";
  if (env.OPENAI_API_KEY) return "openai";
  if (env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN) return "gateway";
  return null;
}

export async function llm(prompt, opts = {}) {
  const env = opts.env || ENV;
  const system = opts.system || "";
  const maxTokens = opts.maxTokens || 2500;
  const p = llmProvider(env);
  if (!p) return null;
  if (p === "anthropic") {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: env.ANTHROPIC_MODEL || "claude-sonnet-4-5", max_tokens: maxTokens, system, messages: [{ role: "user", content: prompt }] })
    });
    if (!r.ok) throw new Error("Anthropic " + r.status + ": " + (await r.text()).slice(0, 300));
    const d = await r.json();
    return (d.content || []).map(c => c.text || "").join("");
  }
  const gw = p === "gateway";
  const base = gw ? "https://ai-gateway.vercel.sh/v1" : "https://api.openai.com/v1";
  const key = gw ? (env.AI_GATEWAY_API_KEY || env.VERCEL_OIDC_TOKEN) : env.OPENAI_API_KEY;
  const model = gw ? (env.AI_GATEWAY_MODEL || "anthropic/claude-sonnet-4.5") : (env.OPENAI_MODEL || "gpt-4o-mini");
  const msgs = [];
  if (system) msgs.push({ role: "system", content: system });
  msgs.push({ role: "user", content: prompt });
  const r = await fetch(base + "/chat/completions", {
    method: "POST",
    headers: { authorization: "Bearer " + key, "content-type": "application/json" },
    body: JSON.stringify({ model, max_tokens: maxTokens, messages: msgs })
  });
  if (!r.ok) throw new Error(p + " " + r.status + ": " + (await r.text()).slice(0, 300));
  const d = await r.json();
  return d.choices?.[0]?.message?.content || "";
}

// Pull the first JSON object/array out of an LLM reply.
export function extractJson(text) {
  if (!text) return null;
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fence ? fence[1] : text;
  const start = body.search(/[\[{]/);
  if (start < 0) return null;
  for (let end = body.length; end > start; end--) {
    try { return JSON.parse(body.slice(start, end)); } catch {}
  }
  return null;
}

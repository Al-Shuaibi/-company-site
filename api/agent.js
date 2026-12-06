// Optional AI brain for the "talk to your digital employee" demo (Vercel serverless function).
// It only runs when GEMINI_API_KEY is set in the Vercel project settings; without it the page
// keeps using the built-in scripted engine in /agent.js, so the demo works either way.
// Optional: GEMINI_MODEL (default "gemini-flash-latest").
const AG = require("../agent.js");

const MAX_TURNS = 12, MAX_TEXT = 400;

function L(v, lang) { return v && typeof v === "object" ? (v[lang] || v.ar || "") : String(v || ""); }

function systemPrompt(p, lang) {
  const intents = Object.keys(p.intents).map((k) => {
    const it = p.intents[k];
    return `- ${k} (${L(it.title, lang)}): slots ${it.slots.map((s) => `${s} = ${L(AG.labels[s], lang) || s}`).join(", ")}`;
  }).join("\n");
  const info = (p.info || []).map((x) => "- " + L(x.a, lang).replace(/\{[a-z_]+\}/g, "")).join("\n");
  return [
    `You are ${L(p.agent, lang)}, the digital employee of "${L(p.name, lang)}" (${L(p.kind, lang)}), a FICTIONAL business in a live demo on the website of Nuzm Smart Solutions, a Riyadh company that builds such employees.`,
    lang === "en"
      ? "Reply in clear, friendly English."
      : "Reply in natural, polite Saudi (Najdi/Riyadh) dialect, short and warm. Address the customer neutrally (no gendered forms).",
    "Keep each reply to one or two short sentences, like a real customer-service chat or a phone call. Ask for ONE missing detail at a time.",
    "Only use the facts below. If asked something not covered, say you will pass it to a colleague. Never invent prices, addresses or policies.",
    "If the customer asks for a human, say a colleague will contact them shortly.",
    "If asked whether you are an AI or about Nuzm, say you are a demo digital employee built by Nuzm Smart Solutions and that Nuzm can build one trained on their own business.",
    "Never ask for or accept payment, ID numbers or passwords. Bookings in this demo are not real; do not mention that unless asked.",
    "",
    "FACTS:\n" + L(p.facts, lang) + (info ? "\n" + info : ""),
    "",
    "REQUESTS you can take (intent key, then the details to collect):\n" + intents,
    "",
    "Return ONLY a JSON object: {\"reply\": string, \"intent\": one of the intent keys or null, \"slots\": {slot: value} with every detail known so far for that intent, \"done\": true only when every slot of the intent is filled and you have just confirmed it, \"understood\": true if you understood the message}.",
    "Slot values are short and human-readable (e.g. \"5 people\", \"tomorrow\", \"9:00 PM\"). A Saudi mobile looks like 05XXXXXXXX. When done is true, the reply confirms the request with its details and says a WhatsApp confirmation is on its way.",
  ].join("\n");
}

function clean(res, p) {
  const out = { reply: "", intent: null, slots: {}, done: false, understood: false };
  if (!res || typeof res !== "object") return null;
  out.reply = String(res.reply || "").trim().slice(0, 600);
  if (!out.reply) return null;
  if (res.intent && p.intents[res.intent]) {
    out.intent = res.intent;
    const allowed = p.intents[res.intent].slots;
    Object.keys(res.slots || {}).forEach((k) => {
      const v = res.slots[k];
      if (allowed.includes(k) && v != null && String(v).trim()) out.slots[k] = String(v).trim().slice(0, 60);
    });
    out.done = res.done === true && allowed.every((k) => out.slots[k]);
  }
  out.understood = !!res.understood || !!out.intent;
  return out;
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "method" }); }
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "not_configured" });

  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== "object") return res.status(400).json({ error: "body" });
  const p = AG.profiles[body.biz];
  const lang = body.lang === "en" ? "en" : "ar";
  if (!p) return res.status(400).json({ error: "biz" });
  const history = (Array.isArray(body.history) ? body.history : []).slice(-MAX_TURNS)
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .map((m) => ({ role: m.role === "user" ? "user" : "model", parts: [{ text: m.text.slice(0, MAX_TEXT) }] }));
  while (history.length && history[0].role !== "user") history.shift();
  if (!history.length || history[history.length - 1].role !== "user") return res.status(400).json({ error: "history" });

  const state = body.state && typeof body.state === "object" ? body.state : {};
  const note = state.intent && p.intents[state.intent]
    ? `\n\nCURRENT REQUEST: ${state.intent}, details so far: ${JSON.stringify(state.slots || {}).slice(0, 400)}`
    : "";

  const model = (process.env.GEMINI_MODEL || "gemini-flash-latest").replace(/[^\w.\-]/g, "");
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      signal: ctl.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt(p, lang) + note }] },
        contents: history,
        generationConfig: { temperature: 0.4, maxOutputTokens: 400, responseMimeType: "application/json" },
      }),
    });
    if (!r.ok) return res.status(502).json({ error: "upstream", status: r.status });
    const j = await r.json();
    const text = (((j.candidates || [])[0] || {}).content || {}).parts?.map((x) => x.text || "").join("") || "";
    let parsed = null;
    try { parsed = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")); } catch (e) { parsed = null; }
    const out = clean(parsed, p);
    if (!out) return res.status(502).json({ error: "parse" });
    return res.status(200).json(out);
  } catch (e) {
    return res.status(504).json({ error: "timeout" });
  } finally {
    clearTimeout(timer);
  }
};

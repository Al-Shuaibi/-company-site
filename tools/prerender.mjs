// Writes the fully rendered pages into index.html (Arabic) and en/index.html (English),
// so search engines and AI assistants read the real content without running JavaScript.
// Run from the site folder after changing data/content.js:  node tools/prerender.mjs
import { createRequire } from "module";
import fs from "fs";
import path from "path";
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require("/opt/npm-tools/node_modules/playwright")); }

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".mp3": "audio/mpeg", ".json": "application/json" };
const template = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const enSource = template.replace('<html lang="ar" dir="rtl">', '<html lang="en" dir="ltr">');

async function render(source) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.addInitScript(() => { window.__PRERENDER = true; });
  await page.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (u.hostname !== "site.local") return route.abort();
    if (u.pathname === "/" || u.pathname === "/index.html") return route.fulfill({ contentType: "text/html", body: source });
    const file = path.join(ROOT, decodeURIComponent(u.pathname));
    if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ contentType: TYPES[path.extname(file)] || "application/octet-stream", body: fs.readFileSync(file) });
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("http://site.local/", { waitUntil: "load" });
  if (errors.length) throw new Error("Page errors: " + errors.join(" | "));
  const html = await page.evaluate(() => {
    const d = document.documentElement;
    d.classList.remove("js"); if (!d.className) d.removeAttribute("class");
    d.removeAttribute("data-theme");
    return "<!doctype html>\n" + d.outerHTML + "\n";
  });
  await browser.close();
  return html;
}

const ar = await render(template);
const en = await render(enSource);
fs.writeFileSync(path.join(ROOT, "index.html"), ar);
fs.mkdirSync(path.join(ROOT, "en"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "en", "index.html"), en);
console.log("Pre-rendered: index.html (" + ar.length + " bytes), en/index.html (" + en.length + " bytes)");

// llms.txt: a plain summary for AI assistants, built from the same content file
import vm from "vm";
const box = { window: {} };
vm.runInNewContext(fs.readFileSync(path.join(ROOT, "data", "content.js"), "utf8"), box);
const S = box.window.SITE;
const A = (v) => (v && typeof v === "object" ? v.ar : v || "");
const E = (v) => (v && typeof v === "object" ? v.en : v || "");
const both = (v) => (A(v) === E(v) ? A(v) : `${E(v)} (${A(v)})`);
const tr = S.i18n.en;
const lines = [
  `# ${E(S.brand.name)} (${A(S.brand.name)})`,
  "",
  `> ${tr.meta_desc}`,
  "",
  `${E(S.brand.name)} is a company based in ${E(S.contact.address)}, founded in ${S.since}. It studies how a team works and then builds the system that streamlines it: internal management systems, live dashboards, AI agents and a digital employee that answers customers, and integrations that automate workflows between existing tools. It works in Arabic and English with businesses across Saudi Arabia.`,
  "",
  "## Pages",
  `- [Arabic home page](${S.site}/): the full website in Arabic`,
  `- [English home page](${S.site}/en/): the full website in English`,
  `- [Live demo: talk to a digital employee](${S.site}/en/#try): try a digital employee by text chat or voice call for a restaurant, a dental clinic, a real-estate office and an online store, and watch each request get recorded in the system`,
  `- [Book a free 30-minute intro meeting](${S.site}/en/#book)`,
  `- [Privacy notice](${S.site}/en/privacy.html)`,
  "",
  "## Services",
  ...S.services.map((s) => `- **${both(s.title)}**: ${E(s.desc)} Includes: ${E(s.deliver).join("; ")}.`),
  "",
  "## Past work",
  ...S.work.map((w) => `- **${E(w.title)}** (${E(w.client)}): ${E(w.result)}. ${E(w.text)}${w.link && /^https?:/.test(w.link.href || w.link) ? ` Link: ${w.link.href || w.link}` : ""}`),
  "",
  "## In development",
  ...S.building.filter((b) => b.status === "dev").map((b) => `- **${E(b.title)}** (${E(b.client)}): ${E(b.text)}`),
  "",
  "## How they work",
  "A six-stage journey in three phases (Understand, Prove, Build & run), with a sign-off gate between phases: " + S.journey.map((j) => E(j.title)).join(" → ") + ". Every engagement is covered by a written agreement; options: " + S.engagements.map((e) => `${E(e.title)} (${E(e.text)})`).join("; "),
  "",
  "## FAQ",
  ...S.faq.map((f) => `- **${E(f.q)}** ${E(f.a)}`),
  "",
  "## Contact",
  `- WhatsApp: ${S.contact.phoneDisplay} (https://wa.me/${S.contact.whatsapp})`,
  `- Location: ${E(S.contact.address)} — meetings online or in person in Riyadh`,
  "- Replies within one business day; the first meeting is a free 30 minutes.",
  "",
];
fs.writeFileSync(path.join(ROOT, "llms.txt"), lines.join("\n"));
console.log("Wrote llms.txt");

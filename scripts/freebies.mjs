// Gratis-Downloads (Freebies) als PDF erzeugen – nur aus belegten Inhalten der Ratgeber-Daten.
// Aufruf: node scripts/freebies.mjs  → src/assets/gratis/*.pdf
import fs from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // lokal: NODE_PATH=$(npm root -g)

const SRC = new URL("../src/", import.meta.url).pathname;
const OUT = `${SRC}assets/gratis`;
fs.mkdirSync(OUT, { recursive: true });
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const strip = s => String(s).replace(/\s*Mehr( dazu)?( im Ratgeber)?:? \/[^\s]+\/?\.?/g, "").replace(/:\s*\/(geld|wissen)\/[a-z0-9\/-]+\/\.?/g, ".").replace(/\s*\/(geld|wissen)\/[a-z0-9\/-]+\/\.?/g, "").replace(/\s+\./g, ".").trim();
const today = new Date().toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Berlin" });

const css = `@page{size:A4;margin:16mm 15mm 18mm}*{box-sizing:border-box}body{font-family:Inter,Arial,Helvetica,sans-serif;color:#0E1C1B;font-size:10.5pt;line-height:1.45;margin:0}
.top{display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #0B776B;padding-bottom:8px;margin-bottom:14px}.logo{font-weight:800;font-size:15pt;color:#0B776B}.logo span{color:#0E1C1B}.tag{font-size:8.5pt;color:#5A6B67}
h1{font-size:20pt;line-height:1.15;margin:4px 0 6px}.lead{font-size:11pt;color:#33433F;margin:0 0 12px}
h2{font-size:12.5pt;color:#0B776B;margin:16px 0 6px;break-after:avoid}ul{margin:0;padding:0;list-style:none}li{position:relative;padding:5px 0 5px 24px;border-bottom:1px solid #E6ECE9;break-inside:avoid}
li:before{content:"☐";position:absolute;left:2px;top:3px;font-size:12pt;color:#0B776B}.tip li:before{content:"✓"}
.src{margin-top:16px;font-size:8.3pt;color:#5A6B67}.src li{padding:2px 0 2px 0;border:0}.src li:before{content:""}
.box{background:#EEF3F1;border-radius:8px;padding:10px 12px;margin:14px 0;font-size:9.5pt}.foot{margin-top:18px;font-size:8.3pt;color:#5A6B67;border-top:1px solid #E6ECE9;padding-top:8px}a{color:#0B776B}`;
const page = ({ title, lead, sections, sources, box, cls = "" }) => `<!doctype html><html lang="de"><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="top"><div class="logo">perl<span>deals</span></div><div class="tag">Gratis-Download · Stand ${today}</div></div>
<h1>${esc(title)}</h1><p class="lead">${esc(lead)}</p>
${sections.map(([h, items]) => `<h2>${esc(h)}</h2><ul class="${cls}">${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`).join("")}
${box ? `<div class="box">${box}</div>` : ""}
<div class="src"><strong>Quellen</strong><ul>${sources.map(([t, u]) => `<li>${esc(t)} – ${esc(u)}</li>`).join("")}</ul></div>
<div class="foot">Alle Angaben ohne Gewähr, geprüft mit Stand-Datum anhand der genannten Quellen. Keine Anlage-, Steuer- oder Rechtsberatung. Mehr Deals, Gutscheine und Ratgeber: perldeals.com · WhatsApp-Kanal: perldeals.com/whatsapp/</div></body></html>`;

const GR = JSON.parse(fs.readFileSync(`${SRC}data/geld-ratgeber.json`, "utf8"));
const W = JSON.parse(fs.readFileSync(`${SRC}data/wissen.json`, "utf8"));
const VG = JSON.parse(fs.readFileSync(`${SRC}data/vegan-guides.json`, "utf8"));
const vgItems = Array.isArray(VG) ? VG : VG.items;

const docs = [];
{ // 1. Geld-Checkliste 2027
  const a = GR.items.find(x => x.slug === "was-aendert-sich-2027-geld");
  const secs = a.sections.filter(([h]) => h !== "Was du jetzt tun kannst").map(([h, ps]) => [h, ps.map(strip)]);
  secs.push(["Deine To-dos zum Jahreswechsel", ["Freistellungsauftrag prüfen", "Steuererklärung 2026 vorbereiten", "Kfz- und Zusatzversicherungen vergleichen", "Für Kinder über Frühstartrente und Junior-Depot nachdenken"]]);
  docs.push(["geld-checkliste-2027", page({ title: "Geld-Checkliste 2027: Was sich ändert", lead: strip(a.lead), sections: secs, sources: a.sources,
    box: "Vergleiche zu Tagesgeld, Depot, Versicherungen und mehr: perldeals.com/geld/ – Ratgeber mit Quellen: perldeals.com/geld/ratgeber/" })]);
}
{ // 2. Vegane Pflegemarken
  const a = vgItems.find(x => x.slug === "vegane-pflegemarken");
  const pick = h => (a.sections.find(s => s[0] === h) || [h, []])[1].map(strip);
  docs.push(["vegane-pflegemarken", page({ title: "Vegane Pflegemarken: die Liste für deinen Einkauf", lead: strip(a.lead),
    sections: [["Komplett vegan (laut Hersteller bzw. Händler)", pick("Marken mit komplett veganem Sortiment")], ["Großer veganer Anteil – auf das Siegel achten", pick("Bekannte Marken mit großem veganem Anteil")], ["Vegan oder tierversuchsfrei?", pick("Vegan oder tierversuchsfrei – was ist der Unterschied?")]],
    sources: pick("Quellen").map(q => { const i = q.lastIndexOf(", http"); return [q.slice(0, i), q.slice(i + 2)]; }), cls: "tip", box: "Aktuelle Angebote für vegane Körperpflege: perldeals.com/angebote/vegane-koerperpflege/ – Ratgeber: perldeals.com/wissen/vegane-pflegemarken/" })]);
}
{ // 3. Amazon-Spar-Spickzettel
  const slugs = ["amazon-coupons-aktivieren", "amazon-preise-schwanken", "amazon-versandkosten-ohne-prime", "amazon-prime-kosten", "amazon-retourenkauf-lohnt-sich", "amazon-geschenkgutschein-gueltigkeit", "amazon-gutschein-einloesen"];
  const items = slugs.map(s => W.items.find(x => x.slug === s)).filter(Boolean);
  docs.push(["amazon-spar-spickzettel", page({ title: "Amazon-Spar-Spickzettel: 7 Tipps, die wirklich Geld sparen", lead: "Die wichtigsten Fakten rund um Coupons, Preise, Versand, Prime und Gutscheine bei Amazon – kurz und mit Quellen.",
    sections: items.map(x => [x.title, [strip(x.lead.replace(/^Kurze Antwort:\s*/, ""))]]), cls: "tip",
    sources: items.flatMap(x => x.sources.slice(0, 2)), box: "Aktuelle Amazon-Deals und Gutscheine: perldeals.com/gutscheine/amazon/ – neue Deals täglich im WhatsApp-Kanal: perldeals.com/whatsapp/" })]);
}

const br = await chromium.launch();
const pg = await br.newPage();
for (const [slug, html] of docs) {
  await pg.setContent(html, { waitUntil: "load" });
  await pg.pdf({ path: `${OUT}/${slug}.pdf`, format: "A4", printBackground: true });
  console.log("PDF", slug, fs.statSync(`${OUT}/${slug}.pdf`).size);
}
await br.close();

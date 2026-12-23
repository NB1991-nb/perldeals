// financeAds Produktdaten-API (Vergleichsrechner) -> src/data/financeads.json (veröffentlicht als /data/financeads-status.json nur mit Zählern)
// Key im Secret FINANCEADS_API_KEY (Bearer), Werbefläche (adspace) 90757 (freigegeben 21.12.2026; 90599 abgelehnt). Der Key wird nie geschrieben oder geloggt.
import fs from "node:fs";

const KEY = (process.env.FINANCEADS_API_KEY || "").trim();
const ADSPACE = process.env.FINANCEADS_ADSPACE || "90757";
const OUT = new URL("../src/data/", import.meta.url);
const status = { at: new Date().toISOString(), key: !!KEY, adspace: ADSPACE, cats: {} };

// Kategorie-Schlüssel der API -> API-Version
export const FA_CATS = {
  currentaccounts: "v1.02", savingsaccounts: "v1.02", fixedsavingsaccounts: "v1.02", creditcards: "v1.02",
  brokerageaccounts: "v1.02", businessaccounts: "v1.02", mortgages: "v1.02", pethealthinsurances: "v1.02", taxsoftware: "v1.02",
  loans: "v1", liabilityinsurances: "v1", homeinsurances: "v1", legalprotectioninsurances: "v1",
  supplementarydentalinsurances: "v1", travelhealthinsurances: "v1", dogliabilityinsurances: "v1",
  petliabilityinsurances: "v1", horseliabilityinsurances: "v1", termlifeinsurances: "v1", funeralexpenseinsurances: "v1",
  deviceinsurances: "v1", rentaldepositinsurances: "v1", buildingsavings: "v1", crowdinvesting: "v1", cryptos: "v1",
  roboadvisor: "v1", retirementbrokerageaccounts: "v1"
};

const url = (cat, v, extra = "") => `https://api.financeads.net/api/${v}/affiliate/products/comparison/${cat}?adspace=${encodeURIComponent(ADSPACE)}&limit=25${extra ? "&" + extra : ""}`;
// Varianten (21.12.): eigene Seiten mit Filtern wie im Rechner; Schlüssel = Seitenschlüssel in build.mjs
const STUD = "target_groups[]=student&target_groups[]=apprentice&target_groups[]=pupil&incoming_monthly=1000&average_balance=500";
const FA_VARIANTS = {
  carloans: ["loans", "v1", "type=CAR&usage=CAR&loan=20000&duration_months=72"],
  miniloans: ["loans", "v1", "type=MINI_LOAN&loan=300&duration_months=1"],
  forwardloans: ["mortgages", "v1.02", "forward=1"],
  jointaccounts: ["currentaccounts", "v1.02", "target_groups[]=couples"],
  juniordepots: ["brokerageaccounts", "v1.02", "target_groups[]=children&order_volume=500&order_count_pa=3"],
  studentaccounts: ["currentaccounts", "v1.02", STUD],
  studentcards: ["creditcards", "v1.02", STUD],
  cryptos: ["cryptos", "v1", "coin_symbol=BTC"]
};
const abs = u => !u ? null : String(u).startsWith("//") ? "https:" + u : String(u);
const num = x => x === null || x === undefined || x === "" || isNaN(+x) ? null : +x;

const firstStr = (x, re) => { if (!x) return null; if (typeof x === "string") return (!re || re.test(x)) ? x : null; if (Array.isArray(x)) { for (const y of x) { const r = firstStr(y, re); if (r) return r; } return null; } if (typeof x === "object") { for (const y of Object.values(x)) { const r = firstStr(y, re); if (r) return r; } } return null; };
const arr = x => Array.isArray(x) ? x : x && typeof x === "object" ? Object.values(x) : [];
const txt = x => String(typeof x === "string" ? x : (x && (x.de || x.text || x.description)) || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
function slim(p) {
  const b = p.base_data || {};
  const logo = firstStr(b.program && b.program.logo_urls, /bilder|\.(png|jpe?g|svg|gif|webp)/i);
  const inc = arr(p.incentives).find(i => i && i.value) || (p.incentives && p.incentives.value ? p.incentives : null);
  const r = arr(p.ratings).find(x => x && x.average_score) || (p.ratings && p.ratings.average_score ? p.ratings : null);
  const ben = arr(p.benefits).map(x => ({ text: txt(x && (x.text || x.description)), type: (x && x.type) || "neutral" })).filter(x => x.text).slice(0, 6);
  const cc = p.calculated_conditions || {};
  const link = firstStr(b.tracking && (b.tracking.url || b.tracking), /^https?:|^\/\//);
  return {
    id: b.id, name: (() => { const pn = txt(b.program && b.program.name), nm = txt(b.name); return pn && !nm.toLowerCase().includes(pn.toLowerCase()) ? `${pn} ${nm}` : nm || pn; })(), provider: txt(b.program && b.program.name) || txt(b.advertiser && b.advertiser.name),
    logo: abs(logo), link: abs(link), view: abs(typeof b.view_url === "string" ? b.view_url : null),
    total: cc.total && typeof cc.total === "object" ? (num(cc.total.sum) === null ? null : { sum: Math.round(num(cc.total.sum) * 100) / 100, type: cc.total.type || "" }) : null,
    incentive: inc ? { prefix: txt(inc.prefix), value: num(inc.value), currency: inc.currency || "EUR", text: txt(inc.description).slice(0, 200), end: inc.end_datetime || null } : null,
    rating: r ? { score: num(r.average_score), count: num(r.number_of_reviews), source: txt(r.source) } : null,
    benefits: ben, notice: txt(b.notices).slice(0, 300)
  };
}

const result = { at: status.at, cats: {} };
if (!KEY) status.error = "FINANCEADS_API_KEY fehlt";
else for (const [cat, v, extra, api] of [...Object.entries(FA_CATS).filter(([c]) => !FA_VARIANTS[c]).map(([c, v]) => [c, v, "", c]), ...Object.entries(FA_VARIANTS).map(([k, [c, v, x]]) => [k, v, x, c])]) {
  try {
    const r = await fetch(url(api, v, extra), { headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    const text = await r.text();
    if (!r.ok) { status.cats[cat] = `HTTP ${r.status} ${text.replace(/\s+/g, " ").slice(0, 150)}`; continue; }
    const j = JSON.parse(text), d = j.data || {};
    const list = [...(d.products || [])].map(slim).filter(p => p.name && p.link);
    if (!status.sample && (d.products || [])[0]) { const p0 = d.products[0]; status.sample = Object.fromEntries(Object.entries(p0).map(([k, v]) => [k, JSON.stringify(v).slice(0, 400)])); }
    result.cats[cat] = { products: list, footer: d.notices && d.notices.footer ? txt(d.notices.footer).slice(0, 600) : "" };
    status.cats[cat] = list.length;
  } catch (e) { status.cats[cat] = "Fehler " + String(e.message).slice(0, 120); }
}
if (Object.keys(result.cats).length) fs.writeFileSync(new URL("financeads.json", OUT), JSON.stringify(result));
fs.writeFileSync(new URL("financeads-status.json", OUT), JSON.stringify(status, null, 1));
console.log("financeAds API:", JSON.stringify(status));

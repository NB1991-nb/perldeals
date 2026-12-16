// financeAds Produktdaten-API (Vergleichsrechner) -> src/data/financeads.json (veröffentlicht als /data/financeads-status.json nur mit Zählern)
// Key im Secret FINANCEADS_API_KEY (Bearer), Werbefläche (adspace) 90599. Der Key wird nie geschrieben oder geloggt.
import fs from "node:fs";

const KEY = (process.env.FINANCEADS_API_KEY || "").trim();
const ADSPACE = process.env.FINANCEADS_ADSPACE || "90599";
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

const url = (cat, v) => `https://api.financeads.net/api/${v}/affiliate/products/comparison/${cat}?adspace=${encodeURIComponent(ADSPACE)}&limit=25`;
const abs = u => !u ? null : String(u).startsWith("//") ? "https:" + u : String(u);
const num = x => x === null || x === undefined || x === "" || isNaN(+x) ? null : +x;

function slim(p) {
  const b = p.base_data || {};
  const logo = ((b.program && b.program.logo_urls) || []).map(o => Object.values(o || {})[0]).find(Boolean);
  const inc = Array.isArray(p.incentives) ? p.incentives[0] : p.incentives;
  const r = Array.isArray(p.ratings) ? p.ratings[0] : p.ratings;
  const ben = (Array.isArray(p.benefits) ? p.benefits : []).map(x => ({ text: String(x.text || x.description || "").replace(/<[^>]+>/g, "").trim(), type: x.type || "neutral" })).filter(x => x.text).slice(0, 6);
  const cc = p.calculated_conditions || {};
  return {
    id: b.id, name: b.name || "", provider: (b.advertiser && b.advertiser.name) || (b.program && b.program.name) || "",
    logo: abs(logo), link: abs(b.tracking && b.tracking.url), view: abs(b.view_url),
    total: num(cc.total), incentive: inc && inc.value ? { prefix: inc.prefix || "", value: num(inc.value), currency: inc.currency || "EUR", text: String(inc.description || "").replace(/<[^>]+>/g, "").trim().slice(0, 200), end: inc.end_datetime || null } : null,
    rating: r && r.average_score ? { score: num(r.average_score), count: num(r.number_of_reviews), source: r.source || "" } : null,
    benefits: ben, notice: String(b.notices || "").replace(/<[^>]+>/g, "").trim().slice(0, 300)
  };
}

const result = { at: status.at, cats: {} };
if (!KEY) status.error = "FINANCEADS_API_KEY fehlt";
else for (const [cat, v] of Object.entries(FA_CATS)) {
  try {
    const r = await fetch(url(cat, v), { headers: { Authorization: `Bearer ${KEY}`, Accept: "application/json" }, signal: AbortSignal.timeout(20000) });
    const text = await r.text();
    if (!r.ok) { status.cats[cat] = `HTTP ${r.status} ${text.replace(/\s+/g, " ").slice(0, 150)}`; continue; }
    const j = JSON.parse(text), d = j.data || {};
    const list = [...(d.products || [])].map(slim).filter(p => p.name && p.link);
    result.cats[cat] = { products: list, footer: d.notices && d.notices.footer ? String(d.notices.footer).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 600) : "" };
    status.cats[cat] = list.length;
  } catch (e) { status.cats[cat] = "Fehler " + String(e.message).slice(0, 120); }
}
if (Object.keys(result.cats).length) fs.writeFileSync(new URL("financeads.json", OUT), JSON.stringify(result));
fs.writeFileSync(new URL("financeads-status.json", OUT), JSON.stringify(status, null, 1));
console.log("financeAds API:", JSON.stringify(status));

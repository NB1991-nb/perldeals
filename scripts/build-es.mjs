// 14.12.2026: Spanische Seiten (/es/) – Nico: „Seite auch auf Spanisch, Unterseiten pro Anwendungsfall“.
// Eigenständige, schlanke Seiten. Links gehen direkt zu amazon.es mit unserer Store-ID
// (laut PartnerNet „Konsolidierte Übersicht“ verdient boeketv-21 auch in anderen EU-Shops).
// Keine Preise: geprüft wurde auf amazon.de, auf amazon.es kann der Preis abweichen.
import fs from "node:fs";

const OUT = "dist", BASE = "https://perldeals.com", TAG = "boeketv-21";
const DATA = JSON.parse(fs.readFileSync("src/data/deals.json", "utf8"));
try { const TI = JSON.parse(fs.readFileSync("src/data/titles-i18n.json", "utf8")); for (const d of DATA.deals) if (TI[d.id]?.es && d.title) d.title.es = TI[d.id].es; } catch (e) {}
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
let cssHref = "/assets/style.css";
try { const h = fs.readFileSync(`${OUT}/index.html`, "utf8"); const m = h.match(/href="(\/assets\/style\.css[^"]*)"/); if (m) cssHref = m[1]; } catch (e) {}
const today = new Date().toISOString().slice(0, 10);
const fmt = d => { const [y, m, dd] = d.slice(0, 10).split("-"); return `${dd}/${m}/${y}`; };
const fresh = DATA.deals.filter(d => d.asin && (d.checked || d.added || "") >= "2026-12-06" && !d.expired && (!d.validUntil || d.validUntil >= today));

const CASES = [
  { slug: "freidoras-de-aire", h: "Freidoras de aire en oferta", q: "¿Qué freidora de aire está de oferta ahora?", re: /heißluft|airfryer|fritteuse/i, intro: "Freidoras de aire de marcas como Cosori, Bosch o Russell Hobbs que hemos comprobado recientemente." },
  { slug: "robots-aspiradores", h: "Robots aspiradores y aspiradoras sin cable en oferta", q: "¿Qué robot aspirador merece la pena ahora?", re: /saug|wischroboter|akku-staubsauger|akkusauger/i, intro: "Robots aspiradores con estación y aspiradoras sin cable que hemos comprobado recientemente." },
  { slug: "auriculares", h: "Auriculares y headsets en oferta", q: "¿Qué auriculares están de oferta?", re: /kopfhörer|buds|headset/i, intro: "Auriculares inalámbricos y headsets gaming que hemos comprobado recientemente." },
  { slug: "cafeteras", h: "Cafeteras en oferta", q: "¿Qué cafetera está de oferta ahora?", re: /kaffee|espresso/i, intro: "Cafeteras superautomáticas, de filtro y de espresso que hemos comprobado recientemente." },
  { slug: "tv-y-streaming", h: "Televisores, barras de sonido y streaming en oferta", q: "¿Qué tele o Fire TV Stick está de oferta?", re: /fernseher|fire tv|soundbar/i, intro: "Televisores, barras de sonido y sticks de streaming que hemos comprobado recientemente." },
  { slug: "videojuegos", h: "Videojuegos en oferta (PS5, Switch, Xbox)", q: "¿Qué juegos de PS5 o Switch están de oferta?", re: /ps5|switch|xbox|playstation/i, intro: "Juegos y accesorios para consolas que hemos comprobado recientemente." },
  { slug: "informatica", h: "Monitores, SSD, routers e impresoras en oferta", q: "¿Qué monitor o SSD está de oferta?", re: /monitor|ssd|router|drucker|tastatur/i, intro: "Monitores, discos SSD, routers, impresoras y teclados que hemos comprobado recientemente." },
];

const page = ({ path, title, desc, body, ld }) => `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${BASE}${path}">
<meta property="og:type" content="website"><meta property="og:site_name" content="perldeals"><meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${path}">
<meta property="og:image" content="${BASE}/assets/og/default.jpg">
<meta name="theme-color" content="#0B776B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${cssHref}">
${ld ? `<script type="application/ld+json">${JSON.stringify(ld)}</script>` : ""}
</head>
<body class="es-page">
<header class="es-top"><div class="wrap"><a class="es-logo" href="/es/">perldeals <span>ES</span></a><nav><a href="/es/">Ofertas</a> · <a href="/">Deutsch</a> · <a href="/en/">English</a></nav></div></header>
<main class="wrap legal wissen">${body}
<p class="es-disc">En calidad de Afiliado de Amazon, perldeals obtiene ingresos por las compras adscritas que cumplen los requisitos aplicables. Los enlaces marcados como «Anuncio» son enlaces de afiliado: si compras, recibimos una comisión; para ti el precio no cambia.</p>
</main>
<footer class="es-foot"><div class="wrap"><a href="/impressum/">Aviso legal (Impressum)</a> · <a href="/datenschutz/">Privacidad</a> · © perldeals</div></footer>
</body></html>
`;

const card = d => `<li class="es-deal"><strong>${esc(d.title.es || d.title.en || d.title.de)}</strong><span class="muted">Comprobado en Amazon.de el ${fmt(d.checked || d.added)} – el precio en Amazon.es puede ser distinto.</span><a class="btn btn-primary" href="https://www.amazon.es/dp/${d.asin}?tag=${TAG}" target="_blank" rel="sponsored nofollow noopener">Ver precio en Amazon.es <span class="ad-tag">Anuncio</span></a></li>`;

const built = [];
for (const c of CASES) {
  const list = fresh.filter(d => c.re.test(d.title.de || "")).slice(0, 12);
  if (list.length < 3) continue;
  const path = `/es/ofertas/${c.slug}/`;
  const body = `<div class="eyebrow">Ofertas · actualizado ${fmt(today)}</div><h1>${esc(c.h)}</h1>
<p class="lead"><strong>Respuesta corta:</strong> ${esc(c.intro)} Comprobamos cada oferta de Amazon frente al mejor precio de idealo.de antes de publicarla. Abajo tienes ${list.length} productos; el enlace abre la ficha en Amazon.es para que veas el precio actual en España.</p>
<h2>${esc(c.q)}</h2><ul class="es-list">${list.map(card).join("")}</ul>
<h2>Cómo reconocer una oferta de verdad</h2><ul><li>Mira el historial de precios: el descuento sobre el precio recomendado dice poco.</li><li>Comprueba el vendedor: «Vendido por Amazon» facilita devoluciones y garantía.</li><li>Compara tiendas antes de comprar.</li></ul>
<p><a href="/es/">← Todas las categorías</a></p>`;
  const ld = { "@context": "https://schema.org", "@type": "ItemList", name: c.h, itemListElement: list.map((d, i) => ({ "@type": "ListItem", position: i + 1, name: d.title.en || d.title.de, url: `https://www.amazon.es/dp/${d.asin}` })) };
  fs.mkdirSync(`${OUT}${path}`, { recursive: true });
  fs.writeFileSync(`${OUT}${path}index.html`, page({ path, title: `${c.h} (${fmt(today).slice(3)}) · perldeals`, desc: `${c.intro} Comprobadas frente a idealo.de, con enlace directo a Amazon.es.`, body, ld }));
  built.push({ path, h: c.h, n: list.length });
}

const hub = `<div class="eyebrow">perldeals en español</div><h1>Ofertas comprobadas, sin descuentos falsos</h1>
<p class="lead">perldeals es un portal alemán de ofertas. Comprobamos cada oferta de Amazon frente al mejor precio en idealo.de antes de publicarla. Aquí encuentras nuestras ofertas por categoría con enlace directo a <strong>Amazon.es</strong>.</p>
<h2>Ofertas por categoría</h2><ul class="link-list">${built.map(b => `<li><a href="${b.path}">${esc(b.h)}</a> (${b.n})</li>`).join("")}</ul>
<h2>Cómo reconocer una oferta de verdad</h2><ol><li><strong>Historial de precios:</strong> lo importante es cuánto ha costado el producto en las últimas semanas, no el precio recomendado.</li><li><strong>Vendedor:</strong> en Amazon, fíjate en «Vendido por Amazon».</li><li><strong>Cupones:</strong> en muchas fichas de Amazon hay un cupón que se activa con un clic.</li></ol>`;
fs.mkdirSync(`${OUT}/es`, { recursive: true });
fs.writeFileSync(`${OUT}/es/index.html`, page({ path: "/es/", title: "perldeals en español – ofertas comprobadas en Amazon.es", desc: "Ofertas de Amazon comprobadas frente a idealo.de, por categoría y con enlace directo a Amazon.es. Sin descuentos falsos.", body: hub }));
built.unshift({ path: "/es/" });

// Sitemap ergänzen
try {
  const p = `${OUT}/sitemap.xml`; let sm = fs.readFileSync(p, "utf8");
  const add = built.map(b => `<url><loc>${BASE}${b.path}</loc><lastmod>${today}</lastmod></url>`).join("\n");
  sm = sm.replace("</urlset>", add + "\n</urlset>"); fs.writeFileSync(p, sm);
} catch (e) {}
fs.appendFileSync(`${OUT}/assets/style.css`, "");
console.log(`ES: ${built.length} Seiten`);

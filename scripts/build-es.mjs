// 14.12.2026: Spanische Seiten (/es/) – Nico: „Seite auch auf Spanisch, Unterseiten pro Anwendungsfall“.
// 23.12.2026 (Nico: „baue es in verschiedenen Sprachen und baue es passend um“): gleicher Aufbau wie DE/EN
// (Kopfzeile, Menü, Karten, Deal-Seite), eigene Deal-Seiten /es/ofertas/<id>/ und sitemap-es.xml.
// Links gehen direkt zu amazon.es mit unserer Store-ID (laut PartnerNet „Konsolidierte Übersicht“ verdient
// boeketv-21 auch in anderen EU-Shops). Keine Euro-Preise: geprüft wurde auf amazon.de, auf amazon.es kann der Preis abweichen.
import fs from "node:fs";

const OUT = "dist", BASE = "https://perldeals.com", TAG = "boeketv-21";
const WA = "https://whatsapp.com/channel/0029VbDtsloHgZWfmyoCPe2q";
const DATA = JSON.parse(fs.readFileSync("src/data/deals.json", "utf8"));
let TI = {}; try { TI = JSON.parse(fs.readFileSync("src/data/titles-i18n.json", "utf8")); } catch (e) {}
for (const d of DATA.deals) { const t = TI[d.id]; if (t && d.title) { if (t.es) d.title.es = t.es; if (t.en && (!d.title.en || d.title.en === d.title.de)) d.title.en = t.en; } }
const esc = s => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Asset-Versionen aus der deutschen Startseite übernehmen (gleiches CSS/JS wie DE/EN)
let head = { css: "/assets/style.css", theme: "/assets/theme.js", app: "/assets/app.js" };
try { const h = fs.readFileSync(`${OUT}/index.html`, "utf8");
  for (const [k, re] of [["css", /href="(\/assets\/style\.css[^"]*)"/], ["theme", /src="(\/assets\/theme\.js[^"]*)"/], ["app", /src="(\/assets\/app\.js[^"]*)"/]]) { const m = h.match(re); if (m) head[k] = m[1]; } } catch (e) {}

const today = new Date().toISOString().slice(0, 10);
const fmt = d => { const [y, m, dd] = String(d).slice(0, 10).split("-"); return `${dd}/${m}/${y}`; };
const fmtShort = d => { const [, m, dd] = String(d).slice(0, 10).split("-"); return `${dd}/${m}`; };
const pct = d => Math.round((1 - d.now / d.was) * 100);
const live = d => !d.expired && (!d.validUntil || d.validUntil >= today);
const ES = DATA.deals.filter(d => d.asin && !d.shop && d.title && d.title.es && d.was > d.now && live(d))
  .sort((a, b) => String(b.added).localeCompare(String(a.added)));
const EN_OK = d => !!(d.title.en && d.title.en !== d.title.de && !/^auto-/.test(d.id));
const amzEs = d => `https://www.amazon.es/dp/${d.asin}?tag=${TAG}`;
const dealPath = d => `/es/ofertas/${d.id}/`;

const CATS = { audio: "Audio", tv: "TV y streaming", computer: "Informática", phone: "Móviles", home: "Hogar", kitchen: "Cocina", beauty: "Cuidado personal", toys: "Juguetes", sport: "Deporte", gaming: "Videojuegos", garden: "Jardín", tools: "Herramientas", smarthome: "Hogar inteligente", camera: "Fotografía", pets: "Mascotas", vegan: "Vegano", fashion: "Moda", speaker: "Altavoces", travel: "Viajes", baby: "Bebé", car: "Coche", office: "Oficina", food: "Alimentación" };
const catName = c => CATS[c] || "Otros";

const CASES = [
  { slug: "freidoras-de-aire", h: "Freidoras de aire en oferta", q: "¿Qué freidora de aire está de oferta ahora?", re: /heißluft|airfryer|fritteuse/i, intro: "Freidoras de aire de marcas como Cosori, Ninja o Russell Hobbs que hemos comprobado recientemente." },
  { slug: "robots-aspiradores", h: "Robots aspiradores y aspiradoras sin cable en oferta", q: "¿Qué robot aspirador merece la pena ahora?", re: /saug|wischroboter|akku-staubsauger|akkusauger/i, intro: "Robots aspiradores con estación y aspiradoras sin cable que hemos comprobado recientemente." },
  { slug: "auriculares", h: "Auriculares y headsets en oferta", q: "¿Qué auriculares están de oferta?", re: /kopfhörer|buds|headset|ohrhörer/i, intro: "Auriculares inalámbricos y headsets gaming que hemos comprobado recientemente." },
  { slug: "cafeteras", h: "Cafeteras y hervidores en oferta", q: "¿Qué cafetera o hervidor está de oferta ahora?", re: /kaffee|espresso|wasserkocher/i, intro: "Cafeteras, hervidores y máquinas de espresso que hemos comprobado recientemente." },
  { slug: "tv-y-streaming", h: "Televisores, barras de sonido y streaming en oferta", q: "¿Qué tele o Fire TV está de oferta?", re: /fernseher|fire tv|soundbar/i, intro: "Televisores, barras de sonido y dispositivos de streaming que hemos comprobado recientemente." },
  { slug: "videojuegos", h: "Videojuegos y juguetes en oferta", q: "¿Qué juegos o juguetes están de oferta?", re: /ps5|switch|xbox|playstation|lego|playmobil|hot wheels/i, intro: "Juegos, consolas, LEGO y juguetes que hemos comprobado recientemente." },
  { slug: "informatica", h: "Informática y smartwatches en oferta", q: "¿Qué monitor, SSD o smartwatch está de oferta?", re: /monitor|ssd|router|drucker|tastatur|smartwatch|patronen/i, intro: "Monitores, SSD, routers, impresoras y smartwatches que hemos comprobado recientemente." },
  { slug: "cuidado-personal", h: "Afeitado y cuidado personal en oferta", q: "¿Qué recortadora o maquinilla está de oferta?", re: /rasier|trimmer|multigroom|zahnbürste|aufsteckbürsten/i, intro: "Recortadoras, maquinillas y cepillos eléctricos que hemos comprobado recientemente." },
];

const nav = () => `<nav class="subnav" aria-label="Secciones"><div class="wrap"><details class="nav-dd"><summary>Ofertas</summary><div class="nav-panel"><a href="/es/">Todas las ofertas</a><a href="/es/ofertas/mas-del-50/">🔥 Más del 50 % de descuento</a>${CASES.map(c => `<a href="/es/ofertas/${c.slug}/">${esc(c.h.replace(/ en oferta$/, ""))}</a>`).join("")}</div></details><details class="nav-dd"><summary>Idioma</summary><div class="nav-panel"><a href="/" hreflang="de" lang="de">Deutsch</a><a href="/en/" hreflang="en" lang="en">English</a><a href="/es/" hreflang="es" lang="es">Español</a></div></details><a href="${WA}" target="_blank" rel="noopener" class="wa-nav" aria-label="Canal de WhatsApp">📲<span class="wa-t"> WhatsApp</span></a></div></nav>`;

const SVG_SEARCH = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>`;
const SVG_MOON = `<svg class="i-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>`;
const SVG_SUN = `<svg class="i-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;

const GUIDE_IDS = new Set(Object.keys(JSON.parse(fs.readFileSync("src/data/guides.json", "utf8"))));
const isAuto = d => !GUIDE_IDS.has(d.id) && (/^auto-/.test(d.id) || /Amazon-API/.test((d.note && d.note.de) || ""));
const page = ({ path, title, desc, body, ld = [], alts = {}, image = "/assets/og/default.jpg", bodyClass = "", gno = false }) => {
  const altLinks = Object.keys(alts).length ? Object.entries({ ...alts, es: path }).map(([l, h]) => `<link rel="alternate" hreflang="${l}" href="${BASE}${h}">`).join("\n") + (alts.de ? `\n<link rel="alternate" hreflang="x-default" href="${BASE}${alts.de}">` : "") : "";
  const sw = alts.de || "/";
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${gno ? '<meta name="googlebot" content="noindex, follow">\n' : ""}<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
<link rel="canonical" href="${BASE}${path}">
${altLinks}
<meta property="og:type" content="website"><meta property="og:site_name" content="perldeals"><meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${BASE}${path}">
<meta property="og:image" content="${/^https?:/.test(image) ? image : BASE + image}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#0B776B">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="${head.css}">
<script src="${head.theme}"></script>
${ld.map(o => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, "\\u003c")}</script>`).join("\n")}
</head>
<body class="${bodyClass}">
<a class="skip" href="#main">Ir al contenido</a>
<header class="top">
  <div class="wrap">
    <a class="logo" href="/es/" aria-label="perldeals"><span class="pearl" aria-hidden="true"></span><span class="word">perldeals</span></a>
    <form class="search" id="search-form" role="search" action="/es/" method="get">${SVG_SEARCH}<input id="q" name="q" type="search" placeholder="Buscar …" aria-label="Buscar ofertas" autocomplete="off" maxlength="80"></form>
    <a class="icon-btn" href="${sw}" hreflang="de" lang="de" aria-label="Deutsche Version">DE</a>
    <button class="icon-btn" id="theme-toggle" type="button" aria-label="Cambiar modo claro u oscuro">${SVG_MOON}${SVG_SUN}</button>
  </div>
  ${nav()}
</header>
<main id="main">
${body}
</main>
<footer>
  <div class="wrap">
    <p class="disclosure"><b>Aviso publicitario:</b> Los enlaces marcados como «Anuncio» son enlaces de afiliado. En calidad de Afiliado de Amazon, perldeals obtiene ingresos por las compras adscritas que cumplen los requisitos aplicables. Para ti el precio no cambia.</p>
    <p class="disclosure"><a href="/es/">Ofertas</a> · <a href="/">Deutsch</a> · <a href="/en/">English</a> · <a href="/impressum/">Aviso legal (Impressum)</a> · <a href="/datenschutz/">Privacidad</a> · © 2026 perldeals</p>
  </div>
</footer>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="${head.app}" defer></script>
</body></html>
`;
};

const PC = globalThis.PD_CATS || {};
const icon = (cat, size = 64) => PC[cat] && PC[cat].icon ? `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PC[cat].icon}</svg>` : "";
const pic = (d, size = 64) => d.img && d.img.src ? `<img src="${esc(d.img.src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"${d.img.w ? ` width="${d.img.w}" height="${d.img.h}"` : ""}>` : icon(d.cat, size);
const card = d => `<li class="card" data-id="${d.id}" data-cat="${d.cat}" data-added="${d.added}" data-disc="${pct(d)}" data-text="${esc((d.title.es + " " + (d.brand || "")).toLowerCase())}">
    <a class="visual" href="${dealPath(d)}" tabindex="-1" aria-hidden="true">${pic(d)}<span class="brand">${esc(d.brand || "")}</span><span class="disc" title="último descuento registrado">−${pct(d)}%*</span></a>
    <div class="card-body">
      <div class="meta"><span>${esc(catName(d.cat))}</span><span>·</span><span>Amazon</span><span>·</span><time datetime="${d.added}">${fmt(d.added)}</time></div>
      <h3><a href="${dealPath(d)}">${esc(d.title.es)}</a></h3>
      <div class="price"><span class="now np">Último descuento: −${pct(d)} % (${fmtShort(d.checked || d.added)})</span><span class="save np-note">Precio actual solo en Amazon.es</span></div>
      <div class="card-foot"><a class="btn btn-primary" href="${amzEs(d)}" target="_blank" rel="sponsored nofollow noopener">Ver en Amazon.es <span class="ad-tag">Anuncio</span></a></div>
    </div>
  </li>`;
const grid = list => `<ul class="grid">${list.map(card).join("")}</ul>`;
const write = (path, html) => { fs.mkdirSync(`${OUT}${path}`, { recursive: true }); fs.writeFileSync(`${OUT}${path}index.html`, html); };
const built = [];

// Deal-Seiten
for (const d of ES) {
  const path = dealPath(d), t = d.title.es, p = pct(d);
  const alts = { de: `/deals/${d.id}/`, ...(EN_OK(d) ? { en: `/en/deals/${d.id}/` } : {}) };
  const rel = ES.filter(x => x.id !== d.id && x.cat === d.cat).slice(0, 6);
  const body = `<div class="wrap">
    <ol class="crumbs"><li><a href="/es/">Inicio</a></li><li><span>${esc(catName(d.cat))}</span></li><li><span aria-current="page">${esc(t)}</span></li></ol>
    <div class="p-hero">
      <div>
        <div class="eyebrow">Oferta · ${esc(catName(d.cat))} · ${esc(d.brand || "")}</div>
        <h1>${esc(t)}</h1>
        <div class="updated"><span>Comprobado en Amazon.de el ${fmt(d.checked || d.added)}</span><span>ASIN <span class="mono">${esc(d.asin)}</span></span></div>
        <div class="answer"><h2>Lo esencial</h2><p>${esc(t)} se registró el ${fmtShort(d.checked || d.added)} con un ${p} % de descuento en Amazon.de. En Amazon.es el precio y la disponibilidad pueden ser distintos: comprueba el precio actual directamente en Amazon.es. Los precios de Amazon cambian a menudo varias veces al día.</p></div>
      </div>
      <aside class="buybox" aria-label="Detalles">
        <div class="visual">${pic(d, 80)}<span class="brand">${esc(d.brand || "")}</span><span class="disc" title="último descuento registrado">−${p}%*</span></div>
        <div class="buybox-body">
          <div class="price"><span class="now np">Último descuento: −${p} % (${fmtShort(d.checked || d.added)})</span><span class="save np-note">Precio actual solo en Amazon.es</span></div>
          <a class="btn btn-primary" href="${amzEs(d)}" target="_blank" rel="sponsored nofollow noopener">Ver en Amazon.es <span class="ad-tag">Anuncio</span></a>
          <div class="stamp">* Descuento registrado en Amazon.de el ${fmt(d.checked || d.added)}. Los precios pueden cambiar. Si compras a través de este enlace, recibimos una comisión; para ti el precio no cambia.</div>
        </div>
      </aside>
    </div>
    ${rel.length ? `<section class="section"><h2>Ofertas parecidas</h2>${grid(rel)}</section>` : ""}
  </div>`;
  const gno = true; // 27.12.: spanische Deal-Seiten nur für Google noindex (0 Einblendungen); vorher isAuto(d), wie DEAL_IDX in build.mjs
  const ld = [{ "@context": "https://schema.org", "@type": "Product", name: t, brand: d.brand ? { "@type": "Brand", name: d.brand } : undefined, sku: d.asin, ...(d.img && d.img.src ? { image: d.img.src } : {}) }];
  write(path, page({ path, title: `${t.length > 52 ? t.slice(0, 50).replace(/\s+\S*$/, "") + " …" : t} −${p} % · perldeals`, desc: `${t}: último descuento registrado −${p} % (${fmtShort(d.checked || d.added)}). Comprueba el precio actual en Amazon.es.`, body, ld, alts, image: d.img && d.img.src ? d.img.src : undefined, gno }));
  built.push({ path, alts, gno });
}

// Kategorie-Seiten
const listPage = (path, h, intro, list, q) => {
  const body = `<div class="wrap"><div class="feed-head" style="display:block"><div class="eyebrow">Ofertas · actualizado ${fmt(today)}</div><h1>${esc(h)}</h1>
<p class="lead"><strong>Respuesta corta:</strong> ${esc(intro)} Abajo tienes ${list.length} productos; el enlace abre la ficha en Amazon.es para que veas el precio actual en España.</p></div>
${q ? `<h2>${esc(q)}</h2>` : ""}${grid(list)}
<section class="section"><h2>Cómo reconocer una oferta de verdad</h2><ul><li>Mira el historial de precios: el descuento sobre el precio recomendado dice poco.</li><li>Comprueba el vendedor: «Vendido por Amazon» facilita devoluciones y garantía.</li><li>Compara tiendas antes de comprar.</li></ul></section></div>`;
  const ld = [{ "@context": "https://schema.org", "@type": "ItemList", name: h, itemListElement: list.slice(0, 30).map((d, i) => ({ "@type": "ListItem", position: i + 1, name: d.title.es, url: `${BASE}${dealPath(d)}` })) }];
  write(path, page({ path, title: `${h} (${fmt(today).slice(3)}) · perldeals`, desc: `${intro} Con enlace directo a Amazon.es.`, body, ld }));
  built.push({ path });
};
for (const c of CASES) { const list = ES.filter(d => c.re.test(d.title.de || "")); if (list.length >= 3) listPage(`/es/ofertas/${c.slug}/`, c.h, c.intro, list, c.q); }
{ const list = ES.filter(d => pct(d) >= 50); if (list.length >= 3) listPage("/es/ofertas/mas-del-50/", "Ofertas con más del 50 % de descuento", "Productos de Amazon con un descuento registrado de al menos el 50 %.", list); }

// Startseite
{
  const body = `<div class="wrap"><div class="feed-head" style="display:block"><div class="eyebrow">${fmt(today)} · ${ES.length} ofertas comprobadas</div><h1>Solo las perlas entre las ofertas.</h1>
<p class="lead">Comprobamos cada descuento frente al historial de precios y otras tiendas antes de publicarlo. Aquí tienes nuestras ofertas de Amazon con enlace directo a <strong>Amazon.es</strong>.</p>
<p>${CASES.map(c => `<a class="btn btn-ghost" href="/es/ofertas/${c.slug}/">${esc(c.h.replace(/ en oferta$/, ""))}</a>`).join(" ")}</p></div>
<h2>Ofertas actuales</h2>${grid(ES)}</div>`;
  write("/es/", page({ path: "/es/", title: "perldeals en español – ofertas comprobadas en Amazon.es", desc: "Ofertas de Amazon comprobadas frente al historial de precios, con enlace directo a Amazon.es. Sin descuentos falsos.", body, alts: { de: "/", en: "/en/" } }));
  built.unshift({ path: "/es/", alts: { de: "/", en: "/en/" } });
}

// sitemap-es.xml
{
  const x = b => `<url><loc>${BASE}${b.path}</loc><lastmod>${today}</lastmod>${b.alts ? Object.entries({ ...b.alts, es: b.path }).map(([l, h]) => `<xhtml:link rel="alternate" hreflang="${l}" href="${BASE}${h}"/>`).join("") + `<xhtml:link rel="alternate" hreflang="x-default" href="${BASE}${b.alts.de}"/>` : ""}</url>`;
  fs.writeFileSync(`${OUT}/sitemap-es.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${built.filter(b => !b.gno).map(x).join("\n")}\n</urlset>\n`);
}
console.log(`ES: ${built.length} Seiten (${ES.length} Deals)`);

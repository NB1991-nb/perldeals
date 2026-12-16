// Sichtprüfung (Nico 16.12.: „alles, was du erstellt hast, selber nachher noch mal ansehen“):
// rendert Seiten aus ./dist in Hell- UND Dunkelmodus, meldet Text mit zu wenig Kontrast (< 3:1) und macht Screenshots.
// Aufruf: node ops/tools/kontrast-check.mjs /gutscheine/amazon/ /geld/ ...
import { createRequire } from "node:module"; const { chromium } = createRequire("/opt/npm-tools/node_modules/")("playwright");
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const root = path.resolve("dist"), out = "/tmp/claude-0/check"; fs.mkdirSync(out, { recursive: true });
const types = { ".html":"text/html", ".css":"text/css", ".js":"text/javascript", ".svg":"image/svg+xml", ".woff2":"font/woff2", ".jpg":"image/jpeg", ".png":"image/png", ".webp":"image/webp", ".json":"application/json" };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); let f = path.join(root, p); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, "index.html"); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": types[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); }).listen(8765);
const pages = process.argv.slice(2).length ? process.argv.slice(2) : ["/", "/gutscheine/amazon/", "/gutscheine/lampenwelt/"];
const b = await chromium.launch(); let bad = 0;
for (const scheme of ["light", "dark"]) {
  const ctx = await b.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 900 } });
  const pg = await ctx.newPage();
  for (const u of pages) {
    await pg.goto("http://localhost:8765" + u, { waitUntil: "load" }).catch(() => {});
    const res = await pg.evaluate(() => {
      const rgb = s => { const n = (s.match(/[\d.]+/g) || []).map(Number); if (/^color\(srgb/.test(s)) { const [r, g, b, a] = n; return a === undefined ? [r * 255, g * 255, b * 255] : [r * 255, g * 255, b * 255, a]; } return n; };
      const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
      const bg = el => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > .5)) return c.slice(0, 3); if (getComputedStyle(e).backgroundImage !== "none") return null; } return [255, 255, 255]; };
      const out = [];
      for (const el of document.querySelectorAll("body *")) {
        if (!el.childNodes.length || ![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const cs = getComputedStyle(el), r = el.getBoundingClientRect();
        if (cs.visibility === "hidden" || cs.display === "none" || r.width < 2 || +cs.opacity < .2) continue;
        const B = bg(el); if (!B) continue; const F = rgb(cs.color).slice(0, 3);
        const L1 = lum(F), L2 = lum(B), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05);
        if (ratio < 3) out.push(`${ratio.toFixed(1)} ${el.tagName.toLowerCase()}.${(el.className || "").toString().split(" ")[0]} "${el.textContent.trim().slice(0, 40)}"`);
      }
      return [...new Set(out)].slice(0, 15);
    });
    const shot = `${out}/${scheme}${u.replace(/\W+/g, "_")}.png`; await pg.screenshot({ path: shot });
    if (res.length) { bad++; console.log(`✗ ${scheme} ${u}\n  ` + res.join("\n  ")); } else console.log(`✓ ${scheme} ${u}`);
  }
  await ctx.close();
}
await b.close(); srv.close(); process.exit(bad ? 1 : 0);

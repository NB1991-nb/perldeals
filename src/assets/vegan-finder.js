/* Vegan-Finder (26.12.2026): sucht in unserer Wissensbasis, in geprüften eigenen Produkten und im Open-Food-Facts-Vorrat; fehlt etwas, live über /api/vegan.php.
   Alle Texte aus Datenbanken werden nur als Text eingesetzt. */
(function () {
  "use strict";
  var form = document.getElementById("vf-form"); if (!form) return;
  var inp = document.getElementById("vf-q"), out = document.getElementById("vf-out"), tag = form.getAttribute("data-tag"), DB = null, run = 0, typing = false, key = "", last = "", timer = 0, net = 0;
  var STOP = /^(vegan\w*|pflanzlich\w*|alternative\w*|ersatz|ersetzen|statt|ohne|mit|zu|zum|zur|f(ü|ue)r|der|die|das|den|dem|ein|eine|einen|einem|ist|sind|gibt|es|was|welche\w*|kann|ich|man|suche|finde|bitte|und|oder|von|in|im|als|wie|wo|kaufen|nehmen|marke|produkt\w*)$/;
  var PLANT = /^(mandel|erdnuss|kokos|hafer|soja|reis|cashew|nuss|haselnuss|kakao|shea|hanf|erbsen|dinkel|kürbiskern|sesam|tofu)/;
  // kleiner Assistent: idle → listen (beim Tippen) → search → happy bzw. sorry
  var bot = document.getElementById("vf-bot"), botT = 0;
  function mood(m, back) { if (!bot) return; clearTimeout(botT); bot.setAttribute("data-s", m); if (back) botT = setTimeout(function () { bot.setAttribute("data-s", "idle"); }, back); }
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  // Wo das Original keine sinnvollen Treffer bringt, suchen wir bei Amazon gleich nach dem Ersatz
  var SYN = { butter: "margarine", milch: "haferdrink", kuhmilch: "haferdrink", vollmilch: "haferdrink", fleisch: "sojaschnetzel", "hähnchen": "sojaschnetzel", huhn: "sojaschnetzel", geschnetzeltes: "sojaschnetzel", fisch: "thunfisch ersatz", "fischstäbchen": "thunfisch ersatz", lachs: "thunfisch ersatz", leder: "kunstleder tasche", eier: "ei-ersatz", ei: "ei-ersatz", "rührei": "ei-ersatz", "fischöl": "omega 3 algenöl", whey: "proteinpulver" };
  function norm(s) { return String(s).toLowerCase().replace(/[^a-zäöüß0-9 -]+/g, " ").replace(/\s+/g, " ").trim(); }
  function link(href, text, ad, cls) { var a = el("a", cls || "", text); a.href = href; if (ad) { a.target = "_blank"; a.rel = "sponsored nofollow noopener"; a.appendChild(document.createTextNode(" ")); a.appendChild(el("span", "ad-tag", "Anzeige")); } return a; }
  function amz(q) { return "https://www.amazon.de/s?k=" + encodeURIComponent(q) + "&tag=" + tag; }
  function euro(n) { return n.toLocaleString("de-DE", { style: "currency", currency: "EUR" }); }
  function load() { return DB ? Promise.resolve(DB) : fetch("/data/vegan-finder.json").then(function (r) { return r.json(); }).then(function (j) { return DB = j; }); }

  // bestes Thema: längstes Suchwort, das als ganzes Wort oder (ab 5 Buchstaben) am Ende eines zusammengesetzten Worts vorkommt
  function topic(q) {
    key = ""; var best = null, len = 0, W = q.split(" ");
    DB.items.forEach(function (t) { t.k.forEach(function (k) {
      var hit = (" " + q + " ").indexOf(" " + k + " ") >= 0 || (k.length >= 4 && W.some(function (w) { return w === k + "n" || w === k + "e" || w === k + "s" || w === k + "er" || (k.length >= 5 && w.length > k.length && w.slice(-k.length) === k && !PLANT.test(w)); }));
      if (hit && k.length > len) { best = t; len = k.length; key = k; }
    }); });
    // beim Tippen reicht der Wortanfang („Schoko“ → Schokolade)
    if (!best && typing && q.length >= 2) DB.items.forEach(function (t) { t.k.forEach(function (k) { if (k.indexOf(q) === 0 && (!best || k.length < len)) { best = t; len = k.length; } }); });
    return best;
  }
  var EIGEN = [[/\bdm(bio)?\b/, "dm"], [/\baldi\b|my vay|mein veggie tag/, "Aldi"], [/\bedeka\b|my veggie/, "Edeka"], [/\brewe\b|\bja!/, "Rewe"], [/kaufland|k-take|k take|k-bio/, "Kaufland"], [/\blidl\b|vemondo|milbona/, "Lidl"], [/\bnetto\b|biobio/, "Netto"], [/\bpenny\b|food for future/, "Penny"], [/enerbio|rossmann/, "Rossmann"], [/\bspar\b/, "Spar"], [/müller bio/, "Müller"]];
  function eigen(p) { var x = (p.b + " " + p.n).toLowerCase(); for (var i = 0; i < EIGEN.length; i++) if (EIGEN[i][0].test(x)) return EIGEN[i][1]; return ""; }
  function img(src) {
    var w = el("span", "vf-img"); if (!src) return null;
    var i = el("img"); i.src = src; i.alt = ""; i.loading = "lazy"; i.decoding = "async"; i.referrerPolicy = "no-referrer";
    i.onerror = function () { w.remove(); }; w.appendChild(i); return w;
  }
  function put(li, src) { var w = img(src); if (w) li.appendChild(w); }
  function badge(ok, text) {
    var b = el("span", "vf-b " + (ok ? "vf-ok" : "vf-un"));
    if (ok) { var N = "http://www.w3.org/2000/svg", s = document.createElementNS(N, "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
      ["M20.5 3.5C11 3 4.5 7.5 4.5 14.2c0 3.6 2.6 6.300 6.200 6.300 7 0 10.300-7 9.800-17z", "M8.200 13.200l2.700 2.900 5-6"].forEach(function (d, i) { var p = document.createElementNS(N, "path"); p.setAttribute("d", d); p.setAttribute("class", i ? "vl-b" : "vl-a"); s.appendChild(p); }); b.appendChild(s); }
    b.appendChild(document.createTextNode(text)); return b;
  }
  function own(p) {
    var li = el("li", "vf-card"), ok = p.s === "ok"; put(li, p.im);
    li.appendChild(badge(ok, ok ? "Vegan laut Shop" : "Bitte prüfen"));
    li.appendChild(el("strong", "", p.t));
    li.appendChild(el("span", "vf-m", p.sh + (p.p ? " · " + euro(p.p) : "")));
    if (p.n) li.appendChild(el("p", "vf-note", p.n));
    var b = el("p", "vf-go"); b.appendChild(link(p.u, "Zum Angebot", false, "btn btn-primary")); li.appendChild(b); return li;
  }
  function food(p, ok) {
    var li = el("li", "vf-card"); put(li, p.i ? "/api/vegan-bild.php?p=" + encodeURIComponent(p.i) : "");
    li.appendChild(badge(ok, ok ? "Vegan gekennzeichnet" : "Unklar"));
    li.appendChild(el("strong", "", p.n));
    li.appendChild(el("span", "vf-m", [p.b, p.q].filter(Boolean).join(" · ")));
    if (!ok) li.appendChild(el("p", "vf-note", p.l ? "Als vegan gekennzeichnet, aber die Zutatenliste ließ sich nicht prüfen." : "Ohne Vegan-Kennzeichnung. Nur nach der Zutatenliste vegan."));
    var b = el("p", "vf-go");
    // Eigenmarken gibt es nur im jeweiligen Markt, dort hilft kein Amazon-Link
    var shop = eigen(p);
    if (shop) li.appendChild(el("span", "vf-m", "Eigenmarke, erhältlich bei " + shop));
    else b.appendChild(link(amz((p.b && p.n.toLowerCase().indexOf(p.b.toLowerCase()) < 0 ? p.b + " " : "") + p.n), "Bei Amazon suchen", true, "btn btn-ghost"));
    var s = el("a", "vf-src", "Zutaten ansehen"); s.href = "https://de.openfoodfacts.org/produkt/" + encodeURIComponent(p.c); s.target = "_blank"; s.rel = "nofollow noopener"; b.appendChild(s);
    li.appendChild(b); return li;
  }
  function amzCard(p, care) {
    var li = el("li", "vf-card"); put(li, p.im);
    if (p.v) li.appendChild(badge(p.v === 2, p.v === 2 ? "Vegan laut Anbieter" : "Bitte prüfen"));
    else li.appendChild(el("span", "vf-b " + (p.m ? "vf-ne" : "vf-un"), p.m ? "Genanntes Material: " + p.m : "Material nicht genannt"));
    var t = el("strong", "", p.t.length > 95 ? p.t.slice(0, 95).replace(/\s+\S*$/, "") + " …" : p.t); t.title = p.t; li.appendChild(t);
    li.appendChild(el("span", "vf-m", [p.b, p.p ? euro(p.p) : ""].filter(Boolean).join(" · ")));
    if (p.v === 0) li.appendChild(el("p", "vf-note", p.m ? "Der Anbieter nennt kein tierisches Material, aber auch keine Vegan-Angabe." : "Keine Vegan-Angabe. Frag vor dem Kauf nach dem Material."));
    if (p.v === 1) li.appendChild(el("p", "vf-note", "„Vegan“ steht nur in der Beschreibung, nicht im Titel."));
    if (care) li.appendChild(el("p", "vf-note", "Ob die Marke auf Tierversuche verzichtet, haben wir nicht geprüft."));
    var b = el("p", "vf-go"); b.appendChild(link("https://www.amazon.de/dp/" + encodeURIComponent(p.a) + "?tag=" + tag, "Bei Amazon ansehen", true, "btn btn-primary")); li.appendChild(b); return li;
  }
  function api(path, body) {
    return fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", body: JSON.stringify(body) }).then(function (r) { return r.json(); }).catch(function () { return { ok: false }; });
  }
  function amzSec(j, care, h) { return sec(h || "Bei Amazon", j.items.map(function (p) { return amzCard(p, care); }), "Preise inkl. MwSt., ggf. zzgl. Versand, Stand " + j.at + ". Sie können sich geändert haben."); }
  function sec(h, items, sub) { var s = el("section", "vf-sec"); s.appendChild(el("h2", "", h)); if (sub) s.appendChild(el("p", "vf-sub", sub)); var u = el("ul", "vf-grid"); items.forEach(function (i) { u.appendChild(i); }); s.appendChild(u); return s; }

  function stock(t, words) {
    var L = [], seen = {};
    var keys = t && t.o && t.o.length ? t.o : Object.keys(DB.food).filter(function (k) { return words.some(function (w) { return w === k || w === k + "n" || w === k + "s" || (k.length > 4 && w.slice(-k.length) === k) || (typing && w.length >= 3 && k.indexOf(w) === 0); }); });
    // je Suchwort abwechselnd, damit die Auswahl gemischt ist
    for (var i = 0; i < 10; i++) keys.forEach(function (k) { var p = (DB.food[k] || [])[i]; if (p && !seen[p.c]) { seen[p.c] = 1; L.push(p); } });
    return L.filter(function (p) { return !eigen(p); }).concat(L.filter(eigen));
  }
  // höchstens 9: zuerst Marken, dazu bis zu drei Eigenmarken aus dem Supermarkt
  function mix(S) { var a = S.filter(function (p) { return !eigen(p); }), e = S.filter(eigen); return a.slice(0, Math.max(6, 9 - e.length)).concat(e).slice(0, 9); }
  // Jedes Suchwort muss vorkommen, kurze Wörter nur als ganzes Wort. Sonst brachte „axt schutz“ einen Sonnenschutz.
  function passt(t, w) { return (" " + t + " ").indexOf(" " + w + " ") >= 0 || (w.length >= 5 && t.indexOf(w) >= 0) || t.split(" ").some(function (x) { return x === w + "n" || x === w + "e" || x === w + "s" || (w.length >= 3 && x + "n" === w); }); }
  function answer(raw) {
    clearTimeout(net);
    var id = ++run, q = norm(raw), words = q.split(" ").filter(function (w) { return w.length > 1 && !STOP.test(w); }), t = topic(q);
    out.textContent = ""; out.hidden = false; mood("search");
    if (!words.length && !t) { out.appendChild(el("p", "vf-say", "Sag mir ein Produkt, zum Beispiel Milch, Gummibärchen oder Lederschuhe.")); mood("idle"); return; }
    var say = el("div", "vf-say");
    if (t) {
      say.appendChild(el("h2", "", t.t + ": " + (/^(Obst|Pflanzendrinks|Kaffee|Nudeln|Brot|Kreatin)/.test(t.t) ? "darauf kommt es an" : "das kannst du stattdessen nehmen")));
      say.appendChild(el("p", "", t.w));
      var u = el("ul"); t.a.forEach(function (a) { u.appendChild(el("li", "", a)); }); say.appendChild(u);
      if (t.i) say.appendChild(el("p", "vf-tip", t.i));
      var b = el("p", "vf-go");
      if (t.g) { var g = el("a", "btn btn-ghost", "Ratgeber dazu lesen"); g.href = t.g; b.appendChild(g); }
      if (t.q) b.appendChild(link(amz(t.q), "Auswahl bei Amazon", true, "btn btn-ghost"));
      if (b.firstChild) say.appendChild(b);
      if (t.q) say.appendChild(el("p", "vf-sub", "Bei Amazon stehen auch Produkte, die wir nicht geprüft haben."));
      out.appendChild(say);
    }
    var mine = DB.own.filter(function (p) { return t ? p.k.indexOf(t.t) >= 0 : words.every(function (w) { return passt(norm(p.t), w); }); })
      .sort(function (a, b) { return (a.s === "ok" ? 0 : 2) - (b.s === "ok" ? 0 : 2) + (a.sh === "Amazon" ? 0 : 1) - (b.sh === "Amazon" ? 0 : 1); }).slice(0, 6);
    // Amazon zuerst (Nico 26.12.): Platz oben freihalten, die Treffer kommen live
    var slot = el("div", "vf-slot"); slot.appendChild(el("p", "vf-wait", "Ich suche passende vegane Produkte bei Amazon …")); out.appendChild(slot);
    if (mine.length) out.appendChild(sec("Von uns geprüfte Produkte", mine.map(own)));
    var noFood = t && t.c !== "food", S = noFood ? [] : stock(t, words);
    if (S.length) out.appendChild(sec("Vegan gekennzeichnete Lebensmittel", mix(S).map(function (p) { return food(p, true); }), "Aus der offenen Datenbank Open Food Facts, Stand " + DB.stand + "."));
    if (t && t.m) {
      var word = words.filter(function (w) { return t.k.some(function (k) { return k === w || w.slice(-k.length) === k; }); })[0] || t.k[0];
      out.appendChild(sec("Vegane Marken ohne Tierversuche", t.m.map(function (m) {
        var li = el("li", "vf-card"); li.appendChild(badge(true, "Marke geprüft")); li.appendChild(el("strong", "", m));
        var b = el("p", "vf-go"); b.appendChild(link(amz(m + " " + word), "Bei Amazon suchen", true, "btn btn-ghost")); li.appendChild(b); return li;
      }), "Achte in den Treffern darauf, dass wirklich diese Marke auf dem Produkt steht."));
    }
    var tail = el("div"); out.appendChild(tail);
    var care = !!(t && t.c === "care"), own1 = words.join(" ").slice(0, 60);
    var term = t && SYN[key] ? SYN[key] : t ? (key.length >= 4 ? key : String(t.q || own1).replace(/\bvegan\w*\b/gi, "").trim() || own1) : own1;
    var kind = t ? t.c : "", lab = kind === "food" || kind === "care";
    function end(empty) {
      mood(empty ? "sorry" : "happy", empty ? 0 : 2600);
      var e = el("div", "vf-say vf-deep"); e.appendChild(el("h2", "", empty ? (t ? "Noch kein passendes Produkt gefunden" : "Dazu habe ich auf Anhieb nichts Passendes") : "Nicht das Richtige dabei?"));
      e.appendChild(el("p", "", lab ? "Die genaue Analysesuche sieht mehr Amazon-Produkte durch und zeigt nur solche mit Vegan-Angabe." : "Die genaue Analysesuche sieht mehr Amazon-Produkte durch, prüft Titel und Beschreibung und lässt alles weg, was tierisches Material nennt."));
      var p = el("p", "vf-go"), b = el("button", "btn " + (empty ? "btn-primary" : "btn-ghost"), "Genaue Analysesuche starten"); b.type = "button"; p.appendChild(b); e.appendChild(p); tail.appendChild(e);
      b.addEventListener("click", function () {
        var ST = ["Ich durchsuche Amazon …", "Ich prüfe Material und Angaben …", "Ich sortiere Unpassendes aus …"], n = 0;
        b.disabled = true; b.textContent = ST[0]; mood("search"); var iv = setInterval(function () { b.textContent = ST[++n % 3]; }, 1700);
        api("/api/vegan-amazon.php", { q: own1 || term, tief: 1, nur: lab ? 1 : 0, locker: lab ? 1 : 0 }).then(function (j) {
          clearInterval(iv); if (id !== run) return; var ok = j.ok && j.items.length; mood(ok ? "happy" : "sorry", ok ? 2600 : 0); e.textContent = "";
          if (ok) { var r = amzSec(j, care, "Ergebnis der Analysesuche"); if (slot.parentNode) { slot.textContent = ""; slot.appendChild(r); e.remove(); } else tail.replaceChild(r, e); if (empty) last1(); r.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); return; }
          e.appendChild(el("h2", "", j.ok ? "Auch die genaue Suche hat nichts Passendes gefunden" : "Die Suche ist gerade überlastet"));
          e.appendChild(el("p", "", j.ok ? "Wir haben den Suchbegriff notiert und suchen selbst weiter. Schau später noch einmal vorbei." : "Versuch es in einer Minute noch einmal."));
          var g = el("p", "vf-go"); g.appendChild(link(amz(own1 || term), "Selbst bei Amazon suchen", true, "btn btn-ghost")); e.appendChild(g);
          e.appendChild(el("p", "vf-sub", "Diese Treffer haben wir nicht geprüft."));
        });
      });
      if (!empty) last1();
    }
    function last1() { tail.appendChild(el("p", "vf-last", "Bitte schau vor dem Kauf noch einmal auf die Produktinformationen. Rezepturen, Sorten und Materialien können sich ändern.")); }
    if (term.length < 3) { slot.remove(); return end(!typing && !mine.length && !S.length); }
    // beim Tippen erst fragen, wenn kurz Pause ist
    net = setTimeout(function () {
      api("/api/vegan-amazon.php", { q: term, locker: t ? 1 : 0 }).then(function (j) {
        if (id !== run) return; slot.textContent = "";
        var n = j.ok ? j.items.length : 0; if (n) slot.appendChild(amzSec(j, care)); else slot.remove();
        if (noFood || S.length + n >= 3) return end(!n && !mine.length && !S.length);
        var wait = el("p", "vf-wait", "Ich suche weiter bei Lebensmitteln …"); tail.appendChild(wait);
        api("/api/vegan.php", { q: own1 || term }).then(function (f) {
          if (id !== run) return; wait.remove();
          var have = {}; S.forEach(function (p) { have[p.c] = 1; });
          var a = (f.safe || []).filter(function (p) { return !have[p.c]; }), m = f.maybe || [];
          if (a.length) tail.appendChild(sec("Live gefunden: vegan gekennzeichnet", a.map(function (p) { return food(p, true); }), "Gerade bei Open Food Facts nachgeschlagen."));
          if (m.length) tail.appendChild(sec("Unklar: bitte selbst prüfen", m.map(function (p) { return food(p, false); })));
          end(!n && !mine.length && !S.length && !a.length);
        });
      });
    }, typing ? 700 : 0);
  }
  function go(v) { clearTimeout(timer); typing = false; last = norm(v); inp.value = v; load().then(function () { answer(v); document.body.classList.add("vf-has"); out.focus({ preventScroll: true }); form.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); })
    .catch(function () { out.hidden = false; out.textContent = "Das hat gerade nicht geklappt. Lade die Seite bitte neu."; }); }
  inp.addEventListener("focus", load, { once: true });
  inp.addEventListener("input", function () {
    clearTimeout(timer); mood("listen", 1500);
    timer = setTimeout(function () {
      var v = inp.value, q = norm(v); if (q === last) return; last = q;
      if (q.length < 2) { mood("idle"); run++; clearTimeout(net); out.hidden = true; out.textContent = ""; return; }
      load().then(function () { typing = true; answer(v); document.body.classList.add("vf-has"); }).catch(function () {});
    }, 160);
  });
  form.addEventListener("submit", function (e) { e.preventDefault(); if (inp.value.trim()) go(inp.value); else inp.focus(); });
  document.querySelectorAll("[data-vf]").forEach(function (b) { b.addEventListener("click", function () { go(b.getAttribute("data-vf")); }); });
})();

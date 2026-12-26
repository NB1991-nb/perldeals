/* Vegan-Finder (26.12.2026): sucht in unserer Wissensbasis, in geprüften eigenen Produkten und im Open-Food-Facts-Vorrat; fehlt etwas, live über /api/vegan.php.
   Alle Texte aus Datenbanken werden nur als Text eingesetzt. */
(function () {
  "use strict";
  var form = document.getElementById("vf-form"); if (!form) return;
  var inp = document.getElementById("vf-q"), out = document.getElementById("vf-out"), tag = form.getAttribute("data-tag"), DB = null, run = 0;
  var STOP = /^(vegan\w*|pflanzlich\w*|alternative\w*|ersatz|ersetzen|statt|ohne|mit|zu|zum|zur|f(ü|ue)r|der|die|das|den|dem|ein|eine|einen|einem|ist|sind|gibt|es|was|welche\w*|kann|ich|man|suche|finde|bitte|und|oder|von|in|im|als|wie|wo|kaufen|nehmen|marke|produkt\w*)$/;
  var PLANT = /^(mandel|erdnuss|kokos|hafer|soja|reis|cashew|nuss|haselnuss|kakao|shea|hanf|erbsen|dinkel|kürbiskern|sesam|tofu)/;
  function el(t, c, x) { var e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; }
  function norm(s) { return String(s).toLowerCase().replace(/[^a-zäöüß0-9 -]+/g, " ").replace(/\s+/g, " ").trim(); }
  function link(href, text, ad, cls) { var a = el("a", cls || "", text); a.href = href; if (ad) { a.target = "_blank"; a.rel = "sponsored nofollow noopener"; a.appendChild(document.createTextNode(" ")); a.appendChild(el("span", "ad-tag", "Anzeige")); } return a; }
  function amz(q) { return "https://www.amazon.de/s?k=" + encodeURIComponent(q) + "&tag=" + tag; }
  function euro(n) { return n.toLocaleString("de-DE", { style: "currency", currency: "EUR" }); }
  function load() { return DB ? Promise.resolve(DB) : fetch("/data/vegan-finder.json").then(function (r) { return r.json(); }).then(function (j) { return DB = j; }); }

  // bestes Thema: längstes Suchwort, das als ganzes Wort oder (ab 5 Buchstaben) am Ende eines zusammengesetzten Worts vorkommt
  function topic(q) {
    var best = null, len = 0, W = q.split(" ");
    DB.items.forEach(function (t) { t.k.forEach(function (k) {
      var hit = (" " + q + " ").indexOf(" " + k + " ") >= 0 || (k.length >= 4 && W.some(function (w) { return w === k + "n" || w === k + "e" || w === k + "s" || w === k + "er" || (k.length >= 5 && w.length > k.length && w.slice(-k.length) === k && !PLANT.test(w)); }));
      if (hit && k.length > len) { best = t; len = k.length; }
    }); });
    return best;
  }
  var EIGEN = [[/\bdm(bio)?\b/, "dm"], [/\baldi\b|my vay|mein veggie tag/, "Aldi"], [/\bedeka\b|my veggie/, "Edeka"], [/\brewe\b|\bja!/, "Rewe"], [/kaufland|k-take|k take|k-bio/, "Kaufland"], [/\blidl\b|vemondo|milbona/, "Lidl"], [/\bnetto\b|biobio/, "Netto"], [/\bpenny\b|food for future/, "Penny"], [/enerbio|rossmann/, "Rossmann"], [/\bspar\b/, "Spar"], [/müller bio/, "Müller"]];
  function eigen(p) { var x = (p.b + " " + p.n).toLowerCase(); for (var i = 0; i < EIGEN.length; i++) if (EIGEN[i][0].test(x)) return EIGEN[i][1]; return ""; }
  function badge(ok, text) { return el("span", "vf-b " + (ok ? "vf-ok" : "vf-un"), text); }
  function own(p) {
    var li = el("li", "vf-card"), ok = p.s === "ok";
    li.appendChild(badge(ok, ok ? "Vegan laut Shop" : "Bitte prüfen"));
    li.appendChild(el("strong", "", p.t));
    li.appendChild(el("span", "vf-m", p.sh + (p.p ? " · " + euro(p.p) : "")));
    if (p.n) li.appendChild(el("p", "vf-note", p.n));
    var b = el("p", "vf-go"); b.appendChild(link(p.u, "Zum Angebot", false, "btn btn-primary")); li.appendChild(b); return li;
  }
  function food(p, ok) {
    var li = el("li", "vf-card");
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
  function sec(h, items, sub) { var s = el("section", "vf-sec"); s.appendChild(el("h2", "", h)); if (sub) s.appendChild(el("p", "vf-sub", sub)); var u = el("ul", "vf-grid"); items.forEach(function (i) { u.appendChild(i); }); s.appendChild(u); return s; }

  function stock(t, words) {
    var L = [], seen = {};
    var keys = t ? (t.o || []) : Object.keys(DB.food).filter(function (k) { return words.some(function (w) { return w === k || w === k + "n" || w === k + "s" || (k.length > 4 && w.slice(-k.length) === k); }); });
    // je Suchwort abwechselnd, damit die Auswahl gemischt ist
    for (var i = 0; i < 10; i++) keys.forEach(function (k) { var p = (DB.food[k] || [])[i]; if (p && !seen[p.c]) { seen[p.c] = 1; L.push(p); } });
    return L.filter(function (p) { return !eigen(p); }).concat(L.filter(eigen));
  }
  // höchstens 9: zuerst Marken, dazu bis zu drei Eigenmarken aus dem Supermarkt
  function mix(S) { var a = S.filter(function (p) { return !eigen(p); }), e = S.filter(eigen); return a.slice(0, Math.max(6, 9 - e.length)).concat(e).slice(0, 9); }
  function answer(raw) {
    var id = ++run, q = norm(raw), words = q.split(" ").filter(function (w) { return w.length > 1 && !STOP.test(w); }), t = topic(q);
    out.textContent = ""; out.hidden = false;
    if (!words.length && !t) { out.appendChild(el("p", "vf-say", "Sag mir ein Produkt, zum Beispiel Milch, Gummibärchen oder Lederschuhe.")); return; }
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
    var mine = DB.own.filter(function (p) { return t ? p.k.indexOf(t.t) >= 0 : words.some(function (w) { return w.length > 3 && norm(p.t).indexOf(w) >= 0; }); })
      .sort(function (a, b) { return (a.s === "ok" ? 0 : 1) - (b.s === "ok" ? 0 : 1); }).slice(0, 6);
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
    var end = function (empty, down) {
      if (empty) {
        var e = el("div", "vf-say"); e.appendChild(el("h2", "", down ? "Dazu habe ich noch keine geprüften Produkte" : "Dazu habe ich nichts sicher Veganes gefunden"));
        e.appendChild(el("p", "", "Ich zeige nur Produkte, bei denen die Kennzeichnung klar ist. Achte beim Suchen auf das V-Label oder die Veganblume."));
        var p = el("p", "vf-go"); p.appendChild(link(amz("vegan " + words.join(" ")), "Bei Amazon weitersuchen", true, "btn btn-ghost")); e.appendChild(p);
        e.appendChild(el("p", "vf-sub", "Unklar: Die Treffer dort haben wir nicht geprüft.")); out.appendChild(e);
      }
      out.appendChild(el("p", "vf-last", "Bitte schau vor dem Kauf noch einmal auf die Produktinformationen. Rezepturen und Sorten können sich ändern."));
    };
    if (noFood || S.length >= 3) return end(false);
    // Vorrat reicht nicht: live suchen
    var wait = el("p", "vf-wait", "Ich suche live weiter …"); out.appendChild(wait);
    fetch("/api/vegan.php", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", body: JSON.stringify({ q: words.join(" ").slice(0, 60) }) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false }; })
      .then(function (j) {
        if (id !== run) return; wait.remove();
        var have = {}; S.forEach(function (p) { have[p.c] = 1; });
        var a = (j.safe || []).filter(function (p) { return !have[p.c]; }), m = j.maybe || [];
        if (a.length) out.appendChild(sec("Live gefunden: vegan gekennzeichnet", a.map(function (p) { return food(p, true); }), "Gerade bei Open Food Facts nachgeschlagen."));
        if (m.length) out.appendChild(sec("Unklar: bitte selbst prüfen", m.map(function (p) { return food(p, false); })));
        if (!j.ok) out.appendChild(el("p", "vf-sub", "Die Live-Suche ist gerade überlastet. Versuch es in einer Minute noch einmal."));
        end(!t && !mine.length && !S.length && !a.length && !m.length, !j.ok);
      });
  }
  function go(v) { inp.value = v; load().then(function () { answer(v); document.body.classList.add("vf-has"); out.focus({ preventScroll: true }); form.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth" }); })
    .catch(function () { out.hidden = false; out.textContent = "Das hat gerade nicht geklappt. Lade die Seite bitte neu."; }); }
  form.addEventListener("submit", function (e) { e.preventDefault(); if (inp.value.trim()) go(inp.value); else inp.focus(); });
  document.querySelectorAll("[data-vf]").forEach(function (b) { b.addEventListener("click", function () { go(b.getAttribute("data-vf")); }); });
})();

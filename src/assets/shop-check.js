/* Shop-Check (26.12.2026): Eingabe auf die Domain kürzen, /api/shopcheck.php fragen, Ergebnis nur als Text einsetzen (nie als HTML, nie als Link). */
(function () {
  "use strict";
  var form = document.getElementById("sc-form"); if (!form) return;
  var inp = document.getElementById("sc-in"), err = document.getElementById("sc-err"), out = document.getElementById("sc-out"), go = document.getElementById("sc-go"), busy = false;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function day(s) { var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ""); return m ? m[3] + "." + m[2] + "." + m[1] : ""; }
  // Link -> Domain; der Browser wandelt Umlaute dabei selbst in die technische Schreibweise (xn--…) um
  function domain(v) {
    v = String(v || "").trim(); if (!v || /\s/.test(v)) return "";
    v = v.replace(/^[a-z][a-z0-9+.-]*:\/*/i, "");
    try { var h = new URL("http://" + v).hostname.replace(/\.$/, ""); } catch (e) { return ""; }
    if (/^www\..+\..+/.test(h)) h = h.slice(4);
    return /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]+)$/.test(h) && h.length < 254 ? h : "";
  }
  // Lesbare Schreibweise nur, wenn der Nutzer selbst Umlaute eingegeben hat und sie zur Domain passen
  function shown(v, h) {
    if (h.indexOf("xn--") < 0) return h;
    var t = String(v).trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/*/, "").replace(/^www\./, "").split(/[\/?#:]/)[0];
    return /^[a-z0-9äöüß.-]+$/.test(t) && domain(t) === h ? t : h;
  }
  function fail(t) { err.textContent = t; err.hidden = false; inp.setAttribute("aria-invalid", "true"); out.hidden = true; inp.focus(); }
  function row(cls, icon, head, texts) {
    var r = el("li", "sc-r " + cls), i = el("span", "sc-ic", icon), b = el("div"); i.setAttribute("aria-hidden", "true");
    b.appendChild(el("strong", "", head)); texts.forEach(function (t) { if (t) b.appendChild(el("p", "", t)); });
    r.appendChild(i); r.appendChild(b); return r;
  }
  function render(d, name) {
    out.textContent = "";
    out.appendChild(el("p", "sc-k", "Geprüfte Adresse"));
    out.appendChild(el("h2", "sc-dom", name));
    var ul = el("ul", "sc-rs"), L = d.lists || [], hits = L.filter(function (l) { return l.hit; });
    var stand = L.map(function (l) { return l.name + (l.stand ? ", Stand " + day(l.stand) : ""); }).join("; ");
    if (!L.length) ul.appendChild(row("sc-n", "–", "Warnlisten gerade nicht abrufbar", ["Nutze den Fakeshop-Finder der Verbraucherzentrale weiter unten."]));
    else if (d.exempt) ul.appendChild(row("sc-n", "–", "Warnlisten", ["Für diese Domain zeigen wir keinen Listeneintrag an. Das heißt nicht, dass der Shop seriös ist."]));
    else if (hits.length) {
      hits.forEach(function (l) {
        var who = l.hit === d.host ? "Diese Domain steht" : "Die übergeordnete Adresse " + l.hit + " steht";
        ul.appendChild(row("sc-w", "!", who + " auf der Warnliste von " + l.name + (l.stand ? ", Stand " + day(l.stand) : "") + ".",
          ["Bezahle dort nicht, bevor du die Adresse gegengeprüft hast. Auf solchen Listen stehen auch gehackte Websites echter Firmen, und einzelne Einträge können falsch sein."]));
      });
    } else ul.appendChild(row("sc-n", "–", "Auf den geprüften Listen nicht gefunden", ["Das heißt nicht, dass der Shop seriös ist. Die Listen decken vor allem Phishing ab, viele Fakeshops fehlen.", "Geprüft: " + stand + "."]));
    var a = d.age || {};
    if (a.s === "ok") ul.appendChild(a.new
      ? row("sc-h", "i", "Die Domain ist jünger als sechs Monate", ["Registriert am " + day(a.date) + ". Neue Shops gibt es immer wieder. Sieh hier trotzdem genauer hin, vor allem beim Impressum."])
      : row("sc-n", "–", "Die Domain ist seit " + day(a.date) + " registriert", ["Auch alte Adressen können den Besitzer wechseln. Das Alter allein sagt wenig."]));
    else if (a.s === "unknown") ul.appendChild(row("sc-h", "i", "Für diese Adresse ist keine Registrierung zu finden", ["Vielleicht steckt ein Tippfehler darin. Vergleiche sie mit der Adresse in deinem Browser."]));
    else if (a.s === "platform") ul.appendChild(row("sc-h", "i", "Die Adresse gehört zu einem Baukasten- oder Shop-Dienst", ["Sie ist nur ein Unterbereich von " + d.domain.split(".").slice(1).join(".") + ". Wie lange es den Shop gibt, lässt sich daran nicht ablesen."]));
    else if (a.s === "fail") ul.appendChild(row("sc-n", "–", "Alter der Domain gerade nicht abrufbar", ["Der zuständige Dienst hat nicht geantwortet. Die übrigen Angaben gelten trotzdem."]));
    else ul.appendChild(row("sc-n", "–", "Alter der Domain nicht öffentlich abrufbar", ["Das ist bei .de und einigen anderen Endungen normal und kein Warnzeichen."]));
    var N = (d.name || []).map(function (n) {
      return n.k === "endung" ? "Die Adresse endet auf „" + n.v + "“. Das ist keine normale Länderendung, und sie sieht einer bekannten Adresse leicht ähnlich."
        : n.k === "wort" ? "Im Namen steckt „" + n.v + "“. Auch echte Shops nutzen solche Zusätze. Achte hier besonders auf Impressum und Zahlungsarten."
        : n.k === "striche" ? "Der Name hat ungewöhnlich viele Bindestriche."
        : n.k === "zeichen" ? "Der Name enthält Sonderzeichen, die normalen Buchstaben ähnlich sehen können." : "";
    }).filter(Boolean);
    ul.appendChild(N.length ? row("sc-h", "i", "Auffälliger Name", N) : row("sc-n", "–", "Kein auffälliger Name", ["Wir achten auf Endungen wie .de.com und Zusätze wie -outlet oder -sale. Auf Tippfehler musst du selbst achten."]));
    out.appendChild(ul);
    var p = el("p", "sc-next"), l1 = el("a", "btn btn-ghost", "Weiter zur Checkliste"); l1.href = "#checkliste"; p.appendChild(l1);
    var l2 = el("a", "btn btn-ghost", "Gegenprüfen und melden"); l2.href = "#gegenpruefen"; p.appendChild(l2); out.appendChild(p);
    if (hits.length) { var f = el("p", "sc-hint"), l3 = el("a", "", "Eintrag falsch? So erreichst du uns"); l3.href = "#eintrag-falsch"; f.appendChild(l3); out.appendChild(f); }
    out.hidden = false; out.focus({ preventScroll: true });
    if (out.getBoundingClientRect().top > window.innerHeight * 0.7) out.scrollIntoView({ block: "start" });
  }
  form.addEventListener("submit", function (ev) {
    ev.preventDefault(); if (busy) return;
    var v = inp.value, h = domain(v); err.hidden = true; inp.removeAttribute("aria-invalid");
    if (!v.trim()) return fail("Bitte gib die Adresse des Shops ein, zum Beispiel mein-shop.de.");
    if (!h) return fail("Das sieht nicht nach einer Internetadresse aus. Gib sie so ein: mein-shop.de");
    busy = true; go.disabled = true; go.textContent = "Prüfe …"; out.hidden = true;
    var ctl = window.AbortController ? new AbortController() : null, t = setTimeout(function () { if (ctl) ctl.abort(); }, 30000);
    fetch("/api/shopcheck.php", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ d: h }), credentials: "omit", signal: ctl ? ctl.signal : undefined })
      .then(function (r) { return r.json().then(function (j) { return { s: r.status, j: j }; }); })
      .then(function (x) {
        if (x.j && x.j.ok) return render(x.j, shown(v, h));
        fail(x.s === 429 ? "Das waren viele Anfragen auf einmal. Versuch es in ein paar Minuten noch einmal."
          : x.s === 400 ? "Das sieht nicht nach einer Internetadresse aus. Gib sie so ein: mein-shop.de"
          : "Die Prüfung klappt gerade nicht. Nutze solange die Checkliste und den Fakeshop-Finder weiter unten.");
      })
      .catch(function () { fail("Die Prüfung klappt gerade nicht. Nutze solange die Checkliste und den Fakeshop-Finder weiter unten."); })
      .then(function () { clearTimeout(t); busy = false; go.disabled = false; go.textContent = "Prüfen"; });
  });
})();

/* Meldeformular (26.12.): Fehlermeldung nach dem Absenden und Prüfung der Dateien schon im Browser */
(function () {
  "use strict";
  var f = document.getElementById("sm-form"), e = document.getElementById("sm-err"), file = document.getElementById("sm-file"), go = document.getElementById("sm-go");
  if (!f) return;
  var T = { shop: "Die Adresse des Shops haben wir nicht erkannt. Gib sie so ein: mein-shop.de", felder: "Bitte wähle aus, was passiert ist.", text: "Bitte beschreibe den Vorfall etwas genauer, mindestens 30 Zeichen.", email: "Bitte gib eine gültige E-Mail-Adresse ein.",
    gewissen: "Bitte bestätige, dass deine Angaben nach bestem Wissen und Gewissen richtig sind.", consent: "Bitte stimme der Übermittlung deiner Angaben zu.", nachweis: "Bitte lade mindestens einen Nachweis hoch. Ohne Nachweis nehmen wir keine Meldung an.",
    "datei-gross": "Die Dateien sind zusammen zu groß. Erlaubt sind 10 MB.", "datei-typ": "Diese Datei können wir nicht annehmen. Erlaubt sind PDF, JPG, PNG und HEIC.", "datei-anzahl": "Bitte lade höchstens drei Dateien hoch.", datei: "Das Hochladen hat nicht geklappt. Bitte versuch es noch einmal.",
    limit: "Das waren viele Meldungen auf einmal. Versuch es später noch einmal.", mail: "Das Absenden klappt gerade nicht. Versuch es später noch einmal oder schreib an kontakt@perldeals.com." };
  function show(k) { e.textContent = T[k] || "Das hat nicht geklappt. Bitte prüfe deine Angaben."; e.hidden = false; }
  var m = /[?&]fehler=([a-z-]+)/.exec(location.search);
  if (m) { show(m[1]); try { history.replaceState(null, "", location.pathname + location.hash); } catch (x) {} }
  function files() {
    var L = file.files || [], sum = 0, i; for (i = 0; i < L.length; i++) sum += L[i].size;
    return !L.length ? "nachweis" : L.length > 3 ? "datei-anzahl" : sum > 10 * 1024 * 1024 ? "datei-gross" : "";
  }
  file.addEventListener("change", function () { var k = files(); if (k && k !== "nachweis") show(k); else e.hidden = true; });
  f.addEventListener("submit", function (ev) { var k = files(); if (k) { ev.preventDefault(); show(k); e.scrollIntoView({ block: "center" }); return; } go.disabled = true; go.textContent = "Wird gesendet …"; });
  window.addEventListener("pageshow", function () { go.disabled = false; go.textContent = "Meldung absenden"; });
})();

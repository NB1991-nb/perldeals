/* Altersvorsorgedepot-Rechner (23.12.2026): Zulagen nach den ab 2027 geltenden Regeln + einfache Hochrechnung. Quellen stehen auf der Seite. */
(function () {
  "use strict";
  var root = document.getElementById("avd"); if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (id, lo, hi) { var v = parseFloat(String($(id).value).replace(/\s/g, "").replace(",", ".")); if (!isFinite(v)) v = 0; return Math.min(hi, Math.max(lo, v)); };
  var eur = function (v) { return Math.round(v).toLocaleString("de-DE") + " €"; };
  function grund(e) { return e < 120 ? 0 : 0.5 * Math.min(e, 360) + 0.25 * Math.max(0, Math.min(e, 1800) - 360); }
  function kind(e, k) { return e < 120 ? 0 : k * Math.min(e, 300); }
  function run() {
    var m = num("avd-m", 0, 570), e = m * 12, k = Math.round(num("avd-k", 0, 10)), ky = Math.round(num("avd-ky", 0, 25));
    var jung = $("avd-j").checked && e >= 120, n = Math.round(num("avd-n", 1, 52)), r = num("avd-r", -5, 12) / 100, c = num("avd-c", 0, 1) / 100, st = num("avd-s", 0, 45) / 100;
    $("avd-kyf").hidden = k === 0;
    var g = grund(e), kz = kind(e, k), z = g + kz, vol = e >= 120 ? Math.min(e, 1800) + z : 0, extra = Math.max(0, vol * st - z);
    var q = 1 + r - c, K = 0, O = 0, sumZ = 0;
    for (var y = 1; y <= n; y++) {
      var zy = g + (y <= ky ? kz : 0) + (y === 1 && jung ? 200 : 0), half = 1 + (r - c) / 2;
      K = K * q + e * half + zy; O = O * q + e * half; sumZ += zy;
    }
    var row = function (a, b, cl) { return "<tr" + (cl ? ' class="' + cl + '"' : "") + "><td>" + a + "</td><td>" + b + "</td></tr>"; };
    var first = z + (jung ? 200 : 0);
    $("avd-out").innerHTML = '<p class="rr-kicker">Zulagen im ersten Jahr</p><p class="rr-big">' + eur(first) + '</p><p class="rr-sub">' +
      (e < 120 ? "Unter 10 € im Monat (120 € im Jahr) gibt es keine Zulage." : "Das sind " + (first / e).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " € je eingezahltem Euro.") + "</p>" +
      '<table class="rr-table"><tbody>' + row("Dein Beitrag im Jahr", eur(e)) + row("Grundzulage", eur(g)) + (k ? row("Kinderzulage (" + k + (k === 1 ? " Kind)" : " Kinder)"), eur(kz)) : "") +
      (jung ? row("Berufseinsteigerbonus (einmalig)", eur(200)) : "") + (st > 0 ? row("Zusätzliche Steuererstattung (geschätzt)", eur(extra)) : "") + "</tbody></table>" +
      "<h3>Hochrechnung nach " + n + (n === 1 ? " Jahr" : " Jahren") + '</h3><table class="rr-table"><tbody>' + row("Selbst eingezahlt", eur(e * n)) + row("Zulagen insgesamt", eur(sumZ)) +
      row("Depotwert mit Zulagen", eur(K), "sum") + row("Zum Vergleich: gleiche Anlage ohne Zulagen", eur(O)) + "</tbody></table>" +
      '<p class="rr-sub"><small>Beispielrechnung mit deiner Rendite-Annahme, vor Steuern und Inflation. Kurse schwanken, Verluste sind möglich. Auszahlungen im Alter musst du versteuern.' + (e > 1800 ? " Gefördert werden höchstens 1.800 € im Jahr." : "") + "</small></p>";
  }
  root.addEventListener("input", run); root.addEventListener("change", run); run();
})();

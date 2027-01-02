/* Kaffee-Kosten-Rechner (02.01.2027): Kosten pro Tasse und Jahr, Amortisation gegenüber Kapseln. Alle Preise sind Eingaben. */
(function () {
  "use strict";
  var root = document.getElementById("kk"); if (!root) return;
  var $ = function (id) { return document.getElementById(id); };
  var num = function (id, lo, hi) { var v = parseFloat(String($(id).value).replace(/\s/g, "").replace(",", ".")); if (!isFinite(v)) v = lo; return Math.min(hi, Math.max(lo, v)); };
  var eur = function (v) { return Math.round(v).toLocaleString("de-DE") + " €"; };
  var ct = function (v) { return Math.round(v * 100).toLocaleString("de-DE") + " Cent"; };
  function run() {
    var n = num("kk-n", 0, 60), g = num("kk-g", 3, 30), b = num("kk-b", 0, 100), f = num("kk-f", 0, 100), p = num("kk-p", 0, 200) / 100, c = num("kk-c", 0, 200) / 100, m = num("kk-m", 0, 10000), y = n * 365;
    var L = [["Filterkaffee", f * g / 1000], ["Bohnen im Vollautomaten", b * g / 1000], ["Pads", p], ["Kapseln", c]];
    var min = Math.min.apply(null, L.map(function (x) { return x[1]; }));
    var rows = L.map(function (x) { return "<tr" + (x[1] === min ? ' class="sum"' : "") + "><td>" + x[0] + "</td><td>" + ct(x[1]) + "</td><td>" + eur(x[1] * y) + "</td></tr>"; }).join("");
    var s = (c - L[1][1]) * y, t;
    if (n === 0) t = "Trag ein, wie viele Tassen du am Tag trinkst.";
    else if (s <= 0) t = "Mit deinen Preisen sind Kapseln nicht teurer als Bohnen. Ein Vollautomat spart dann kein Geld.";
    else { var mo = Math.ceil(m / (s / 12)); t = "Gegenüber Kapseln hat sich ein Vollautomat für " + eur(m) + " nach etwa " + (mo > 24 ? (mo / 12).toLocaleString("de-DE", { maximumFractionDigits: 1 }) + " Jahren" : mo + (mo === 1 ? " Monat" : " Monaten")) + " bezahlt."; }
    $("kk-out").innerHTML = '<p class="rr-kicker">Bohnen statt Kapseln</p><p class="rr-big">' + (s > 0 ? eur(s) : "0 €") + '</p><p class="rr-sub">sparst du im Jahr. ' + t + '</p><table class="rr-table"><thead><tr><th>Art</th><th>pro Tasse</th><th>im Jahr</th></tr></thead><tbody>' + rows + '</tbody></table><p class="rr-sub"><small>Nur die Kosten für Kaffee. Strom, Wasser, Milch, Entkalker und Reparaturen kommen dazu.</small></p>';
  }
  root.addEventListener("input", run); run();
})();

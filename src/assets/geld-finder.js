/* Schnell-Check auf den Geld-Vergleichen (21.12.): sortiert/filtert die Top-Liste nach dem, was dem Besucher wichtig ist. */
(function(){
  document.querySelectorAll('.geld-finder').forEach(function(box){
    var list = document.querySelector(box.getAttribute('data-for'));
    if (!list) return;
    var rows = Array.prototype.slice.call(list.children), out = box.querySelector('.gf-out');
    function num(r, k){ var v = parseFloat(r.getAttribute('data-' + k)); return isNaN(v) ? null : v; }
    function apply(mode){
      var sel = rows.slice();
      if (mode === 'bonus') sel = sel.filter(function(r){ return r.getAttribute('data-bonus') === '1'; });
      if (mode === 'rating') sel = sel.filter(function(r){ return (num(r, 'rating') || 0) > 0; }).sort(function(a, b){ return num(b, 'rating') - num(a, 'rating'); });
      if (mode === 'best') sel = sel.filter(function(r){ return num(r, 'sum') !== null; }).sort(function(a, b){ var t = a.getAttribute('data-type'); return t === 'benefit' ? num(b, 'sum') - num(a, 'sum') : num(a, 'sum') - num(b, 'sum'); });
      rows.forEach(function(r){ r.hidden = true; });
      sel.forEach(function(r, i){ r.hidden = false; list.appendChild(r); var rk = r.querySelector('.geld-rank'); if (rk) rk.textContent = i + 1; });
      rows.forEach(function(r){ if (r.hidden) list.appendChild(r); });
      if (out) out.textContent = sel.length ? sel.length + ' passende Angebote – Platz 1: ' + ((sel[0].querySelector('strong') || {}).textContent || '') : 'Dazu haben wir gerade keine passenden Angebote – zeige alle.';
      if (!sel.length) rows.forEach(function(r){ r.hidden = false; });
    }
    box.addEventListener('click', function(e){
      var b = e.target.closest('[data-mode]'); if (!b) return;
      box.querySelectorAll('[data-mode]').forEach(function(x){ x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      apply(b.getAttribute('data-mode'));
    });
  });
})();

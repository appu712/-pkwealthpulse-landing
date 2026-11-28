/* Shared UI helpers for the free calculators: input handling and SVG charts. No network, no storage. */
(function (root) {
  'use strict';
  var C = root.FinCalc;
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function compact(n) {
    var a = Math.abs(n), s = n < 0 ? '−' : '';
    if (a >= 1e7) return s + '₹' + (Math.round(a / 1e6) / 10) + ' Cr';
    if (a >= 1e5) return s + '₹' + (Math.round(a / 1e4) / 10) + ' L';
    if (a >= 1e3) return s + '₹' + (Math.round(a / 100) / 10) + 'k';
    return s + '₹' + Math.round(a);
  }

  /* line chart: series = [{name,color,pts:[y0,y1,...],dash?}], markers = [{x,y,label,color}] */
  function lineChart(el, series, opt) {
    opt = opt || {};
    var W = 600, H = 250, L = 64, R = 16, T = 14, B = 34, n = series[0].pts.length;
    var all = []; series.forEach(function (s) { s.pts.forEach(function (v) { all.push(v); }); }); all.push(0);
    var lo = Math.min.apply(null, all), hi = Math.max.apply(null, all);
    if (hi === lo) { hi += 1; lo -= 1; }
    var pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
    var X = function (i) { return L + (W - L - R) * (n === 1 ? 0 : i / (n - 1)); };
    var Y = function (v) { return T + (H - T - B) * (1 - (v - lo) / (hi - lo)); };
    var g = '', i, k;
    for (k = 0; k <= 4; k++) {
      var v = lo + (hi - lo) * k / 4, y = Y(v);
      g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#E5E9EE"/><text x="' + (L - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#535B62">' + compact(v) + '</text>';
    }
    var zeroY = Y(0);
    g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + zeroY + '" y2="' + zeroY + '" stroke="#2F363F" stroke-width="1.2" stroke-dasharray="4 4"/>';
    var step = n > 24 ? 6 : n > 12 ? 3 : 1;
    for (i = 0; i < n; i += step) g += '<text x="' + X(i) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="11" fill="#535B62">' + i + '</text>';
    g += '<text x="' + ((L + W - R) / 2) + '" y="' + (H - 0) + '" text-anchor="middle" font-size="11" fill="#535B62">' + esc(opt.xLabel || 'Months') + '</text>';
    series.forEach(function (s) {
      var d = s.pts.map(function (v, i) { return (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); }).join(' ');
      g += '<path d="' + d + '" fill="none" stroke="' + s.color + '" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"' + (s.dash ? ' stroke-dasharray="' + s.dash + '"' : '') + '/>';
    });
    (opt.markers || []).forEach(function (m) {
      g += '<circle cx="' + X(m.x) + '" cy="' + Y(m.y) + '" r="5" fill="#fff" stroke="' + (m.color || '#B42323') + '" stroke-width="2.5"/>';
    });
    el.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(opt.label || 'Chart') + '">' + g + '</svg>';
  }

  function tableHtml(head, rows) {
    return '<table class="tb"><thead><tr>' + head.map(function (h) { return '<th scope="col">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
      rows.map(function (r) { return '<tr>' + r.map(function (c, i) { return (i ? '<td>' : '<th scope="row">') + esc(c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</tbody></table>';
  }

  /* wires amount inputs: nicer Indian grouping on blur, error text under the field, live recalculation */
  function bind(ids, onChange) {
    var t;
    ids.forEach(function (id) {
      var el = $(id); if (!el) return;
      el.addEventListener('input', function () { clearTimeout(t); t = setTimeout(onChange, 120); });
      el.addEventListener('blur', function () {
        if (el.dataset.fmt !== 'amount') return;
        var v = C.num(el.value); if (!isNaN(v) && v >= 0 && v <= C.MAX_AMOUNT) el.value = v.toLocaleString('en-IN', { maximumFractionDigits: 2 });
      });
    });
  }
  function showErrors(errors, ids) {
    ids.forEach(function (id) {
      var el = $(id), em = $('e-' + id), box = el && el.closest('.in'), msg = errors && errors[id];
      if (em) em.textContent = msg || '';
      if (box) box.classList.toggle('err', !!msg);
      if (el) { if (msg) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid'); }
    });
  }
  function val(id) { var el = $(id); return el ? el.value : ''; }

  root.CalcUI = { $: $, esc: esc, compact: compact, lineChart: lineChart, tableHtml: tableHtml, bind: bind, showErrors: showErrors, val: val };
})(window);

/* MarketView · small helpers shared by several screens (form fields, MF star badges, suggestion badges)
 * Split from the old single js/app.js in 3.13. Classic script: its top-level functions and variables are globals shared with
 * the other js/app/*.js files (load order is in index.html; screens marked "on demand" are loaded by js/app/lazy.js). */
'use strict';
function mfRatingOf(h) {
  var m = CACHE.mfr || {}, r = h && h.schemeCode ? m['h' + h.schemeCode] : null;
  return r && m[r] ? m[r] : null;
}
function starsHtml(v, sm) {
  var lbl = 'Rated ' + v + ' of 5 stars', x = '<span class="mf-stars' + (sm ? ' sm' : '') + '" role="img" aria-label="' + lbl + '" title="' + lbl + '">';
  for (var i = 1; i <= 5; i++) x += '<i class="st ' + (v >= i ? 'f' : (v >= i - 0.5 ? 'h' : 'e')) + '" aria-hidden="true">★</i>';
  return x + '</span>';
}
function mfStarBadge(h) {
  var r = mfRatingOf(h); if (!r || r.stars === null || r.stars === undefined) return '';
  return ' ' + starsHtml(r.stars, true) + (r.switchHint ? ' <span class="badge neg mf-switch" title="Bottom of its category on past returns: consider switching">Switch?</span>' : '');
}

// ---------------- 2.20.0: Suggestions (only on request; rule-based, not advice) ----------------
var STSUG = {};
function verdictBadge(v) { return '<span class="badge ' + (v === 'Hold' ? 'pos' : v === 'Review' ? 'neg' : 'warn') + '">' + esc(v) + '</span>'; }
function adviceHtml(a) {
  return '<div class="row gap wrap" style="align-items:center">' + verdictBadge(a.verdict) + '<b>' + esc(a.why) + '</b></div><ul class="sug-pts">' + a.points.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>';
}
function stockSugHtml(ys) {
  var st = STSUG[ys], x = '<div class="card st-sug"><h3>💡 Suggestions <span class="muted small">rule-based trend check</span></h3>';
  if (!st) x += '<p class="hint">Press to fetch the latest daily chart and summarise the trend: 50 / 200-day averages, 52-week position and any chart pattern.</p>';
  else if (st.loading) x += '<p class="hint">⏳ Fetching the latest daily chart…</p>';
  else if (st.err) x += '<p class="hint warn-t">Could not load the chart (' + esc(st.err) + ').</p>';
  else x += adviceHtml(st.a);
  return x + '<button type="button" class="btn sm ghost" id="stSugBtn"' + (st && st.loading ? ' disabled' : '') + '>' + (st && st.a ? '⟳ Check again' : '💡 Suggestions') + '</button><p class="hint" style="margin:6px 0 0">Hold = uptrend above rising averages · Watch = mixed · Review = downtrend or a bearish breakdown. Rule-based on Yahoo daily data, not investment advice.</p></div>';
}

// ---------------- add / edit forms ----------------
// 2.14.6: SGBs and bonds have their own forms ('Add SGB' / 'Add bond'); 'gold' is physical / digital gold, ETFs etc.
var OTHER_TYPES = [['ppf', 'PPF'], ['epf', 'EPF'], ['nps', 'NPS'], ['gold', 'Gold'], ['realestate', 'Real estate'], ['crypto', 'Crypto'], ['other', 'Other']];

function memberOptions(sel) {
  var out = '', done = {};
  (S.persons || []).forEach(function (p) {
    var fs = personFolders(p.id); if (!fs.length) return;
    out += '<optgroup label="' + esc(p.name) + '">' + fs.map(function (m) { done[m.id] = 1; return '<option value="' + esc(m.id) + '"' + (m.id === sel ? ' selected' : '') + '>' + esc(m.name) + '</option>'; }).join('') + '</optgroup>';
  });
  S.members.forEach(function (m) { if (!done[m.id]) out += '<option value="' + esc(m.id) + '"' + (m.id === sel ? ' selected' : '') + '>' + esc(m.name) + '</option>'; });
  return out;
}
function fld(label, inner) { return '<div class="field"><label>' + label + '</label>' + inner + '</div>'; }
function inp(id, val, type, extra) { return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(val === undefined || val === null ? '' : val) + '" ' + (extra || '') + '>'; }

function bindSearch(body, searchFn, pickFn) {
  var input = $('#f_search', body), out = $('#f_results', body), t, seq = 0;
  input.oninput = function () {
    clearTimeout(t);
    var q = input.value.trim();
    if (q.length < 2) { out.innerHTML = ''; return; }
    t = setTimeout(function () {
      var my = ++seq;
      out.innerHTML = '<div class="hint" style="padding:8px">Searching…</div>';
      searchFn(q).then(function (items) {
        if (my !== seq) return;
        if (!items.length) { out.innerHTML = '<div class="hint" style="padding:8px">No results</div>'; return; }
        out.innerHTML = '<div class="results">' + items.map(function (it, i) { return '<button type="button" data-i="' + i + '">' + esc(it.title) + '<small>' + esc(it.sub) + '</small></button>'; }).join('') + '</div>';
        $$('button', out).forEach(function (b) { b.onclick = function () { pickFn(items[+b.getAttribute('data-i')].data); out.innerHTML = ''; input.value = ''; }; });
      }).catch(function (e) { if (my === seq) out.innerHTML = '<div class="hint loss" style="padding:8px">Search failed: ' + esc(e.message) + '</div>'; });
    }, 350);
  };
}

function readAsArrayBuffer(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsArrayBuffer(f); }); }
function readAsText(f) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(r.result); }; r.onerror = function () { rej(r.error); }; r.readAsText(f); }); }
function fmtLocal(d) { return d ? d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'; }


// =====================================================================
// v2.3: "whose holdings and where" step for imports, brokers & banks
// =====================================================================
function titleCase(s) { return String(s || '').toLowerCase().replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); }).replace(/\bHuf\b/g, 'HUF'); }

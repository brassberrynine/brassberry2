/* Dugar Portfolio 2.10.0 - mutual fund codes that brokers put where a stock symbol / ISIN would be.
 * Angel One (and other brokers that use Morningstar / Yahoo data) export mutual funds held in demat with a
 * Morningstar SecId such as 0P0001RK6R (Yahoo shows the same fund as 0P0001RK6R.BO) in the symbol or ISIN column.
 * These are mutual funds, not shares: they are classified as MF, priced from AMFI / mfapi.in by their AMFI scheme
 * code, and never shown in "Not trading".
 * Pure functions: browser (window.MfCodes) and node (module.exports). */
(function (root) {
  'use strict';

  // Morningstar SecId (0P + 8) and Morningstar fund id (F0000 + 5)
  var MS_RE = /^(0P[0-9A-Z]{8}|F0000[0-9A-Z]{5})$/;
  var MS_SCAN = /(?:^|[^0-9A-Z])(0P[0-9A-Z]{8}|F0000[0-9A-Z]{5})(?:\.(?:BO|NS))?(?![0-9A-Z])/;
  var MF_ISIN_RE = /^INF[A-Z0-9]{8}\d$/;

  // Codes already looked up (Morningstar SecId -> AMFI scheme code + scheme name). Checked against
  // Yahoo Finance (0P0001RK6R.BO = "HDFC Pharma and Healthcare Dir Gr") and mfapi.in on 30 Nov 2026.
  var BUNDLED = {
    '0P0001RK6R': { code: '152082', name: 'HDFC Pharma and Healthcare Fund - Direct Plan - Growth Option' }
  };

  function normCode(s) {
    return String(s === undefined || s === null ? '' : s).trim().toUpperCase().replace(/^(NSE|BSE|MF)\s*:\s*/, '').replace(/\.(BO|NS)$/, '').replace(/\s+/g, '');
  }
  function isMsCode(s) { return MS_RE.test(normCode(s)); }
  function isMfIsin(s) { return MF_ISIN_RE.test(normCode(s)); }
  // first Morningstar code found anywhere in a piece of text ('' when none)
  function findMsCode(text) {
    var m = String(text || '').toUpperCase().match(MS_SCAN);
    return m ? m[1] : '';
  }
  // a mutual fund identifier of any kind in the row: Morningstar code or an INF... MF ISIN
  function mfCodeOf(d) {
    if (!d) return '';
    var vals = [d.msId, d.symbol, d.isin, d.name];
    for (var i = 0; i < vals.length; i++) { var c = normCode(vals[i]); if (MS_RE.test(c)) return c; }
    for (i = 0; i < vals.length; i++) { var f = findMsCode(vals[i]); if (f) return f; }
    return '';
  }

  // Yahoo / Morningstar short names -> words AMFI and mfapi.in use ("HDFC Pharma and Healthcare Dir Gr")
  var ABBR = [
    [/\bdir\b/gi, 'Direct'], [/\breg\b/gi, 'Regular'], [/\bgr\b/gi, 'Growth'], [/\bgth\b/gi, 'Growth'],
    [/\bidcw[\s-]*[pr]\b/gi, 'IDCW'], [/\bdiv\b/gi, 'IDCW'], [/\bpl\b/gi, 'Plan'], [/\bfd\b/gi, 'Fund'], [/\beq\b/gi, 'Equity'],
    [/\bopp\b/gi, 'Opportunities'], [/\bopps\b/gi, 'Opportunities'], [/\bsm\s*cp\b/gi, 'Small Cap'], [/\bmd\s*cp\b/gi, 'Mid Cap'],
    [/\blg\s*cp\b/gi, 'Large Cap'], [/\bcp\b/gi, 'Cap'], [/\bmlt\b/gi, 'Multi'], [/\bidx\b/gi, 'Index'], [/\bbal\b/gi, 'Balanced'],
    [/\badv\b/gi, 'Advantage'], [/\bsvgs\b/gi, 'Savings'], [/\btx\s*svr\b/gi, 'Tax Saver'], [/\bliq\b/gi, 'Liquid'],
    [/\binfra\b/gi, 'Infrastructure'], [/\bst\b/gi, 'Short Term'], [/\bmgd\b/gi, 'Managed'], [/\bhyb\b/gi, 'Hybrid'],
    [/\bfof\b/gi, 'FOF'], [/\bmfg\b/gi, 'Manufacturing'], [/\bcons\b/gi, 'Consumption'], [/\btech\b/gi, 'Technology']
  ];
  function expandName(n) {
    var s = String(n || '').replace(/\s+/g, ' ').trim();
    ABBR.forEach(function (a) { s = s.replace(a[0], a[1]); });
    return s.replace(/\s+/g, ' ').trim();
  }
  var PLAN_WORDS = /\b(direct|regular|plan|growth|option|idcw|dividend|payout|reinvestment|reinvest|fund|scheme|the|of|and|&|-)\b/gi;
  // short search text for mfapi.in: the scheme's own words without plan / option words
  function searchQuery(name) {
    var s = expandName(name).replace(/\(.*?\)/g, ' ').replace(PLAN_WORDS, ' ').replace(/[^A-Za-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
    return s.split(' ').slice(0, 5).join(' ');
  }
  function tokens(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(function (w) { return w && !/^(fund|plan|option|the|of|and|direct|regular|growth|idcw)$/.test(w); }); }
  // choose the scheme from mfapi.in search results [{schemeCode, schemeName}] that matches the name best
  // returns {schemeCode, schemeName, score, sure} or null
  function pickScheme(results, name) {
    if (!results || !results.length) return null;
    var full = expandName(name), direct = /\bdirect\b/i.test(full), regular = /\bregular\b/i.test(full);
    var idcw = /\b(idcw|dividend)\b/i.test(full), want = tokens(full), best = null;
    results.forEach(function (r) {
      var sn = String(r.schemeName || ''), have = tokens(sn), hit = 0;
      want.forEach(function (w) { if (have.indexOf(w) >= 0) hit++; });
      var score = want.length ? hit / want.length : 0;
      var isDirect = /\bdirect\b/i.test(sn), isIdcw = /\b(idcw|dividend|bonus)\b/i.test(sn);
      if (direct && isDirect) score += 0.3; else if (direct && !isDirect) score -= 0.4;
      if (regular && !isDirect) score += 0.2; else if (regular && isDirect) score -= 0.4;
      if (!direct && !regular && isDirect) score += 0.05;
      if (idcw === isIdcw) score += 0.2; else score -= 0.3;
      if (/\bgrowth\b/i.test(sn) && !idcw) score += 0.05;
      if (!best || score > best.score) best = { schemeCode: String(r.schemeCode), schemeName: sn, score: score };
    });
    if (best) best.sure = best.score >= 0.9;
    return best;
  }

  function lookup(code, map) {
    code = normCode(code);
    return (map && map[code]) || BUNDLED[code] || null;
  }

  // Import rows: a Morningstar code or an MF ISIN in the symbol / ISIN / name column makes the row a mutual fund.
  // The code moves to d.msId; the name, when it is only the code, is cleared (filled from the mapping or lookup).
  function fixDraft(d, map) {
    if (!d) return d;
    var code = mfCodeOf(d);
    if (code) {
      d.type = 'mf'; d.msId = code;
      if (normCode(d.isin) === code) d.isin = '';
      if (normCode(d.symbol) === code || findMsCode(d.symbol) === code) d.symbol = '';
      if (d.name) d.name = String(d.name).replace(new RegExp('\\b' + code + '(\\.(BO|NS))?\\b', 'i'), ' ').replace(/^[\s\-–|:,]+|[\s\-–|:,]+$/g, '').replace(/\s+/g, ' ').trim();
      if (d.name && normCode(d.name) === code) d.name = '';
      var hit = lookup(code, map);
      if (hit) { if (!d.schemeCode) d.schemeCode = hit.code; if (!d.name || d.name.length < 6) d.name = hit.name; }
    } else if (isMfIsin(d.isin) && d.type !== 'mf' && (!d.symbol || normCode(d.symbol) === normCode(d.isin))) {
      d.type = 'mf';
    }
    return d;
  }
  function fixDrafts(list, map) { (list || []).forEach(function (d) { fixDraft(d, map); }); return list; }

  // A stock holding that is really a mutual fund (Morningstar code as symbol / ISIN / name, or an INF ISIN with no ticker)
  function stockIsMf(h) {
    if (!h || h.type !== 'stock') return false;
    if (mfCodeOf(h)) return true;
    var sym = normCode(h.symbol);
    return isMfIsin(h.isin) && (!sym || sym === normCode(h.isin) || isMfIsin(sym));
  }
  function toMf(h, map) {
    var code = mfCodeOf(h), hit = code ? lookup(code, map) : null, qty = +h.qty || 0;
    var name = String(h.name || '').trim();
    if (!name || normCode(name) === code || normCode(name) === normCode(h.symbol) || normCode(name) === normCode(h.isin)) name = '';
    var out = {
      id: h.id, type: 'mf', memberId: h.memberId,
      schemeCode: hit ? hit.code : '', name: (hit && (!name || name.length < 6)) ? hit.name : name,
      isin: isMfIsin(h.isin) ? normCode(h.isin) : '', units: qty,
      invested: Math.round(qty * (+h.avgPrice || 0) * 100) / 100,
      buyDate: h.buyDate || '', source: h.source || '', folio: h.folio || '', migratedFrom: 'stock'
    };
    if (code) out.msId = code;
    if (+h.lastPrice > 0) out.lastNav = +h.lastPrice;
    if (h.notes) out.notes = h.notes;
    return out;
  }
  // One-time 2.10.0 migration. Returns the number of holdings moved from Stocks to Mutual funds.
  function migrateState(S, map) {
    var n = 0;
    (S.holdings || []).forEach(function (h, i) { if (stockIsMf(h)) { S.holdings[i] = toMf(h, map); n++; } });
    return n;
  }
  // Fill scheme code / name on MF holdings that carry a Morningstar code once a mapping is known.
  function applyMap(S, map) {
    var n = 0;
    (S.holdings || []).forEach(function (h) {
      if (h.type !== 'mf' || !h.msId || h.schemeCode) return;
      var hit = lookup(h.msId, map); if (!hit) return;
      h.schemeCode = hit.code; if (!h.name || h.name.length < 6) h.name = hit.name; n++;
    });
    return n;
  }

  var MfCodes = {
    BUNDLED: BUNDLED, normCode: normCode, isMsCode: isMsCode, isMfIsin: isMfIsin, findMsCode: findMsCode, mfCodeOf: mfCodeOf,
    expandName: expandName, searchQuery: searchQuery, pickScheme: pickScheme, lookup: lookup,
    fixDraft: fixDraft, fixDrafts: fixDrafts, stockIsMf: stockIsMf, toMf: toMf, migrateState: migrateState, applyMap: applyMap
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = MfCodes;
  else root.MfCodes = MfCodes;
})(typeof window !== 'undefined' ? window : this);

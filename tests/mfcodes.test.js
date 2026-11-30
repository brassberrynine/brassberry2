/* node tests/mfcodes.test.js — 2.10.0: Morningstar fund codes (Angel One 0P0001RK6R) are mutual funds; folio numbers. */
'use strict';
var assert = require('assert');
var M = require('../js/mfcodes.js');
var C = require('../js/core.js');
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }

check('Morningstar / Yahoo fund codes are recognised', function () {
  ['0P0001RK6R', '0p0001rk6r', '0P0001RK6R.BO', 'BSE:0P0000XVKR', ' 0P00011MAX ', 'F00001OEJR'].forEach(function (c) { assert.ok(M.isMsCode(c), c); });
  ['RELIANCE', 'INE002A01018', 'INF204KB14I2', '500325', '0P01', 'OP0001RK6R', '0P0001RK6R1', ''].forEach(function (c) { assert.ok(!M.isMsCode(c), c); });
  assert.strictEqual(M.findMsCode('HDFC PHARMA 0P0001RK6R 12.5'), '0P0001RK6R');
  assert.strictEqual(M.findMsCode('X0P0001RK6RY'), '');
  assert.ok(M.isMfIsin('INF179KC1HN2') && !M.isMfIsin('INE002A01018'));
});
check('bundled: 0P0001RK6R = HDFC Pharma and Healthcare Fund Direct Growth (AMFI 152082)', function () {
  var hit = M.lookup('0P0001RK6R.BO');
  assert.strictEqual(hit.code, '152082'); assert.ok(/HDFC Pharma and Healthcare Fund - Direct Plan - Growth/.test(hit.name));
});
check('Yahoo short names are expanded and searched', function () {
  assert.strictEqual(M.expandName('HDFC Pharma and Healthcare Dir Gr'), 'HDFC Pharma and Healthcare Direct Growth');
  assert.strictEqual(M.expandName('Nippon India Sm Cp Reg Gr'), 'Nippon India Small Cap Regular Growth');
  assert.strictEqual(M.searchQuery('HDFC Pharma and Healthcare Dir Gr'), 'HDFC Pharma Healthcare');
});
check('pickScheme chooses the Direct Growth plan', function () {
  var res = [{ schemeCode: 152081, schemeName: 'HDFC Pharma and Healthcare Fund - Direct Plan - IDCW Option' }, { schemeCode: 152082, schemeName: 'HDFC Pharma and Healthcare Fund - Direct Plan - Growth Option' },
    { schemeCode: 152083, schemeName: 'HDFC Pharma and Healthcare Fund - Regular Plan - IDCW Option' }, { schemeCode: 152084, schemeName: 'HDFC Pharma and Healthcare Fund - Regular Plan - Growth Option' }];
  var p = M.pickScheme(res, 'HDFC Pharma and Healthcare Dir Gr'); assert.strictEqual(p.schemeCode, '152082'); assert.ok(p.sure);
  assert.strictEqual(M.pickScheme(res, 'HDFC Pharma and Healthcare Reg Gr').schemeCode, '152084');
  assert.strictEqual(M.pickScheme(res, 'HDFC Pharma & Healthcare Fund Regular IDCW').schemeCode, '152083');
  assert.strictEqual(M.pickScheme([], 'x'), null);
});
check('Angel One holdings sheet: 0P code in the ISIN / symbol column becomes a mutual fund', function () {
  var rows = [['Client Name', 'RAJIV DUGAR'], [], ['Symbol', 'ISIN', 'Quantity', 'Avg. Price', 'LTP', 'Current Value'],
    ['RELIANCE', 'INE002A01018', 10, 2400, 2575, 25750],
    ['HDFC PHARMA AND HEALTHCARE DIR GR', '0P0001RK6R', 1234.567, 12.15, 18.04, 22271.59],
    ['0P0000XVKR', '0P0000XVKR', 50, 100, 120, 6000],
    ['NIFTYBEES', 'INF204KB14I2', 100, 250, 270, 27000]];
  var t = C.tableAuto(rows);
  var by = {}; t.drafts.forEach(function (d) { by[d.msId || d.symbol || d.name] = d; });
  assert.strictEqual(by.RELIANCE.type, 'stock');
  var f = by['0P0001RK6R']; assert.ok(f, 'fund row'); assert.strictEqual(f.type, 'mf'); assert.strictEqual(f.schemeCode, '152082'); assert.strictEqual(f.isin, '');
  assert.ok(/HDFC PHARMA/i.test(f.name));
  var g = by['0P0000XVKR']; assert.strictEqual(g.type, 'mf'); assert.strictEqual(g.symbol, ''); assert.strictEqual(g.name, ''); assert.strictEqual(g.schemeCode, undefined);
  assert.strictEqual(by.NIFTYBEES.type, 'mf'); // INF ISIN rows were already treated as funds by guessType (unchanged behaviour)
});
check('PDF / pasted text: 0P code row is a fund', function () {
  var d = C.parsePlainText('0P0001RK6R HDFC Pharma and Healthcare Dir Gr 1234.567 12.15\nTCS 5 3400');
  var f = d.filter(function (x) { return x.msId; })[0];
  assert.ok(f && f.type === 'mf' && f.schemeCode === '152082', JSON.stringify(d));
  assert.strictEqual(d.filter(function (x) { return x.symbol === 'TCS'; })[0].type, 'stock');
});
check('folio numbers: sheet column and CAS text', function () {
  var rows = [['Scheme Name', 'Folio No.', 'Units', 'Invested Amount', 'Current Value'], ['Parag Parikh Flexi Cap Fund Direct Growth', '12345678/90', 400, 25000, 35000], ['Parag Parikh Flexi Cap Fund Direct Growth', 91234567, 100, 9000, 9500]];
  var t = C.tableAuto(rows);
  assert.strictEqual(t.drafts[0].folio, '12345678/90'); assert.strictEqual(t.drafts[1].folio, '91234567'); assert.strictEqual(t.drafts[0].type, 'mf');
  // same scheme, two folios: not merged
  t.drafts.forEach(function (d) { d.schemeCode = '122639'; });
  assert.strictEqual(C.mergeDrafts(t.drafts).length, 2);
  var cas = C.parsePlainText('Folio No: 1234567/89 PAN: ABCDE1234F KYC: OK\nAxis Bluechip Fund - Direct Growth 150.25 units\nFolio No: 7777777\nMirae Asset Large Cap Fund Direct Growth 80.5 units');
  assert.strictEqual(cas.length, 2, JSON.stringify(cas)); assert.strictEqual(cas[0].folio, '1234567/89'); assert.strictEqual(cas[1].folio, '7777777');
});
check('holdings list shows the folio', function () {
  var r = C.holdingRow({ id: 'x', type: 'mf', schemeCode: '152082', name: 'HDFC Pharma', units: 10, invested: 100, folio: '1234/56', memberId: 'm' }, { members: [], navs: {} });
  assert.ok(/^Folio 1234\/56 · 10 units$/.test(r.sub), r.sub);
});
check('one-time migration: stocks with fund codes move to mutual funds', function () {
  var S = { holdings: [
    { id: 'a', type: 'stock', memberId: 'm1', symbol: '0P0001RK6R', isin: '0P0001RK6R', name: '0P0001RK6R', qty: 1234.567, avgPrice: 12.15, lastPrice: 18.04, buyDate: '2024-01-10', source: 'Angel One', exchange: 'NSE', position: 'long' },
    { id: 'b', type: 'stock', memberId: 'm1', symbol: '0P0000XVKR', name: 'Some Fund Dir Gr', qty: 50, avgPrice: 100, source: 'Angel One' },
    { id: 'c', type: 'stock', memberId: 'm1', symbol: 'TCS', name: 'TCS', qty: 5, avgPrice: 3400 },
    { id: 'd', type: 'stock', memberId: 'm1', symbol: 'NIFTYBEES', isin: 'INF204KB14I2', qty: 10, avgPrice: 250 },
    { id: 'e', type: 'stock', memberId: 'm1', symbol: 'INF179KC1HN2', isin: 'INF179KC1HN2', qty: 10, avgPrice: 20 }] };
  assert.strictEqual(M.migrateState(S, {}), 3);
  var a = S.holdings[0];
  assert.deepStrictEqual([a.type, a.schemeCode, a.units, a.invested, a.msId, a.lastNav, a.source, a.id], ['mf', '152082', 1234.567, 14999.99, '0P0001RK6R', 18.04, 'Angel One', 'a']);
  assert.ok(/HDFC Pharma and Healthcare/.test(a.name));
  var b = S.holdings[1]; assert.deepStrictEqual([b.type, b.schemeCode, b.name, b.msId], ['mf', '', 'Some Fund Dir Gr', '0P0000XVKR']);
  assert.strictEqual(S.holdings[2].type, 'stock'); assert.strictEqual(S.holdings[3].type, 'stock'); // ETF with a ticker stays
  assert.strictEqual(S.holdings[4].type, 'mf');
  // NAV fallback before the scheme is known: statement price x units
  var m = C.mfMetrics(a, null); assert.ok(Math.abs(m.value - 1234.567 * 18.04) < 0.01);
  // remembered mapping fills the scheme later
  assert.strictEqual(M.applyMap(S, { '0P0000XVKR': { code: '100001', name: 'Some Fund - Direct Plan - Growth' } }), 1);
  assert.strictEqual(S.holdings[1].schemeCode, '100001');
  assert.strictEqual(M.migrateState(S, {}), 0); // idempotent
});
check('re-import after migration updates the fund (matched by code), no duplicate', function () {
  var existing = [{ id: 'a', type: 'mf', msId: '0P0001RK6R', schemeCode: '152082', units: 1000, invested: 12000, name: 'HDFC Pharma' }];
  var drafts = [M.fixDraft({ symbol: '0P0001RK6R', name: 'HDFC PHARMA AND HEALTHCARE DIR GR', qty: 1234.567, invested: 15000, type: 'stock' })];
  var d = C.snapshotDiff(existing, drafts);
  assert.strictEqual(d.added.length, 0); assert.strictEqual(d.updated.length, 1); assert.strictEqual(d.removed.length, 0);
});
console.log(fails ? fails + ' FAILED' : 'all passed'); process.exit(fails ? 1 : 0);

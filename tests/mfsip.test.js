/* node tests/mfsip.test.js — calculate SIP units using the latest available historical NAV */
'use strict';
var assert = require('assert');
var C = require('../js/core.js');
var fails = 0;
function check(name, fn) { try { fn(); console.log('ok   ' + name); } catch (e) { fails++; console.log('FAIL ' + name + ': ' + e.message); } }

var history = [
  { date: '03-01-2025', nav: '12.5' },
  { date: '01-01-2025', nav: '10' },
  { date: '02-01-2025', nav: '11' },
  { date: '04-01-2025', nav: '0' }
];
check('uses exact-date NAV', function () {
  assert.deepStrictEqual(C.parseMfNavOnOrBefore(history, '2025-01-02'), { nav: 11, date: '2025-01-02' });
});
check('uses prior trading-day NAV when the SIP date has no NAV', function () {
  assert.deepStrictEqual(C.parseMfNavOnOrBefore(history, '2025-01-04'), { nav: 12.5, date: '2025-01-03' });
});
check('never uses a NAV after the selected SIP date', function () {
  assert.deepStrictEqual(C.parseMfNavOnOrBefore(history, '2024-12-31'), null);
});
check('ignores invalid NAV rows and invalid dates', function () {
  assert.deepStrictEqual(C.parseMfNavOnOrBefore([
    { date: 'bad-date', nav: '7' },
    { date: '01-01-2025', nav: '0' },
    { date: '02-01-2025', nav: 'NaN' }
  ], '2025-01-03'), null);
});
check('invalid inputs return no NAV', function () {
  assert.strictEqual(C.parseMfNavOnOrBefore(history, 'not-a-date'), null);
  assert.strictEqual(C.parseMfNavOnOrBefore(null, '2025-01-03'), null);
});
check('SIP installments are identified in the MF holding summary', function () {
  var row = C.holdingRow({ id: 'sip', type: 'mf', name: 'Example Fund', units: 2, invested: 100, sipInstallment: true }, { members: [], navs: {} });
  assert.ok(/2 units · SIP$/.test(row.sub), row.sub);
});

console.log(fails ? fails + ' check(s) failed' : 'all checks passed');
process.exit(fails ? 1 : 0);

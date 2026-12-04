const L = require('./src/logic.js');
const fmt = ls => ls ? ls.map(l => `${l.mai}.${l.sub}x${l.units}=${l.amt}`).join(' + ') : 'NULL';
const cases = [
  ['IMP', 70, '11.02x1=70'], ['IMP', 75, '11.01x15=75'], ['IMP', 140, '11.02x2=140'],
  ['IMP', 150, '11.01x30=150'], ['IMP', 100, '11.01x20=100'], ['IMP', 30, '11.01x6=30'], ['IMP', 73, 'NULL'],
  ['TRN', 570, '07.52x1=500 + 11.02x1=70'], ['TRN', 370, '07.52x1=300 + 11.02x1=70'], ['TRN', 1140, '07.52x2=1000 + 11.02x2=140'],
  ['TRN', 740, '07.52x1=500 + 11.01x48=240'], ['TRN', 640, '07.52x1=500 + 11.02x2=140'], ['TRN', 70, '11.02x1=70'], ['TRN', 571, 'NULL'], ['TRN', 505, '07.52x1=500 + 11.01x1=5'], ['TRN', 510, '07.52x1=500 + 11.01x2=10'], ['TRN', 305, '07.52x1=300 + 11.01x1=5'], ['TRN', 1005, '07.52x2=1000 + 11.01x1=5'], ['TRN', 515, '07.52x1=500 + 11.01x3=15'], ['TRN', 600, '07.52x1=500 + 11.01x20=100'], ['TRN', 650, '07.52x1=500 + 11.01x30=150'], ['TRN', 710, '07.52x1=500 + 11.02x3=210'], ['TRN', 780, '07.52x1=500 + 11.02x4=280'],
];
let bad = 0;
for (const [t, v, exp] of cases) { const got = fmt(L.splitTotal(v, t)); if (got !== exp) { bad++; console.log('FAIL', t, v, got, '!=', exp); } }
console.log('taxId sample valid:', L.taxIdValid('0113568001194'), 'bad digit:', L.taxIdValid('0113568001195'));
const ocr = `GT ORENOVHA DWJO000023168\nA0I2-0691O-12248\n0113568001194 STJ 000000\nM:36016910000000493 H:1\n615 PACKET`;
console.log('parse:', JSON.stringify(L.parseDeclaration(ocr)));
console.log('branch 4->6:', L.normBranch('0001'), 'split:', JSON.stringify(L.splitDclNo('A012-06910-12248')));
console.log(bad ? `${bad} FAILED` : 'all split cases pass');
const extra = [
  ['spaced', 'A012-06910-12248\n0113568 001194 STR 000000', '0113568001194', '000000'],
  ['badcheck', 'A012-06910-12248\n0113568001195 AAA 000000', '0113568001195', '000000'],
  ['manifest only', 'M:36016910000000493 H:1', '', ''],
];
for (const [n, txt, tax, brn] of extra) { const p = L.parseDeclaration(txt); console.log(n, p.taxId === tax && p.branch === brn ? 'ok' : 'FAIL ' + JSON.stringify(p)); }
for (const [s, b] of [['0113568001194 @1911 000000\n', '000000'], ['0113568001194 131 000000\n', '000000'], ['0113568001194 11 0001\n', '000001'], ['0113568001194 STR\n123456', '']]) {
  const p = L.parseDeclaration(s); console.log('branch', JSON.stringify(s), p.branch === b ? 'ok' : 'FAIL ' + p.branch);
}
// splitOptions: first option must equal splitTotal; show alternatives
for (const [t, v] of [['IMP',70],['IMP',75],['IMP',140],['IMP',150],['IMP',30],['IMP',73],['TRN',570],['TRN',1500],['TRN',2100],['TRN',640],['TRN',140]]) {
  const o = L.splitOptions(v, t); const same = fmt(o[0] || null) === fmt(L.splitTotal(v, t));
  console.log(t, v, same ? 'first=default' : 'MISMATCH', '|', o.map(fmt).join('  ||  '));
}

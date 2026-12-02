// node test_dcl.js — declaration-number finder against noisy OCR text
const L = require('./src/logic.js');
const NOW = new Date(2026, 11, 2); // 2 Dec 2026 = Dec 2569
const cases = [
  ['label + draft above', 'เลขที่ใบขนสินค้า DWJO000023168\nA012-06910-12248', 'A0120691012248'],
  ['draft and number on one line', 'DWJO000023168 A012-06910-12248', 'A0120691012248'],
  ['no hyphens', 'DWJO000023168 A0120691012248', 'A0120691012248'],
  ['spaces instead of hyphens', 'A012 06910 12248', 'A0120691012248'],
  ['glued to draft', 'A0120691012248DWJO000023168', 'A0120691012248'],
  ['A read as 4', '4012-06910-12248', 'A0120691012248'],
  ['A read as N', 'N012-06910-12248', 'N0120691012248'],
  ['letter dropped', '012-06910-12248', 'A0120691012248'],
  ['O/I confusions', 'A0I2-O69I0-I2248', 'A0120691012248'],
  ['split over 2 lines', 'A012-06910-\n12248', 'A0120691012248'],
  ['odd separators', 'A012~06910=12248', 'A0120691012248'],
  ['transit', 'A012-26911-00457', 'A0122691100457'],
  ['older month (Sep)', 'A012-06909-00001', 'A0120690900001'],
  ['wrong year rejected', 'A012-06210-12248', ''],
  ['bad type digit rejected', 'A012-56910-12248', ''],
  ['manifest number only', 'M:36016910000000493\nH:1', ''],
  ['tax line only', '0113568001194 สาขา 000000', ''],
  ['amounts only', '100,059.00 (0.00)\n66,150.00 (0.00)', ''],
  ['dates only', 'STATUS = 0109 12/10/2569 00:00:00', ''],
  ['real OCR line from photo 3', 'BAT on ss ron Fy, ewe A012-06910-12248 DWIO000023168', 'A0120691012248'],
];
let bad = 0;
for (const [name, txt, want] of cases) {
  const p = L.parseDeclaration(txt, NOW);
  const got = p.potLdg + p.dclNum;
  const ok = got === want;
  if (!ok) bad++;
  console.log((ok ? 'ok  ' : 'FAIL') + ' ' + name.padEnd(32) + ' -> ' + (got || '(none)') + (p.potLdg ? '  score ' + p.dclScore.toFixed(1) : ''));
}
// tax ID printed with hyphens
const t = L.parseDeclaration('เลขประจำตัวผู้เสียภาษี 0-1135-68001-19-4 สาขา 000000', NOW);
console.log((t.taxId === '0113568001194' && t.branch === '000000' ? 'ok  ' : 'FAIL') + ' hyphenated tax ID'.padEnd(33) + ' -> ' + t.taxId + ' / ' + t.branch);
if (!(t.taxId === '0113568001194' && t.branch === '000000')) bad++;
console.log(bad ? bad + ' FAILED' : 'all pass');

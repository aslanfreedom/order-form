// node test_dcl.js — declaration-number finder against noisy OCR text
const L = require('./src/logic.js');
const NOW = new Date(2026, 11, 2); // 2 Dec 2026 = Dec 2569
const cases = [
  ['label + draft above', 'เลขที่ใบขนสินค้า DWJO000000001\nA012-06910-12345', 'A0120691012345'],
  ['draft and number on one line', 'DWJO000000001 A012-06910-12345', 'A0120691012345'],
  ['no hyphens', 'DWJO000000001 A0120691012345', 'A0120691012345'],
  ['spaces instead of hyphens', 'A012 06910 12345', 'A0120691012345'],
  ['glued to draft', 'A0120691012345DWJO000000001', 'A0120691012345'],
  ['A read as 4', '4012-06910-12345', 'A0120691012345'],
  ['A read as N', 'N012-06910-12345', 'N0120691012345'],
  ['letter dropped', '012-06910-12345', 'A0120691012345'],
  ['O/I confusions', 'A0I2-O69I0-I2345', 'A0120691012345'],
  ['split over 2 lines', 'A012-06910-\n12345', 'A0120691012345'],
  ['odd separators', 'A012~06910=12345', 'A0120691012345'],
  ['transit', 'A012-26911-00123', 'A0122691100123'],
  ['older month (Sep)', 'A012-06909-00001', 'A0120690900001'],
  ['wrong year rejected', 'A012-06210-12345', ''],
  ['bad type digit rejected', 'A012-56910-12345', ''],
  ['manifest number only', 'M:36016910000000001\nH:1', ''],
  ['tax line only', '0999900000112 สาขา 000000', ''],
  ['amounts only', '100,059.00 (0.00)\n66,150.00 (0.00)', ''],
  ['dates only', 'STATUS = 0109 12/10/2569 00:00:00', ''],
  ['real OCR line from photo 3', 'BAT on ss ron Fy, ewe A012-06910-12345 DWIO000000001', 'A0120691012345'],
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
const t = L.parseDeclaration('เลขประจำตัวผู้เสียภาษี 0-9999-00000-11-2 สาขา 000000', NOW);
console.log((t.taxId === '0999900000112' && t.branch === '000000' ? 'ok  ' : 'FAIL') + ' hyphenated tax ID'.padEnd(33) + ' -> ' + t.taxId + ' / ' + t.branch);
if (!(t.taxId === '0999900000112' && t.branch === '000000')) bad++;
console.log(bad ? bad + ' FAILED' : 'all pass');

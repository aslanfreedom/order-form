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
// branch numbers: any length, left-padded to 6; the label before it may be junk or digits
let bbad = 0;
for (const [txt, want] of [
  ['0999900000228 00070', '000070'], ['0999900000228 70', '000070'], ['0999900000228 1', '000001'], ['0999900000228 12345', '012345'], ['0999900000228 0070', '000070'],
  ['0999900000112 @1911 000000', '000000'], ['0999900000112 131 000000', '000000'], ['0999900000112 STR 000000', '000000'],
  ['0999900000228 00070 TNTN 0.00', '000070'], ['0999900000228 00070 0.00', '000070'], ['0999900000112 สาขา 000000', '000000'],
  ['0999900000112 1 000000 [Fmt', '000000'], ['0999900000333 สาขา 000000)', '000000'],
  // real OCR lines from the QINM photo: label glued to the branch / junk before it
  ['0999900000333 8131000000}', '000000'], ['0999900000449 @717 000000 |', '000000'], ['0999900000228 813100070', '000070'],
  ['0999900000333 A111 000000', '000000'], ['0999900000333 4721000000', '000000'], ['0999900000333 131', '000131'], ['0999900000333 @1911 70', '000070'],
]) { const p = L.parseDeclaration(txt, NOW); const ok = p.branch === want; if (!ok) bbad++; console.log((ok ? 'ok  ' : 'FAIL') + ' branch ' + JSON.stringify(txt).padEnd(36) + ' -> ' + p.branch); }
console.log(bbad ? bbad + ' branch FAILED' : 'branch all pass');

// tax ID: the broker's card no. (personal ID, valid checksum) must not beat the importer's company tax ID
{
  let tb = 0;
  const pid = (() => { for (let n = 199990000055; ; n++) { const id = String(n) + '0'; for (let c = 0; c < 10; c++) { const x = String(n) + c; if (L.taxIdValid(x)) return x; } } })();
  const cases = [
    ['CARD NO ' + pid + '\nIMPORTER A 0999900000228', '0999900000228', 'card no. read before the company ID'],
    ['IMPORTER A 0999900000228\nCARD NO ' + pid, '0999900000228', 'company ID first'],
    ['IMPORTER ' + pid + ' 000000', pid, 'personal importer, only ID on sheet'],
  ];
  for (const [txt, want, name] of cases) { const p = L.parseDeclaration(txt, NOW); const ok = p.taxId === want; if (!ok) tb++; console.log((ok ? 'ok  ' : 'FAIL') + ' tax ' + name.padEnd(36) + ' -> ' + p.taxId); }
  const r = (id, b) => L.taxRank({ taxId: id, branch: b });
  const ok = r('0999900000228', '000066') > r('0999900000228', '') && r('0999900000228', '') > r(pid, '') && r(pid, '') > r('0999900000229', '');
  if (!ok) tb++; console.log((ok ? 'ok  ' : 'FAIL') + ' taxRank order');
  console.log(tb ? tb + ' tax FAILED' : 'tax all pass');
}

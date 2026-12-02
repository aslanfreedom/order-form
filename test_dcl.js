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
// branch numbers: any length, left-padded to 6; the label before it may be junk or digits
let bbad = 0;
for (const [txt, want] of [
  ['0105539107526 00070', '000070'], ['0105539107526 70', '000070'], ['0105539107526 1', '000001'], ['0105539107526 12345', '012345'], ['0105539107526 0070', '000070'],
  ['0113568001194 @1911 000000', '000000'], ['0113568001194 131 000000', '000000'], ['0113568001194 STR 000000', '000000'],
  ['0105539107526 00070 TNTN 0.00', '000070'], ['0105539107526 00070 0.00', '000070'], ['0113568001194 สาขา 000000', '000000'],
  ['0113568001194 1 000000 [Fmt', '000000'], ['0105566048748 สาขา 000000)', '000000'],
  // real OCR lines from the QINM photo: label glued to the branch / junk before it
  ['0105566048748 8131000000}', '000000'], ['0105568162416 @717 000000 |', '000000'], ['0105539107526 813100070', '000070'],
  ['0105566048748 A111 000000', '000000'], ['0105566048748 4721000000', '000000'], ['0105566048748 131', '000131'], ['0105566048748 @1911 70', '000070'],
]) { const p = L.parseDeclaration(txt, NOW); const ok = p.branch === want; if (!ok) bbad++; console.log((ok ? 'ok  ' : 'FAIL') + ' branch ' + JSON.stringify(txt).padEnd(36) + ' -> ' + p.branch); }
console.log(bbad ? bbad + ' branch FAILED' : 'branch all pass');

// tax ID: the broker's card no. (personal ID, valid checksum) must not beat the importer's company tax ID
{
  let tb = 0;
  const pid = (() => { for (let n = 140990308521; ; n++) { const id = String(n) + '0'; for (let c = 0; c < 10; c++) { const x = String(n) + c; if (L.taxIdValid(x)) return x; } } })();
  const cases = [
    ['CARD NO ' + pid + '\nCAL-COMP 0105539107526', '0105539107526', 'card no. read before the company ID'],
    ['CAL-COMP 0105539107526\nCARD NO ' + pid, '0105539107526', 'company ID first'],
    ['IMPORTER ' + pid + ' 000000', pid, 'personal importer, only ID on sheet'],
  ];
  for (const [txt, want, name] of cases) { const p = L.parseDeclaration(txt, NOW); const ok = p.taxId === want; if (!ok) tb++; console.log((ok ? 'ok  ' : 'FAIL') + ' tax ' + name.padEnd(36) + ' -> ' + p.taxId); }
  const r = (id, b) => L.taxRank({ taxId: id, branch: b });
  const ok = r('0105539107526', '000066') > r('0105539107526', '') && r('0105539107526', '') > r(pid, '') && r(pid, '') > r('0105539107527', '');
  if (!ok) tb++; console.log((ok ? 'ok  ' : 'FAIL') + ' taxRank order');
  console.log(tb ? tb + ' tax FAILED' : 'tax all pass');
}

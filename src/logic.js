// Shared logic: split total into receipt codes, Thai tax-ID checksum, OCR text parsing.
// Inlined into index.html; also loaded by test.js in Node.

function splitTotal(total, type) {
  return splitOptions(total, type, 1)[0] || null;
}
function withAmt(l) { l.amt = l.units * l.price; return l; }

// Every valid way to split a total, preferred first (splitTotal returns the first).
function splitOptions(total, type, max) {
  total = Math.round(Number(total)); max = max || 4;
  var out = [];
  if (!(total > 0)) return out;
  if (type === 'IMP') {
    // 11.01 and 11.02 are never used together: all 11.02 if it divides by 70 (preferred), else all 11.01
    if (total % 70 === 0) out.push([withAmt({ mai: '11', sub: '02', units: total / 70, price: 70 })]);
    if (total % 5 === 0 && out.length < max) out.push([withAmt({ mai: '11', sub: '01', units: total / 5, price: 5 })]);
  } else {
    // 07.52 (500 truck / 300 pickup, never mixed) + the rest as 11.02 (divides by 70) or 11.01 (x5).
    // A rest that divides by 70 is always 11.02. Other 11.01 rests are offered when no 11.02 split fits, or when
    // small (under 70). Truck first, then 11.02 before 11.01, then the smaller rest.
    var cands = [];
    [500, 300].forEach(function (P, pi) {
      for (var c = Math.floor(total / P); c >= 1; c--) {
        var rem = total - P * c, ls = [{ mai: '07', sub: '52', units: c, price: P }];
        if (rem % 70 === 0) cands.push({ k: [pi, 0, rem], ls: rem ? ls.concat({ mai: '11', sub: '02', units: rem / 70, price: 70 }) : ls });
        else if (rem % 5 === 0) cands.push({ k: [pi, 1, rem], ls: ls.concat({ mai: '11', sub: '01', units: rem / 5, price: 5 }) });
      }
    });
    if (total % 70 === 0) cands.push({ k: [2, 0, 0], ls: [{ mai: '11', sub: '02', units: total / 70, price: 70 }] });
    var has1102 = cands.some(function (c) { return c.k[1] === 0; });
    cands = cands.filter(function (c) { return c.k[1] === 0 || !has1102 || c.k[2] < 70; });
    cands.sort(function (a, b) { return a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.k[2] - b.k[2]; });
    out = cands.slice(0, max).map(function (c) { return c.ls.map(withAmt); });
  }
  return out;
}

function taxIdValid(id) {
  if (!/^\d{13}$/.test(id)) return false;
  var s = 0;
  for (var i = 0; i < 12; i++) s += Number(id[i]) * (13 - i);
  return (11 - (s % 11)) % 10 === Number(id[12]);
}

// Fix common OCR letter/digit confusions inside a digit-only group
function digits(s) {
  return s.replace(/[OQD]/g, '0').replace(/[IL|]/g, '1').replace(/S/g, '5').replace(/B/g, '8').replace(/Z/g, '2').replace(/G/g, '6');
}

// ---- declaration number ----
// Letter + 3 digits + type (0 import, 1 export, 2 transit) + YY (Buddhist year) + MM + 5-digit running no.
// e.g. A012-06910-12248 = A·012·0·69·10·12248. Printed with or without hyphens. OCR may misread or drop the
// hyphens, misread/drop the letter, or split it over two lines; the draft no. nearby (letters, e.g. DWJO000023168)
// is unrelated. Candidates are scored on that structure (type digit, recent year and month) so stray numbers lose.
var DLIKE = { O: '0', Q: '0', D: '0', U: '0', I: '1', L: '1', '|': '1', '!': '1', Z: '2', S: '5', $: '5', B: '8', G: '6' };
var DSEP = /[\s\-–—_.,:;~='"`]/;
function findDeclarations(lines, now) {
  now = now || new Date();
  var yy = (now.getFullYear() + 543) % 100, nowM = yy * 12 + now.getMonth();
  var srcs = lines.map(function (l, i) { return { s: String(l).toUpperCase(), idx: [i], pen: 0 }; });
  for (var n = 0; n + 1 < lines.length; n++) srcs.push({ s: (lines[n] + ' ' + lines[n + 1]).toUpperCase(), idx: [n, n + 1], pen: 1 });
  var best = {};
  srcs.forEach(function (src) {
    var s = src.s;
    for (var i = 0; i < s.length; i++) {
      if (i && /[A-Z0-9]/.test(s[i - 1])) continue; // must start a word
      var c = s[i], tries;
      if (/[A-Z]/.test(c)) tries = [{ L: c, j: i + 1, pen: c === 'A' ? 0 : 0.5 }];
      else if (/[0-9]/.test(c)) tries = [{ L: 'A', j: i, pen: 2 }, { L: 'A', j: i + 1, pen: c === '4' ? 1 : 1.5 }]; // letter dropped / read as a digit
      else continue;
      tries.forEach(function (t) {
        var d = '', seps = [], subs = 0, j = t.j;
        for (; j < s.length && d.length < 13; j++) {
          var ch = s[j];
          if (/[0-9]/.test(ch)) d += ch;
          else if (DLIKE[ch]) { d += DLIKE[ch]; subs++; }
          else if (DSEP.test(ch)) { if (d.length && seps[seps.length - 1] !== d.length) seps.push(d.length); }
          else break;
        }
        if (d.length < 13 || (j < s.length && /[0-9]/.test(s[j]))) return; // too short, or part of a longer number
        var type = d[3], Y = Number(d.substr(4, 2)), M = Number(d.substr(6, 2)), ago = nowM - (Y * 12 + M - 1);
        var score = -src.pen - t.pen - subs * 0.7;
        score += type === '0' || type === '2' ? 4 : type === '1' ? 1 : -4;
        score += Y === yy || Y === (yy + 99) % 100 ? 4 : -3;
        score += M >= 1 && M <= 12 ? 2 : -3;
        if (M >= 1 && M <= 12 && ago >= 0 && ago <= 4) score += 1;
        if (seps.length === 2 && seps[0] === 3 && seps[1] === 8) score += 1.5; else score -= 0.3 * seps.length;
        var key = t.L + d;
        if (!best[key] || best[key].score < score) best[key] = { potLdg: t.L + d.slice(0, 3), dclNum: d.slice(3), score: score, idx: src.idx };
      });
    }
  });
  return Object.keys(best).map(function (k) { return best[k]; }).sort(function (a, b) { return b.score - a.score; });
}

function parseDeclaration(text, now) {
  var t = text.toUpperCase();
  var out = { potLdg: '', dclNum: '', dclScore: -99, dclLines: null, taxId: '', branch: '' };
  var dc = findDeclarations(t.split('\n'), now)[0];
  if (dc && dc.score >= 7) { out.potLdg = dc.potLdg; out.dclNum = dc.dclNum; out.dclScore = dc.score; out.dclLines = dc.idx; }
  // Tax ID: a 13-digit group (OCR may split it with spaces, some forms print hyphens), preferring one that passes
  // the checksum. If none passes, keep the first one anyway so the user only fixes the wrong digit (shown red).
  var cands = [];
  [t, t.replace(/([0-9]) (?=[0-9])/g, '$1'), t.replace(/([0-9])\s*[-–—]\s*(?=[0-9])/g, '$1')].forEach(function (src) {
    var re = /(^|[^0-9A-Z:])([0-9OQDILSBZG]{13})(?![0-9])/g, g;
    while ((g = re.exec(src))) {
      var id = digits(g[2]);
      if (/^\d{13}$/.test(id)) cands.push({ id: id, rest: src.slice(re.lastIndex, re.lastIndex + 40) });
    }
  });
  // company tax IDs start with 0; a valid one not starting with 0 is a personal ID (e.g. the broker's card no.)
  var valid = cands.filter(function (c) { return taxIdValid(c.id); });
  var pick = valid.filter(function (c) { return c.id[0] === '0'; })[0] || valid[0] || cands[0];
  if (pick) {
    out.taxId = pick.id;
    var bi = branchInfo(pick.rest); out.branch = bi.branch; out.branchWeak = bi.weak;
  }
  return out;
}

// Branch no. after a tax ID (same line, or the cell beside it). Printed as 6 digits or just the last few
// (e.g. 000000, 00070), so it's left-padded to 6. Its label (สาขา / ลำดับที่) is often read as junk — sometimes
// digits like 131 / 1911, sometimes glued on (8131000000). Real branch numbers start with 0 or are 5+ digits;
// label junk is 1-4 digits not starting with 0. Glued runs keep their longest tail (≤6) that starts with 0.
// Takes the last such token among the next three; stops at an amount (has . or ,).
// Branch = the number after the tax ID, often printed without its leading zeros (70 = 000070, 1 = 000001).
// A token that starts with 0 or has 5+ digits is "strong"; a short one (e.g. 70) is used only when no strong one
// is there, because OCR also turns the label "สาขา" into short junk digits like 131.
// How much to trust a tax-ID read: importer row (has a branch) > company ID (starts with 0) > other valid
// 13-digit ID (personal ID, e.g. the customs broker's card no. บัตรผ่านพิธีการ) > fails the checksum.
function taxRank(q) {
  if (!q || !taxIdValid(q.taxId)) return 0;
  return q.branch ? 3 : q.taxId[0] === '0' ? 2 : 1;
}

function branchInfo(text) {
  var toks = String(text).split('\n')[0].trim().split(/\s+/).slice(0, 3), strong = '', weak = '';
  for (var i = 0; i < toks.length; i++) {
    if (/[.,]/.test(toks[i])) break;
    var t = toks[i].replace(/^[^0-9A-Z]+|[^0-9A-Z]+$/g, '');
    if (!/^[0-9OQD]+$/.test(t)) continue;
    t = digits(t);
    if (t.length > 6) {
      for (var n = 6; n >= 1; n--) if (t.slice(-n)[0] === '0') { strong = t.slice(-n); break; }
    } else if (t[0] === '0' || t.length >= 5) strong = t;
    else weak = t;
  }
  var b = strong || weak;
  return { branch: b ? normBranch(b) : '', weak: !strong && !!weak };
}
function branchFrom(text) { return branchInfo(text).branch; }

function normBranch(b) {
  b = String(b || '').replace(/\D/g, '');
  if (b.length === 4) return '00' + b;
  if (b.length < 6 && b.length > 0) return ('000000' + b).slice(-6);
  return b;
}

// Split "A012-06910-12248" / "A0120691012248" typed by hand
function splitDclNo(s) {
  var c = String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  var m = c.match(/^([A-Z]\d{3})(\d{10})$/);
  return m ? { potLdg: m[1], dclNum: m[2] } : null;
}

if (typeof module !== 'undefined') module.exports = { splitTotal: splitTotal, splitOptions: splitOptions, taxIdValid: taxIdValid, parseDeclaration: parseDeclaration, findDeclarations: findDeclarations, normBranch: normBranch, branchFrom: branchFrom, branchInfo: branchInfo, taxRank: taxRank, splitDclNo: splitDclNo };

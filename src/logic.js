// Shared logic: split total into receipt codes, Thai tax-ID checksum, OCR text parsing.
// Inlined into index.html; also loaded by test.js in Node.

function splitTotal(total, type) {
  total = Math.round(Number(total));
  if (!(total > 0)) return null;
  var lines = [];
  if (type === 'IMP') {
    // 11.02 (70) first, remainder must be multiple of 5 -> 11.01
    var b = Math.floor(total / 70), r = total - 70 * b;
    if (r % 5 !== 0) return null;
    if (r > 0) lines.push({ mai: '11', sub: '01', units: r / 5, price: 5 });
    if (b > 0) lines.push({ mai: '11', sub: '02', units: b, price: 70 });
  } else {
    // 07.52 truck (500) first, then pickup (300); remainder multiple of 70 -> 11.02
    var prices = [500, 300];
    for (var p = 0; p < prices.length; p++) {
      for (var c = Math.floor(total / prices[p]); c >= 1; c--) {
        var rem = total - prices[p] * c;
        if (rem % 70 === 0) {
          lines.push({ mai: '07', sub: '52', units: c, price: prices[p] });
          if (rem > 0) lines.push({ mai: '11', sub: '02', units: rem / 70, price: 70 });
          return lines.map(withAmt);
        }
      }
    }
    if (total % 70 !== 0) return null;
    lines.push({ mai: '11', sub: '02', units: total / 70, price: 70 });
  }
  return lines.map(withAmt);
}
function withAmt(l) { l.amt = l.units * l.price; return l; }

// Every valid way to split a total, preferred first (the first one equals splitTotal's answer).
function splitOptions(total, type, max) {
  total = Math.round(Number(total)); max = max || 4;
  var out = [];
  if (!(total > 0)) return out;
  if (type === 'IMP') {
    for (var b = Math.floor(total / 70); b >= 0 && out.length < max; b--) {
      var r = total - 70 * b;
      if (r % 5 !== 0) continue;
      var ls = [];
      if (r > 0) ls.push({ mai: '11', sub: '01', units: r / 5, price: 5 });
      if (b > 0) ls.push({ mai: '11', sub: '02', units: b, price: 70 });
      out.push(ls.map(withAmt));
    }
  } else {
    [500, 300].forEach(function (P) {
      for (var c = Math.floor(total / P); c >= 1 && out.length < max; c--) {
        var rem = total - P * c;
        if (rem % 70 !== 0) continue;
        var ls = [{ mai: '07', sub: '52', units: c, price: P }];
        if (rem > 0) ls.push({ mai: '11', sub: '02', units: rem / 70, price: 70 });
        out.push(ls.map(withAmt));
      }
    });
    if (out.length < max && total % 70 === 0) out.push([withAmt({ mai: '11', sub: '02', units: total / 70, price: 70 })]);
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

function parseDeclaration(text) {
  var t = text.toUpperCase();
  var out = { potLdg: '', dclNum: '', taxId: '', branch: '' };
  // Declaration no. like A012-06910-12248
  var m = t.match(/([A-Z])\s*([0-9OQDILSBZG]{3})\s*[-–]\s*([0-9OQDILSBZG]{5})\s*[-–]\s*([0-9OQDILSBZG]{5})/);
  if (m) { out.potLdg = m[1] + digits(m[2]); out.dclNum = digits(m[3]) + digits(m[4]); }
  // Tax ID: a 13-digit group (OCR may split it with spaces), preferring one that passes the checksum.
  // If none passes, keep the first one anyway so the user only fixes the wrong digit (shown red).
  var cands = [];
  [t, t.replace(/([0-9]) (?=[0-9])/g, '$1')].forEach(function (src) {
    var re = /(^|[^0-9A-Z:])([0-9OQDILSBZG]{13})(?![0-9])/g, g;
    while ((g = re.exec(src))) {
      var id = digits(g[2]);
      if (/^\d{13}$/.test(id)) cands.push({ id: id, rest: src.slice(re.lastIndex, re.lastIndex + 40) });
    }
  });
  var pick = cands.filter(function (c) { return taxIdValid(c.id); })[0] || cands[0];
  if (pick) {
    out.taxId = pick.id;
    // branch is on the same line; the Thai word "สาขา" before it is sometimes read as digits (e.g. "@1911"),
    // so prefer a 6-digit group, else the last 4-digit group on that line
    var line = pick.rest.split('\n')[0];
    var six = line.match(/(^|[^0-9])([0-9OQD]{6})(?![0-9])/);
    var fours = line.match(/[0-9OQD]{4}(?![0-9])/g);
    if (six) out.branch = digits(six[2]);
    else if (fours) out.branch = normBranch(digits(fours[fours.length - 1]));
  }
  return out;
}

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

if (typeof module !== 'undefined') module.exports = { splitTotal: splitTotal, splitOptions: splitOptions, taxIdValid: taxIdValid, parseDeclaration: parseDeclaration, normBranch: normBranch, splitDclNo: splitDclNo };

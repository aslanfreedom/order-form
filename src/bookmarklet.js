(async function () {
  var Q = '__DB__/q___KEY__/items';
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var until = async function (fn, ms) {
    for (var t = 0; t < ms; t += 150) { if (fn()) return true; await sleep(150); }
    return false;
  };
  function find(w, name) {
    try { if (w.document.getElementsByName(name).length) return w; } catch (e) {}
    for (var i = 0; i < w.frames.length; i++) { var r = find(w.frames[i], name); if (r) return r; }
    return null;
  }
  var w = find(top, 'cmpTaxNum');
  var F0 = function (n) { return w.document.getElementsByName(n)[0]; };
  var dirty = w && (F0('cmpTaxNum').value || F0('dclNum').value || w.document.getElementsByName('rctMaiCde').length > 1 || w.document.getElementsByName('rctMaiCde')[0].value);
  if (w && dirty && !F0('ordNum').value) { alert('ฟอร์มมีข้อมูลที่ยังไม่บันทึก — กด Update หรือ Clear ก่อน'); return; }
  if (!w || dirty) {
    // no blank form yet (search page, or an order that was just saved): press New
    var s0 = find(top, 'NEW');
    if (!s0) { alert('เปิดหน้า Order Form ก่อน'); return; }
    var oldDoc = s0.document;
    s0.document.getElementsByName('NEW')[0].click();
    var fresh = await until(function () {
      var x = find(top, 'cmpTaxNum');
      return x && x.document !== oldDoc && x.document.readyState === 'complete';
    }, 10000);
    if (!fresh) { alert('เปิดฟอร์มใหม่ไม่ได้ ลองกด New เอง'); return; }
    w = find(top, 'cmpTaxNum');
  }
  var d = w.document;
  var A = function (n) { return d.getElementsByName(n); };
  var F = function (n) { return A(n)[0]; };
  var set = function (e, v) { e.focus(); e.value = v; e.blur(); };
  var banner = function (html, bad) {
    var b = d.getElementById('__ofb') || d.body.appendChild(d.createElement('div'));
    b.id = '__ofb';
    b.style.cssText = 'position:fixed;top:4px;right:4px;z-index:99999;padding:8px 12px;border-radius:6px;font:14px sans-serif;max-width:360px;color:#fff;background:' + (bad ? '#c62828' : '#1f6b35');
    b.innerHTML = html;
    b.onclick = function () { b.remove(); };
  };

  // Receipt description, read from the same list the system's search popup shows
  async function desc(mai, sub) {
    try {
      var p = new URLSearchParams({ rtnFrm: 'frmIMPE4160', rtnFld_1: 'rctMaiCde', rtnFld_2: 'rctSubCde', rtnFld_3: 'rctDsc',
        rctMaiCdeSrh: mai, rctSubCdeSrh: sub, chkAct: 'N', act: 'INQ', callbackRow: '0', callbackFunctionName: 'callIMPE4160' });
      var r = await w.fetch('/IMP/Ent/ReceiptListServlet', { method: 'POST', body: p, credentials: 'include' });
      var buf = await r.arrayBuffer();
      var html = new TextDecoder(/utf-8/i.test(r.headers.get('content-type') || '') ? 'utf-8' : 'windows-874').decode(buf);
      var rows = new DOMParser().parseFromString(html, 'text/html').querySelectorAll('tr');
      var re = new RegExp('^' + mai + '\\s*\\.\\s*' + sub + '\\s+(.+)$');
      for (var k = 0; k < rows.length; k++) {
        var m = rows[k].textContent.replace(/\s+/g, ' ').trim().match(re);
        if (m) return m[1];
      }
    } catch (e) {}
    return '';
  }

  async function fill(it, left) {
    var warn = [], i, l;
    banner('กำลังกรอก ' + it.potLdg + '-' + it.dclNum + ' …');
    set(F('potLdg'), it.potLdg);
    set(F('dclNum'), it.dclNum);
    set(F('cmpTaxNum'), it.taxId);
    set(F('cmpBrn'), it.branch);
    if (!(await until(function () { return F('cmpNme').value; }, 6000))) warn.push('ไม่พบชื่อบริษัท — เช็กเลขผู้เสียภาษี/สาขา');
    for (i = 0; i < it.lines.length; i++) {
      l = it.lines[i];
      if (A('rctMaiCde').length <= i) {
        w.addRowDtl();
        await until(function () { return A('rctMaiCde').length > i; }, 3000);
      }
      set(A('rctMaiCde')[i], l.mai);
      set(A('rctSubCde')[i], l.sub);
      // the system may run its own lookup popup (blocked when run from a bookmark); let it settle
      await sleep(800);
      if (A('rctMaiCde')[i].value !== l.mai || A('rctSubCde')[i].value !== l.sub) {
        A('rctMaiCde')[i].value = l.mai; A('rctSubCde')[i].value = l.sub;
      }
      if (!A('rctDsc')[i].value) A('rctDsc')[i].value = await desc(l.mai, l.sub);
      if (!A('rctDsc')[i].value) warn.push('รหัส ' + l.mai + '.' + l.sub + ' ไม่ขึ้นคำอธิบาย');
      set(A('dtyAmt')[i], String(l.amt));
    }
    set(F('totTax'), String(it.total));
    await sleep(500);
    for (i = 0; i < it.lines.length; i++) {
      l = it.lines[i];
      if (A('rctMaiCde')[i].value !== l.mai || A('rctSubCde')[i].value !== l.sub || Number(A('dtyAmt')[i].value.replace(/,/g, '')) !== l.amt)
        warn.push('แถว ' + (i + 1) + ' ไม่ตรง ต้องเป็น ' + l.mai + '.' + l.sub + ' = ' + l.amt);
    }
    F('UPD').addEventListener('click', function () {
      fetch(Q + '/' + it.id + '.json', { method: 'PATCH', keepalive: true, body: JSON.stringify({ status: 'DONE', doneAt: new Date().toISOString() }) });
    }, { once: true });
    var summary = it.lines.map(function (l) { return l.mai + '.' + l.sub + '×' + l.units; }).join(' + ');
    banner('<b>' + it.potLdg + '-' + it.dclNum + '</b><br>' + summary + ' = ' + it.total + ' บาท<br>' +
      (warn.length ? '⚠ ' + warn.join('<br>⚠ ') + '<br>' : '') +
      'ตรวจแล้วกด Update · เหลือในคิว ' + (left - 1), warn.length > 0);
  }

  try {
    var r = await fetch(Q + '.json?_=' + Date.now());
    var all = (await r.json()) || {};
  } catch (e) { alert('ต่อคิวไม่ได้ — เช็กอินเทอร์เน็ต'); return; }
  var list = Object.keys(all).map(function (k) { var x = all[k]; x.id = k; return x; })
    .filter(function (x) { return x.status === 'PENDING' && x.type === 'IMP'; })
    .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  if (!list.length) { alert('ไม่มีใบขนรอในคิว'); return; }
  fill(list[0], list.length);
})();

// Served as bm.js and loaded by the bookmark (a tiny loader that sets window.__OFQ to the queue URL).
// Editing this file updates every installed bookmark — no reinstall needed.
(async function () {
  var Q = window.__OFQ;
  if (!Q) { alert('บุ๊กมาร์กไม่มีรหัสคิว — ติดตั้งใหม่จากหน้าแอป (⚙)'); return; }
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
  var formWin = function () { return find(top, 'cmpTaxNum'); };
  var val = function (w, n) { var e = w && w.document.getElementsByName(n)[0]; return e ? e.value : ''; };
  var patch = function (id, data) {
    return fetch(Q + '/' + id + '.json', { method: 'PATCH', keepalive: true, body: JSON.stringify(data) });
  };
  var markDone = function (id, ordNum) {
    return patch(id, { status: 'DONE', doneAt: new Date().toISOString(), ordNum: ordNum || '' });
  };
  // banner lives in the form frame; it is redrawn after the frame reloads
  var banner = function (html, bad) {
    var w = formWin() || find(top, 'NEW'); if (!w) return null;
    var d = w.document, b = d.getElementById('__ofb') || d.body.appendChild(d.createElement('div'));
    b.id = '__ofb';
    b.style.cssText = 'position:fixed;top:4px;right:4px;z-index:99999;padding:8px 12px;border-radius:6px;font:14px sans-serif;max-width:380px;color:#fff;background:' + (bad ? '#c62828' : '#1f6b35');
    b.innerHTML = html;
    return b;
  };

  // ---- queue ----
  try {
    var r = await fetch(Q + '.json?_=' + Date.now());
    var all = (await r.json()) || {};
  } catch (e) { alert('ต่อคิวไม่ได้ — เช็กอินเทอร์เน็ต'); return; }
  var w = formWin(), sys = find(top, 'NEW') || w;
  // e-Import (/IMP/) takes import items, e-Transition (/TMS/) takes transit items
  var TYPE = sys && /^\/TMS\//.test(sys.location.pathname) ? 'TRN' : 'IMP';
  var list = Object.keys(all).map(function (k) { var x = all[k]; x.id = k; return x; })
    .filter(function (x) { return x.status === 'PENDING' && x.type === TYPE; })
    .sort(function (a, b) { return a.id < b.id ? -1 : 1; });

  // catch-up: the form on screen is a saved order for a queued declaration -> mark it done
  if (w && val(w, 'ordNum')) {
    var saved = list.filter(function (x) { return x.potLdg === val(w, 'potLdg') && x.dclNum === val(w, 'dclNum'); })[0];
    if (saved) { markDone(saved.id, val(w, 'ordNum')); list = list.filter(function (x) { return x !== saved; }); }
  }
  if (!list.length) { banner('✓ ไม่มีใบ' + (TYPE === 'TRN' ? 'ผ่านแดน' : 'ขนขาเข้า') + 'รอในคิว').onclick = function () { this.remove(); }; return; }

  var dirty = w && (val(w, 'cmpTaxNum') || val(w, 'dclNum') || w.document.getElementsByName('rctMaiCde').length > 1 || val(w, 'rctMaiCde'));
  if (w && dirty && !val(w, 'ordNum')) { alert('ฟอร์มมีข้อมูลที่ยังไม่บันทึก — กด Update หรือ Clear ก่อน'); return; }
  if (!w || dirty) {
    // no blank form yet (search page, or an order that was just saved): press New
    var s0 = find(top, 'NEW');
    if (!s0) { alert('เปิดหน้า Order Form ก่อน'); return; }
    var oldDoc = s0.document;
    s0.document.getElementsByName('NEW')[0].click();
    var fresh = await until(function () { var x = formWin(); return x && x.document !== oldDoc && x.document.readyState === 'complete'; }, 10000);
    if (!fresh) { alert('เปิดฟอร์มใหม่ไม่ได้ ลองกด New เอง'); return; }
    w = formWin();
  }
  var d = w.document;
  var A = function (n) { return d.getElementsByName(n); };
  var F = function (n) { return A(n)[0]; };
  var set = function (e, v) { e.focus(); e.value = v; e.blur(); };

  // Receipt description, read from the same list the system's search popup shows
  async function desc(mai, sub) {
    try {
      var p = new URLSearchParams({ rtnFrm: (d.forms[0] || {}).name || '', rtnFld_1: 'rctMaiCde', rtnFld_2: 'rctSubCde', rtnFld_3: 'rctDsc',
        rctMaiCdeSrh: mai, rctSubCdeSrh: sub, chkAct: 'N', act: 'INQ' });
      var r = await w.fetch('/' + w.location.pathname.split('/')[1] + '/Ent/ReceiptListServlet', { method: 'POST', body: p, credentials: 'include' });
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

  // After Update: wait until the system shows an Order Form No for this declaration, then take it off the queue.
  // If that can't be confirmed, the item stays queued and the banner offers a manual button.
  async function watchSave(it) {
    var ok = await until(function () {
      var x = formWin();
      return x && val(x, 'ordNum') && val(x, 'potLdg') === it.potLdg && val(x, 'dclNum') === it.dclNum;
    }, 60000);
    if (ok) {
      var no = val(formWin(), 'ordNum');
      await markDone(it.id, no);
      banner('✓ บันทึกแล้ว ' + it.potLdg + '-' + it.dclNum + '<br>Order Form No ' + no + '<br>คลิกบุ๊กมาร์กสำหรับใบถัดไป').onclick = function () { this.remove(); };
    } else {
      var b = banner('ยังยืนยันไม่ได้ว่าบันทึกสำเร็จ — ใบนี้ยังอยู่ในคิว<br>' +
        '<button id="__ofdone" style="margin-top:6px;padding:4px 8px">บันทึกแล้วจริง — ตัดออกจากคิว</button>', true);
      if (b) b.querySelector('#__ofdone').onclick = function () { markDone(it.id, ''); b.innerHTML = '✓ ตัดออกจากคิวแล้ว'; b.style.background = '#1f6b35'; };
    }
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
      // set codes directly: their blur handlers open the system's search popup, which a bookmark can't use
      A('rctMaiCde')[i].value = l.mai;
      A('rctSubCde')[i].value = l.sub;
      A('rctDsc')[i].value = await desc(l.mai, l.sub);
      if (!A('rctDsc')[i].value) warn.push('รหัส ' + l.mai + '.' + l.sub + ' ไม่ขึ้นคำอธิบาย');
      set(A('dtyAmt')[i], String(l.amt));
    }
    set(F('totTax'), String(it.total));
    await sleep(500);
    [top].concat([].slice.call(top.frames)).forEach(function (f) {
      try { var o = f.document.getElementById('overlayDialog'); if (o && !(w.popupWindow && !w.popupWindow.closed)) o.style.display = 'none'; } catch (e) {}
    });
    for (i = 0; i < it.lines.length; i++) {
      l = it.lines[i];
      if (A('rctMaiCde')[i].value !== l.mai || A('rctSubCde')[i].value !== l.sub || Number(A('dtyAmt')[i].value.replace(/,/g, '')) !== l.amt)
        warn.push('แถว ' + (i + 1) + ' ไม่ตรง ต้องเป็น ' + l.mai + '.' + l.sub + ' = ' + l.amt);
    }
    F('UPD').addEventListener('click', function () { watchSave(it); }, { once: true });
    var summary = it.lines.map(function (l) { return l.mai + '.' + l.sub + '×' + l.units; }).join(' + ');
    banner('<b>' + it.potLdg + '-' + it.dclNum + '</b><br>' + summary + ' = ' + it.total + ' บาท<br>' +
      (warn.length ? '⚠ ' + warn.join('<br>⚠ ') + '<br>' : '') +
      'ตรวจแล้วกด Update · เหลือในคิว ' + (left - 1), warn.length > 0).onclick = function () { this.remove(); };
  }

  fill(list[0], list.length);
})();

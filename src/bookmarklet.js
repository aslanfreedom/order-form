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
    var w = formWin() || find(top, 'NEW') || top.frames['frameset'] || top.frames[2]; if (!w || !w.document.body) return null;
    var d = w.document, b = d.getElementById('__ofb') || d.body.appendChild(d.createElement('div'));
    b.id = '__ofb';
    b.style.cssText = 'position:fixed;top:4px;right:4px;z-index:99999;padding:8px 12px;border-radius:6px;font:14px sans-serif;max-width:380px;color:#fff;background:' + (bad ? '#c62828' : '#1f6b35');
    b.innerHTML = html;
    return b;
  };
  var esc = function (t) { return String(t).replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); };
  var store = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; };

  // ---- queue ----
  try {
    var r = await fetch(Q + '.json?_=' + Date.now());
    var all = (await r.json()) || {};
  } catch (e) { alert('ต่อคิวไม่ได้ — เช็กอินเทอร์เน็ต'); return; }
  // e-Import (/IMP/) takes import items, e-Transition (/TMS/) takes transit items
  var cf = top.frames['frameset'] || top.frames[2];
  var m = null;
  try { m = cf && cf.location.pathname.match(/^\/(IMP|TMS)\//); } catch (e) {}
  m = m || top.location.pathname.match(/^\/(IMP|TMS)\//);
  if (!m) { alert('เปิดระบบ e-Import หรือ e-Transition ก่อน แล้วกดบุ๊กมาร์กอีกครั้ง'); return; }
  var SYS = m[1], TYPE = SYS === 'TMS' ? 'TRN' : 'IMP';
  var pending = Object.keys(all).map(function (k) { var x = all[k]; x.id = k; return x; })
    .filter(function (x) { return x.status === 'PENDING'; })
    .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  var w = formWin();

  // catch-up: the form on screen is a saved order for a queued declaration -> mark it done
  if (w && val(w, 'ordNum')) {
    var saved = pending.filter(function (x) { return x.type === TYPE && x.potLdg === val(w, 'potLdg') && x.dclNum === val(w, 'dclNum'); })[0];
    if (saved) { markDone(saved.id, val(w, 'ordNum')); pending = pending.filter(function (x) { return x !== saved; }); }
  }

  // don't offer a pick if the form on screen has unsaved input
  if (w && !val(w, 'ordNum') && (val(w, 'cmpTaxNum') || val(w, 'dclNum') || w.document.getElementsByName('rctMaiCde').length > 1 || val(w, 'rctMaiCde'))) {
    alert('ฟอร์มมีข้อมูลที่ยังไม่บันทึก — กด Update หรือ Clear ก่อน'); return;
  }

  // ---- pick the item: list everything waiting (this system's items first) ----
  pending.sort(function (a, b) { return (b.type === TYPE) - (a.type === TYPE) || (a.id < b.id ? -1 : 1); });
  var it = null, want = store('ofPick');
  store('ofPick', null);
  if (want) it = pending.filter(function (x) { return x.id === want && x.type === TYPE; })[0] || null;
  if (!it && pending.length === 1 && pending[0].type === TYPE) it = pending[0];
  if (!it) {
    if (!pending.length) { var b0 = banner('✓ ไม่มีใบรอในคิว'); if (b0) b0.onclick = function () { this.remove(); }; else alert('✓ ไม่มีใบรอในคิว'); return; }
    var bp = banner('<b>เลือกใบที่จะกรอก</b> <span style="float:right;cursor:pointer" data-x="1">✕</span>' +
      '<div style="max-height:60vh;overflow:auto;margin-top:6px">' + pending.map(function (x, k) {
        var other = x.type !== TYPE;
        return '<button data-k="' + k + '" style="display:block;width:100%;text-align:left;margin:4px 0;padding:6px 8px;font-size:14px;' +
          (other ? 'opacity:.75' : '') + '"><b>' + esc(x.potLdg + '-' + x.dclNum.slice(0, 5) + '-' + x.dclNum.slice(5)) + '</b> · ' +
          Number(x.total).toLocaleString() + ' บ.' +
          (x.type === 'TRN' ? ' · ผ่านแดน' : ' · ขาเข้า') + (other ? ' (เปลี่ยนระบบ)' : '') + '</button>';
      }).join('') + '</div>');
    if (!bp) { alert('เปิดหน้าในระบบก่อน แล้วกดบุ๊กมาร์กอีกครั้ง'); return; }
    it = await new Promise(function (res) {
      bp.onclick = function (e) {
        var t = e.target.closest ? e.target.closest('[data-k],[data-x]') : null; if (!t) return;
        bp.remove(); res(t.hasAttribute('data-x') ? null : pending[Number(t.getAttribute('data-k'))]);
      };
    });
    if (!it) return;
  }
  if (it.type !== TYPE) {
    // picked an item of the other system: swap the frames to that system in place, so this click carries on
    var OTHER = SYS === 'TMS' ? 'IMP' : 'TMS', name = OTHER === 'TMS' ? 'e-Transition (ผ่านแดน)' : 'e-Import (ขาเข้า)';
    banner('กำลังเปิด ' + name + ' …');
    try { await fetch('/' + OTHER + '/indexFrame.jsp', { credentials: 'include' }); } catch (e) {} // sets up that system's session
    try { top.frames['head'].location.href = '/' + OTHER + '/frameHeader.jsp?vaPgeNme=' + encodeURIComponent('Order\u00a0Form'); } catch (e) {}
    try { top.frames['contents'].location.href = '/' + OTHER + '/frameMenu.jsp'; } catch (e) {}
    cf.location.href = '/' + OTHER + '/Ent/' + OTHER + 'E4160.jsp';
    var switched = await until(function () {
      try { var x = find(top, 'NEW'); return x && x.location.pathname.indexOf('/' + OTHER + '/') === 0 && x.document.readyState === 'complete'; } catch (e) { return false; }
    }, 10000);
    if (!switched) {
      // fallback: open the other system in the whole tab and fill this item on the next click
      store('ofPick', it.id);
      alert('เปิด ' + name + ' ให้ — กดบุ๊กมาร์กอีกครั้งเมื่อหน้าโหลดเสร็จ แล้วจะกรอกใบนี้ให้เลย');
      top.location.href = '/' + OTHER + '/indexFrame.jsp';
      return;
    }
    try { top.document.title = top.frames['frameset'].document.title || top.document.title; } catch (e) {}
    SYS = OTHER; TYPE = it.type; w = null;
  }
  var left = pending.filter(function (x) { return x.type === TYPE; }).length;

  // open this system's Order Form page if another page is showing (same as clicking the menu)
  if (!w && !find(top, 'ordNumSrh')) {
    var cf = top.frames['frameset'] || top.frames[2];
    cf.location.href = '/' + SYS + '/Ent/' + SYS + 'E4160.jsp';
    try { top.frames['head'].location.href = '/' + SYS + '/frameHeader.jsp?vaPgeNme=' + encodeURIComponent('Order\u00a0Form'); } catch (e) {}
    if (!(await until(function () { var x = find(top, 'NEW'); return x && x.document.readyState === 'complete'; }, 10000))) { alert('เปิดหน้า Order Form ไม่ได้ ลองเปิดจากเมนูเอง'); return; }
  }

  var dirty = w && (val(w, 'cmpTaxNum') || val(w, 'dclNum') || w.document.getElementsByName('rctMaiCde').length > 1 || val(w, 'rctMaiCde'));
  if (w && dirty && !val(w, 'ordNum')) { alert('ฟอร์มมีข้อมูลที่ยังไม่บันทึก — กด Update หรือ Clear ก่อน'); return; }
  if (!w || dirty) {
    // no blank form yet (search page, or an order that was just saved): press New
    var s0 = find(top, 'NEW');
    if (!s0) { alert('หาปุ่ม New ในหน้า Order Form ไม่เจอ'); return; }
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

  fill(it, left);
})();

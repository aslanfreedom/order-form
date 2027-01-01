// Served as bm.js and loaded by the bookmark (a tiny loader that sets window.__OFQ to the queue URL).
// Editing this file updates every installed bookmark — no reinstall needed.
(async function () {
  var SELF = (document.currentScript && document.currentScript.src.split('?')[0]) || 'https://aslanfreedom.github.io/order-form/bm.js';
  var Q = window.__OFQ;
  if (!Q) { alert('บุ๊กมาร์กไม่มีรหัสคิว — ติดตั้งใหม่จากหน้าแอป (⚙)'); return; }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var until = async function (fn, ms) {
    for (var t = 0; t < ms; t += 150) { try { if (fn()) return true; } catch (e) {} await sleep(150); }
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
  // resolves true only when the queue really took it: a Firebase error (HTTP 4xx/5xx) or no network = false,
  // and the item must then not be treated as done (the auto run would pick it up again and save it twice)
  var markDone = function (id, ordNum) {
    return patch(id, { status: 'DONE', doneAt: new Date().toISOString(), ordNum: ordNum || '', lock: null })
      .then(function (r) { return r.ok; }, function () { return false; });
  };
  // Who is using this PC: kept in this browser (portal.customs.net), so both bookmarks and both systems share it.
  // Queue items carry the phone user's name (x.by); items of other people need a confirm, the auto run skips them.
  var norm = function (s) { return String(s || '').trim().toLowerCase(); };
  var WHO = ''; try { WHO = localStorage.getItem('ofWho') || ''; } catch (e) {}
  var setWho = function (v) { WHO = v; try { localStorage.setItem('ofWho', v); } catch (e) {} };
  var mine = function (x) { return !!x.by && norm(x.by) === norm(WHO); };
  var LOCK_MS = 10 * 60000; // a fill left open longer than this no longer holds the item
  var lockedBy = function (x) { return x.lock && norm(x.lock.by) !== norm(WHO) && Date.now() - x.lock.at < LOCK_MS ? x.lock.by : ''; };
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
  var m = top.location.pathname.match(/^\/(IMP|TMS)\//);
  if (!m) { alert('เปิดระบบ e-Import หรือ e-Transition ก่อน แล้วกดบุ๊กมาร์กอีกครั้ง'); return; }
  var SYS = m[1], TYPE = SYS === 'TMS' ? 'TRN' : 'IMP';
  // "fill + Update + print" bookmark (window.__OFAUTO): e-Transition only. Takes transit items one by one; a clean
  // fill is saved and printed by itself, then the next item starts. Anything flagged stops and waits for the user.
  var AUTO = !!window.__OFAUTO && SYS === 'TMS', RUN = top.__ofRun = Date.now();
  var alive = function () { return top.__ofRun === RUN && !top.__ofStop; };
  var skips = function () { try { return JSON.parse(store('ofSkip') || '[]'); } catch (e) { return []; } };
  if (!window.__OFCHAIN) { store('ofSkip', null); top.__ofStop = false; } // a fresh click starts over
  window.__OFCHAIN = false;
  var next = function (force) { // run this script again for the next item
    if (!force && !alive()) return;
    window.__OFCHAIN = true;
    var s = document.createElement('script'); s.src = SELF + '?' + Date.now();
    (document.head || document.documentElement).appendChild(s);
  };
  var pending = Object.keys(all).map(function (k) { var x = all[k]; x.id = k; return x; })
    .filter(function (x) { return x.status === 'PENDING'; })
    .sort(function (a, b) { return a.id < b.id ? -1 : 1; });
  var askWho = function () {
    var names = Object.keys(all).map(function (k) { return all[k].by; }).filter(function (n, i, a) { return n && a.indexOf(n) === i; });
    var v = prompt('ชื่อของคุณ (ให้ตรงกับที่ตั้งในแอปมือถือ)' + (names.length ? '\nชื่อที่มีในคิว: ' + names.join(', ') : ''), WHO);
    if (v && v.trim()) setWho(v.trim());
    return !!WHO;
  };
  if (!WHO && !askWho()) return;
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
  // mine first, then this system's, then oldest
  var order = function () { pending.sort(function (a, b) { return mine(b) - mine(a) || (b.type === TYPE) - (a.type === TYPE) || (a.id < b.id ? -1 : 1); }); };
  order();
  var it = null, want = store('ofPick');
  store('ofPick', null);
  if (want) it = pending.filter(function (x) { return x.id === want && x.type === TYPE; })[0] || null;
  if (!it && pending.length === 1 && pending[0].type === TYPE && mine(pending[0]) && !lockedBy(pending[0])) it = pending[0];
  if (AUTO) {
    // only my own transit items; someone else's (or an unnamed one) is done with the first bookmark
    pending = pending.filter(function (x) { return x.type === 'TRN' && mine(x) && !lockedBy(x) && skips().indexOf(x.id) < 0; });
    if (!pending.length) {
      var n = skips().length, b1 = banner('✓ ไม่มีใบผ่านแดนของ ' + esc(WHO) + ' รอในคิว' + (n ? '<br>ข้ามไว้ ' + n + ' ใบ (ยังอยู่ในคิว)' : '') +
        '<br><button data-r="1" style="margin-top:6px;padding:4px 8px">รีเฟรชคิว</button>' +
        ' <button data-who="1" style="margin-top:6px;padding:4px 8px">เปลี่ยนชื่อ</button>');
      // refresh = run again; skipped items stay skipped until the next fresh click
      if (b1) b1.onclick = function (e) {
        var r = e.target.getAttribute('data-r'), wh = e.target.getAttribute('data-who');
        this.remove();
        if (wh) askWho();
        if (r || wh) next(true);
      };
      else alert('✓ ไม่มีใบผ่านแดนของ ' + WHO + ' รอในคิว'); return;
    }
    it = pending[0];
  }
  while (!it) {
    // picker: a white panel; my items for this system first, the rest under "ของคนอื่น / อีกระบบ"
    var row = function (x, k) {
      var lk = lockedBy(x), trn = x.type === 'TRN', note = [];
      if (x.type !== TYPE) note.push('อยู่ ' + (trn ? 'e-Transition' : 'e-Import') + ' — จะพาไปหน้านั้น');
      if (!mine(x)) note.push('<span class="w">ของ ' + esc(x.by || 'ไม่ระบุชื่อ') + '</span>');
      if (lk) note.push('<span class="w">' + esc(lk) + ' กำลังกรอกอยู่</span>');
      return '<button class="r" data-k="' + k + '"><span><b class="n">' + esc(x.potLdg + '-' + x.dclNum.slice(0, 5) + '-' + x.dclNum.slice(5)) +
        '</b><span class="c' + (trn ? ' t' : '') + '">' + (trn ? 'ผ่านแดน' : 'ขาเข้า') + '</span>' +
        (note.length ? '<small>' + note.join(' · ') + '</small>' : '') + '</span><b class="a">' + Number(x.total).toLocaleString() + ' ฿</b></button>';
    };
    var top1 = function (x) { return mine(x) && x.type === TYPE && !lockedBy(x); };
    var g1 = '', g2 = '';
    pending.forEach(function (x, k) { if (top1(x)) g1 += row(x, k); else g2 += row(x, k); });
    var bp = banner('<style>' +
      '#__ofb .h{background:#1f6b35;color:#fff;padding:10px 14px;display:flex;align-items:center;gap:8px}' +
      '#__ofb .h b{font-size:15px;flex:1}#__ofb .h span{cursor:pointer;font-size:18px;line-height:1;padding:0 2px}' +
      '#__ofb .u{padding:7px 14px;font-size:12px;color:#556;border-bottom:1px solid #e3e8e3}#__ofb .u u{cursor:pointer;color:#1f6b35}' +
      '#__ofb .l{max-height:60vh;overflow:auto;padding:4px 0}' +
      '#__ofb .g{padding:8px 14px 2px;font-size:11px;color:#889;letter-spacing:.3px}' +
      '#__ofb .r{display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;border-bottom:1px solid #f0f2f0;padding:9px 14px;cursor:pointer;font:inherit;color:inherit}' +
      '#__ofb .r:hover{background:#eef6f0}#__ofb .r>span{flex:1;min-width:0}' +
      '#__ofb .n{font:600 14px ui-monospace,Consolas,monospace}#__ofb .a{font-size:15px;white-space:nowrap}' +
      '#__ofb .c{display:inline-block;margin-left:8px;padding:1px 7px;border-radius:9px;font-size:11px;background:#e3f0e6;color:#1f6b35;vertical-align:1px}' +
      '#__ofb .c.t{background:#fdf0d9;color:#8a5300}' +
      '#__ofb small{display:block;margin-top:3px;font-size:12px;color:#667}#__ofb .w{color:#b25a00}' +
      '#__ofb .e{padding:12px 14px;font-size:13px;color:#667}' +
      '</style><div class="h"><b>เลือกใบที่จะกรอก (' + pending.length + ')</b><span data-x="1" title="ปิด">✕</span></div>' +
      '<div class="u">ชื่อ: <b>' + esc(WHO) + '</b> · <u data-who="1">เปลี่ยนชื่อ</u> · <u data-r="1">รีเฟรชคิว</u></div><div class="l">' +
      (!pending.length ? '<div class="e">✓ ไม่มีใบรอในคิว</div>' : g1 ? '<div class="g">ของฉัน · ' + (SYS === 'TMS' ? 'e-Transition' : 'e-Import') + '</div>' + g1 : '<div class="e">ไม่มีใบของ ' + esc(WHO) + ' ในระบบนี้</div>') +
      (g2 ? '<div class="g">ของคนอื่น / อีกระบบ</div>' + g2 : '') + '</div>');
    if (bp) bp.style.cssText = 'position:fixed;top:8px;right:8px;z-index:99999;width:420px;max-width:calc(100vw - 16px);background:#fff;color:#1d2a1f;' +
      'border-radius:10px;overflow:hidden;box-shadow:0 8px 28px rgba(0,0,0,.25);font:14px system-ui,Segoe UI,Tahoma,sans-serif';
    if (!bp) { alert('เปิดหน้าในระบบก่อน แล้วกดบุ๊กมาร์กอีกครั้ง'); return; }
    var pick = await new Promise(function (res) {
      bp.onclick = function (e) {
        var t = e.target.closest ? e.target.closest('[data-k],[data-x],[data-who],[data-r]') : null; if (!t) return;
        bp.remove(); res(t.hasAttribute('data-x') ? null : t.hasAttribute('data-who') ? 'who' : t.hasAttribute('data-r') ? 'r' : pending[Number(t.getAttribute('data-k'))]);
      };
    });
    if (!pick) return;
    if (pick === 'r') { next(true); return; } // run again: fresh queue
    if (pick === 'who') { askWho(); order(); continue; }
    var lk = lockedBy(pick);
    if (lk && !confirm(lk + ' กำลังกรอกใบนี้อยู่ — กรอกแทน?')) continue;
    if (!lk && !mine(pick) && !confirm('ใบนี้เป็นของ ' + (pick.by || 'ไม่ระบุชื่อ') + ' ไม่ใช่ของ ' + WHO + ' — กรอกแทน?')) continue;
    it = pick;
  }
  if (it.type !== TYPE) {
    // picked an item of the other system: go there and fill it on the next click
    var OTHER = SYS === 'TMS' ? 'IMP' : 'TMS', name = OTHER === 'TMS' ? 'e-Transition (ผ่านแดน)' : 'e-Import (ขาเข้า)';
    store('ofPick', it.id);
    top.location.href = '/' + OTHER + '/indexFrame.jsp';
    return;
  }
  var left = pending.filter(function (x) { return x.type === TYPE; }).length;

  // Hold the item so another PC doesn't fill it at the same time: write a lock, wait, read it back; whoever's lock
  // stays won. ponytail: last-writer-wins re-read, not a transaction; two clicks within ~1 s can both pass. Use the
  // REST ETag (if-match) if that ever happens.
  var tok = WHO + ' ' + RUN;
  try {
    if (!(await patch(it.id, { lock: { by: WHO, tok: tok, at: Date.now() } })).ok) throw 0;
    await sleep(800);
    var cur = await (await fetch(Q + '/' + it.id + '.json?_=' + Date.now())).json();
  } catch (e) { alert('ต่อคิวไม่ได้ — เช็กอินเทอร์เน็ต'); return; }
  if (!cur || cur.status !== 'PENDING') { alert('ใบนี้ไม่อยู่ในคิวแล้ว (มีคนทำไปแล้วหรือถูกลบ) — กดบุ๊กมาร์กใหม่'); return; }
  if (!cur.lock || cur.lock.tok !== tok) { alert((cur.lock ? cur.lock.by : 'อีกเครื่อง') + ' หยิบใบนี้ไปพร้อมกัน — กดบุ๊กมาร์กใหม่'); return; }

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
      if (!(await markDone(it.id, no))) {
        top.__ofStop = true; // the auto run stops here: the next click would fill this item again
        var bf = banner('บันทึกแล้ว Order Form ' + esc(no) + ' แต่ตัดออกจากคิวไม่ได้ (เน็ต/Firebase มีปัญหา)<br><b>ห้ามกรอกใบนี้ซ้ำ</b>' +
          (AUTO ? ' · ยังไม่ได้ปริ้นท์ ปริ้นท์เอง' : '') +
          '<br><button id="__ofretry" style="margin-top:6px;padding:4px 8px">ลองตัดออกจากคิวอีกครั้ง</button>', true);
        if (bf) bf.querySelector('#__ofretry').onclick = async function () {
          if (await markDone(it.id, no)) { bf.innerHTML = '✓ ตัดออกจากคิวแล้ว — กดบุ๊กมาร์กเพื่อทำต่อ'; bf.style.background = '#1f6b35'; }
          else alert('ยังตัดออกจากคิวไม่ได้ — เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
        };
        else alert('บันทึกแล้ว Order Form ' + no + ' แต่ตัดออกจากคิวไม่ได้ — ห้ามกรอกใบนี้ซ้ำ ลบออกจากคิวในแอปมือถือ');
        return '';
      }
      if (AUTO) return no;
      var bd = banner('✓ บันทึกแล้ว ' + it.potLdg + '-' + it.dclNum + '<br>Order Form No ' + no + '<br>คลิกบุ๊กมาร์กสำหรับใบถัดไป');
      if (bd) bd.onclick = function () { this.remove(); };
      return no;
    } else {
      var b = banner('ยังยืนยันไม่ได้ว่าบันทึกสำเร็จ — ใบนี้ยังอยู่ในคิว<br>' +
        '<button id="__ofdone" style="margin-top:6px;padding:4px 8px">บันทึกแล้วจริง — ตัดออกจากคิว</button>', true);
      if (b) b.querySelector('#__ofdone').onclick = async function () {
        if (await markDone(it.id, '')) { b.innerHTML = '✓ ตัดออกจากคิวแล้ว'; b.style.background = '#1f6b35'; }
        else alert('ตัดออกจากคิวไม่ได้ — เช็กอินเทอร์เน็ตแล้วลองอีกครั้ง');
      };
      return '';
    }
  }

  // Print a saved order: search it on the Order Form page, open its print dialog, press Print, close the windows
  // after printing. Returns false (with a message) if a step can't be done; the order is already saved either way.
  async function printOrder(ord) {
    var cf = top.frames['frameset'] || top.frames[2];
    cf.location.href = '/' + SYS + '/Ent/' + SYS + 'E4160.jsp';
    var sw = null;
    if (!(await until(function () { sw = find(top, 'ordNumSrh'); return sw && sw.document.readyState === 'complete' && !formWin(); }, 15000))) return 'เปิดหน้าค้นหาไม่ได้';
    var sd = sw.document;
    sd.getElementsByName('ordNumSrh')[0].value = ord;
    sd.getElementsByName('SRH')[0].click();
    var td = null;
    if (!(await until(function () {
      var x = find(top, 'ordNumSrh'); if (!x || x.document === sd || x.document.readyState !== 'complete') return false;
      td = [].slice.call(x.document.querySelectorAll('[onclick*="linkOrd"]')).filter(function (e) { return e.getAttribute('onclick').indexOf(ord) >= 0; })[0];
      return td;
    }, 15000))) return 'หาแถวที่มีรูปเครื่องปริ้นท์ไม่เจอ';
    var hw = td.ownerDocument.defaultView, pf = null;
    td.click();
    // the window must show this very order; `why` says what it was still waiting for if it never gets there
    var why = '', t0 = Date.now();
    if (!(await until(function () {
      var p = hw.popupWindow; why = 'หน้าต่างปริ้นท์ไม่ขึ้น'; if (!p || p.closed) return false;
      pf = find(p, 'PRN'); why = 'ไม่เจอปุ่ม Print ในหน้าต่างปริ้นท์'; if (!pf) return false;
      var n = val(pf, 'ordNum').trim(); why = 'เลขในหน้าต่างปริ้นท์ไม่ตรง (เห็น "' + n + '")'; if (n !== ord.trim()) return false;
      // a page that never finishes loading (one stuck file) still gets its button pressed after 8 s
      return pf.document.readyState === 'complete' || Date.now() - t0 > 8000;
    }, 20000))) return why;
    if (window.__OFDRY) { hw.popupWindow.close(); return 'ทดสอบ: ไม่ได้กด Print'; }
    var dlg = hw.popupWindow, rpt = null, op = pf.open;
    // report window refused (popup blocker): load the report in a hidden frame of the print window instead
    var fr = null;
    pf.open = function (url, name) {
      rpt = op.apply(pf, arguments);
      if (!rpt) {
        fr = pf.document.createElement('iframe');
        fr.name = name && name[0] !== '_' ? name : '__ofrpt';
        fr.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;border:0;opacity:0';
        pf.document.body.appendChild(fr);
        rpt = fr.contentWindow;
        if (url) rpt.location.href = new URL(url, pf.location.href).href;
      }
      return rpt;
    };
    var closeAll = function () { try { if (fr) fr.remove(); } catch (e) {} try { if (rpt && !rpt.closed) rpt.close(); } catch (e) {} try { if (dlg && !dlg.closed) dlg.close(); } catch (e) {} };
    pf.document.getElementsByName('PRN')[0].click();
    // the report page calls print() as it loads: wrap it to close the windows once the print dialog is done
    var wrapped = false, called = false, shown = false;
    for (var k = 0; k < 750; k++) {
      try {
        if (rpt && !rpt.closed && /REP8040Servlet/.test(rpt.location.pathname)) {
          shown = true;
          if (rpt.document.readyState !== 'complete') {
            var pr = rpt.print;
            rpt.print = function () { called = true; pr.call(rpt); setTimeout(closeAll, 1000); };
            wrapped = true;
          }
          break;
        }
      } catch (e) {}
      await sleep(40);
    }
    if (!shown && !(rpt && rpt.closed)) return 'กด Print แล้วแต่หน้าใบสั่งเก็บไม่ขึ้น';
    // wait until the report window is gone (printed and closed) before going on, at most 2 minutes. If the page
    // printed before the hook (its print() blocks loading, so it is done once the page is complete), close it here.
    if (wrapped) {
      await until(function () { return rpt.closed || rpt.document.readyState === 'complete'; }, 120000);
      await sleep(2000);
      if (!called) closeAll();
      await until(function () { return rpt.closed; }, 120000);
    }
    return true;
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
    // the form as the system holds it must match the queued item
    var num = function (v) { return Number(String(v).replace(/,/g, '')); }, sum = 0;
    for (i = 0; i < A('dtyAmt').length; i++) sum += num(A('dtyAmt')[i].value) || 0;
    if (F('potLdg').value !== it.potLdg || F('dclNum').value !== it.dclNum) warn.push('เลขใบขนบนฟอร์มไม่ตรงกับคิว');
    if (F('cmpTaxNum').value !== it.taxId || F('cmpBrn').value !== it.branch) warn.push('เลขผู้เสียภาษี/สาขาบนฟอร์มไม่ตรงกับคิว');
    if (A('rctMaiCde').length !== it.lines.length) warn.push('จำนวนแถวไม่ตรง (' + A('rctMaiCde').length + ' แถว)');
    if (num(F('totTax').value) !== it.total || sum !== it.total) warn.push('ยอดรวมไม่ตรง: Total Tax ' + F('totTax').value + ' / รวมแถว ' + sum + ' / คิว ' + it.total);

    var saving = null;
    F('UPD').addEventListener('click', function () { saving = watchSave(it); }, { once: true });
    var summary = it.lines.map(function (l) { return l.mai + '.' + l.sub + '×' + l.units; }).join(' + ');
    var head = '<b>' + it.potLdg + '-' + it.dclNum + '</b><br>' + summary + ' = ' + it.total + ' บาท<br>' +
      (warn.length ? '⚠ ' + warn.join('<br>⚠ ') + '<br>' : '');
    if (!AUTO) {
      // clean fill: press Update by itself after a short pause (cancel button); flagged: the user fixes and presses it
      if (warn.length || window.__OFDRY) {
        var bw = banner(head + (warn.length ? '<b>ไม่ได้กด Update ให้</b> — แก้แล้วกด Update เอง' : 'ทดสอบ: ไม่ได้กด Update') + ' · เหลือในคิว ' + (left - 1), warn.length > 0);
        if (bw) bw.onclick = function () { this.remove(); };
        return;
      }
      var cancelled = false, bc = banner(head + 'ไม่มีคำเตือน — กำลังกด Update… · เหลือในคิว ' + (left - 1) +
        '<br><button data-c="1" style="margin-top:6px;padding:4px 8px">ยกเลิก — ขอตรวจก่อน</button>');
      if (bc) bc.onclick = function (e) {
        if (!e.target.getAttribute('data-c')) return;
        cancelled = true; bc.innerHTML = head + 'ยกเลิกแล้ว — ตรวจแล้วกด Update เอง';
      };
      await sleep(1500);
      if (!cancelled && top.__ofRun === RUN) F('UPD').click(); // watchSave (listener above) confirms and marks it done
      return;
    }

    // ---- auto: Update (if clean) -> confirm saved -> print -> next item ----
    var bar = function (html, bad) {
      var b = banner(head + html + '<br><button data-stop="1" style="margin-top:6px;padding:4px 8px">หยุดทำต่อ</button>' +
        (bad ? ' <button data-skip="1" style="margin-top:6px;padding:4px 8px">ข้ามใบนี้</button>' : ''), bad);
      if (b) b.onclick = function (e) {
        if (e.target.getAttribute('data-stop')) { top.__ofStop = true; b.innerHTML = 'หยุดแล้ว — ใบนี้' + (saving ? 'จะปริ้นท์ให้เมื่อบันทึกเสร็จ' : 'ยังไม่ได้บันทึก') + '<br>กดบุ๊กมาร์กเพื่อทำต่อ'; }
        if (e.target.getAttribute('data-skip')) {
          store('ofSkip', JSON.stringify(skips().concat(it.id))); b.innerHTML = 'ข้ามแล้ว — ไปใบถัดไป…'; top.__ofRun = 0;
          patch(it.id, { lock: null }); // let someone else take it
          (top.frames['frameset'] || top.frames[2]).location.href = '/' + SYS + '/Ent/' + SYS + 'E4160.jsp'; // drop the unsaved form
          until(function () { var x = find(top, 'ordNumSrh'); return x && x.document.readyState === 'complete' && !formWin(); }, 15000).then(function () { next(true); });
        }
      };
      return b;
    };
    if (warn.length) {
      bar('<b>ไม่ได้กด Update ให้</b> — แก้แล้วกด Update เอง จะปริ้นท์และทำใบถัดไปต่อ · เหลือ ' + (left - 1), true);
    } else {
      bar('ไม่มีคำเตือน — กำลังกด Update… · เหลือ ' + (left - 1));
      await sleep(1000);
      if (!alive()) return;
      if (window.__OFDRY) { bar('ทดสอบ: พร้อมกด Update (ไม่ได้กดจริง)'); return; }
      F('UPD').click();
    }
    if (!(await until(function () { return saving || top.__ofRun !== RUN; }, 900000)) || top.__ofRun !== RUN) return;
    var ord = await saving;
    if (!ord) return; // not confirmed: watchSave's banner asks the user
    banner('✓ บันทึกแล้ว Order Form ' + ord + ' — กำลังปริ้นท์…');
    var pr = await printOrder(ord);
    if (pr !== true) { alert('บันทึกแล้ว Order Form ' + ord + ' แต่' + pr + ' — ปริ้นท์เอง แล้วกดบุ๊กมาร์กเพื่อทำต่อ'); return; }
    next();
  }

  fill(it, left);
})();

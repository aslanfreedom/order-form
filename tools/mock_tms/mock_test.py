# Mock of e-Transition's frameset/Order Form/search/print pages + the Firebase queue, to run bm.js end to end.
import json, sys, re, time, urllib.parse as up
from playwright.sync_api import sync_playwright
import os
HERE = os.path.dirname(os.path.abspath(__file__))
BM = open(os.path.join(HERE, '..', '..', 'bm.js')).read()
DB = 'https://mdh-order-form-default-rtdb.asia-southeast1.firebasedatabase.app/q_TEST/items'
Q = {}
LOG = []
ORD = [1000]
PRNX = ''  # extra script for the small print window (s7.py)

FORM = """<html><body><form name="frmE4160">
<input name="potLdg" value="%(pot)s"><input name="dclNum" value="%(dcl)s">
<input name="cmpTaxNum" value="%(tax)s" onblur="var v=this.value;setTimeout(function(){document.getElementsByName('cmpNme')[0].value=/^0/.test(v)?'CO LTD':''},200)">
<input name="cmpBrn" value="%(brn)s"><input name="cmpNme" value="%(nme)s"><input name="ordNum" value="%(ord)s">
<table id="rows">%(rows)s</table>
<input name="totTax" value="%(tot)s">
<input type="button" name="UPD" value="Update" onclick="upd()"><input type="button" name="NEW" value="New" onclick="location.href='/TMS/Ent/TMSE4160.jsp?new=1'">
</form><script>
function row(){return '<tr><td><input name="rctMaiCde"><input name="rctSubCde"><input name="rctDsc"><input name="dtyAmt"></td></tr>';}
function addRowDtl(){document.getElementById('rows').insertAdjacentHTML('beforeend', row());}
function upd(){ var f=function(n){return document.getElementsByName(n)[0].value};
  var q={pot:f('potLdg'),dcl:f('dclNum'),tax:f('cmpTaxNum'),brn:f('cmpBrn'),tot:f('totTax'),n:document.getElementsByName('rctMaiCde').length};
  parent.__upd=(parent.__upd||[]).concat([q]);
  setTimeout(function(){location.href='/TMS/Ent/TMSE4160.jsp?saved=1&'+new URLSearchParams(q)},400);}
</script></body></html>"""
ROW = '<tr><td><input name="rctMaiCde" value="%s"><input name="rctSubCde"><input name="rctDsc"><input name="dtyAmt" value="%s"></td></tr>'
SEARCH = """<html><body><form><input name="ordNumSrh"><input type="button" name="SRH" value="Search" onclick="location.href='?srh='+document.getElementsByName('ordNumSrh')[0].value">
<input type="button" name="NEW" value="New" onclick="location.href='/TMS/Ent/TMSE4160.jsp?new=1'"></form>%s
<script>function linkOrd(o){window.popupWindow=window.open('/TMS/Ent/prn.jsp?ord='+o,'p','width=400,height=300');}</script></body></html>"""

def handler(route):
    u = route.request.url; pu = up.urlparse(u); qs = dict(up.parse_qsl(pu.query))
    if u.startswith(DB):
        m = re.search(r'/items/([^/.]+)\.json', u)
        if route.request.method == 'GET': return route.fulfill(body=json.dumps(Q[m.group(1)] if m else Q), content_type='application/json')
        Q[m.group(1)].update(json.loads(route.request.post_data)); LOG.append(('PATCH', m.group(1), Q[m.group(1)]['status'], Q[m.group(1)].get('ordNum')))
        return route.fulfill(body='{}', content_type='application/json')
    if 'bm-test.js' in u: return route.fulfill(body=BM, content_type='application/javascript; charset=utf-8')
    p = pu.path
    if p == '/TMS/indexFrame.jsp':
        return route.fulfill(body='<frameset rows="20,*"><frame name="head" src="/TMS/frameHeader.jsp"><frameset cols="100,*"><frame name="contents" src="/TMS/menu.jsp"><frame name="frameset" src="/TMS/welcome.jsp"></frameset></frameset>', content_type='text/html; charset=utf-8')
    if p in ('/TMS/frameHeader.jsp', '/TMS/menu.jsp', '/TMS/welcome.jsp'): return route.fulfill(body='<html><body>x</body></html>', content_type='text/html; charset=utf-8')
    if p == '/TMS/Ent/TMSE4160.jsp':
        if 'new' in qs: return route.fulfill(body=FORM % dict(pot='', dcl='', tax='', brn='', nme='', ord='', rows=ROW % ('', ''), tot=''), content_type='text/html; charset=utf-8')
        if 'saved' in qs:
            ORD[0] += 1; o = 'TO%06d' % ORD[0]
            return route.fulfill(body=FORM % dict(pot=qs['pot'], dcl=qs['dcl'], tax=qs['tax'], brn=qs['brn'], nme='CO LTD', ord=o, rows=''.join(ROW % ('11', '70') for _ in range(int(qs['n']))), tot=qs['tot']), content_type='text/html; charset=utf-8')
        res = ('<table><tr><td onclick="linkOrd(\'%s\')">🖨</td></tr></table>' % qs['srh']) if 'srh' in qs else ''
        return route.fulfill(body=SEARCH % res, content_type='text/html; charset=utf-8')
    if p == '/TMS/Ent/prn.jsp':
        return route.fulfill(body='<frameset rows="*"><frame src="/TMS/Ent/prnf.jsp?ord=%s"></frameset>' % qs['ord'], content_type='text/html; charset=utf-8')
    if p == '/TMS/Ent/prnf.jsp':
        return route.fulfill(body='<html><body><input name="ordNum" value="%s"><input type="button" name="PRN" value="Print" onclick="window.open(\'/TMS/REP8040Servlet?ord=%s\',\'r\')"><script>%s</script></body></html>' % (qs['ord'], qs['ord'], PRNX), content_type='text/html; charset=utf-8')
    if p == '/TMS/REP8040Servlet':
        LOG.append(('PRINT', qs['ord']))
        return route.fulfill(body='<html><body>report<img src="/slow.png"><script>window.print()</script></body></html>', content_type='text/html; charset=utf-8')
    if p == '/slow.png': time.sleep(0.3); return route.fulfill(status=404, body='')
    if p == '/TMS/Ent/ReceiptListServlet':
        return route.fulfill(body='<table><tr><td>07 . 52 ค่าผ่านแดน</td></tr><tr><td>11 . 01 ค่าธรรมเนียม 5</td></tr><tr><td>11 . 02 ค่าธรรมเนียม 70</td></tr></table>', content_type='text/html; charset=utf-8')
    return route.fulfill(status=404, body='')

def item(i, typ, dcl, tax, total, lines, by='T'):
    Q['k%02d' % i] = dict(created='x', by=by, type=typ, potLdg=dcl[:4], dclNum=dcl[4:], taxId=tax, branch='000000', total=total, status='PENDING',
        lines=[dict(mai=m, sub=s, units=u, price=p, amt=u * p) for m, s, u, p in lines])

def run(flags, wait_s, actions=None):
    with sync_playwright() as pw:
        b = pw.chromium.launch(); ctx = b.new_context(); ctx.route('**/*', handler)
        pg = ctx.new_page(); pg.on('dialog', lambda d: (LOG.append(('DIALOG', d.message)), d.dismiss()))
        pg.on('pageerror', lambda e: LOG.append(('ERR', str(e)[:200])))
        pg.goto('https://portal.customs.net/TMS/indexFrame.jsp'); time.sleep(0.5)
        pg.evaluate("(f) => { localStorage.setItem('ofWho', f.WHO); delete f.WHO; Object.assign(window, f); var s=document.createElement('script'); s.src='https://aslanfreedom.github.io/order-form/bm-test.js?1'; document.documentElement.appendChild(s); }", dict(dict(WHO='T'), **flags, __OFQ=DB))
        t0 = time.time(); banners = []
        while time.time() - t0 < wait_s:
            time.sleep(0.5)
            try:
                bt = pg.evaluate("(()=>{var f=frames['frameset'];var b=f&&f.document.getElementById('__ofb');return b?b.innerText:''})()")
            except Exception: bt = '?'
            if bt and (not banners or banners[-1] != bt): banners.append(bt)
            if actions: actions(pg, bt)
        upd = pg.evaluate("window.__upd||[]"); pages = len(ctx.pages)
        b.close()
    return banners, upd, pages

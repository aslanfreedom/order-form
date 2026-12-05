import sys
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
case = sys.argv[1]
if case == 'onload':  # report prints from onload (hook path)
    exec("""
_h = handler
def handler(route):
    if '/TMS/REP8040Servlet' in route.request.url:
        LOG.append(('PRINT', 'onload'))
        return route.fulfill(body='<html><body onload="window.print()">report<img src="/slow.png"></body></html>', content_type='text/html; charset=utf-8')
    return _h(route)
""")
item(1, 'TRN', 'A0022691200001', '1409903085219', 570, [('07','52',1,500),('11','02',1,70)])
item(2, 'TRN', 'A0022691200002', '0105539107526', 505, [('07','52',1,500),('11','01',1,5)])
done = []
def act(pg, bt):
    if case == 'fix' and 'ไม่ได้กด Update ให้' in bt and not done:
        done.append(1)
        pg.evaluate("(()=>{var d=frames['frameset'].document,t=d.getElementsByName('cmpTaxNum')[0];t.value='0105539107526';t.dispatchEvent(new Event('blur'));t.onblur();setTimeout(function(){d.getElementsByName('UPD')[0].click()},600)})()")
    if case == 'stop' and 'กำลังกด Update' in bt and not done:
        done.append(1); pg.evaluate("frames['frameset'].document.querySelector('#__ofb [data-stop]').click()")
flags = {} if case == 'manual' else {'__OFAUTO': 1}
if case in ('stop', 'onload'): Q['k01']['taxId'] = '0105566048748'
banners, upd, pages = run(flags, 30, act)
print('BANNERS:'); [print('  -', b.replace('\n', ' / ')[:150]) for b in banners]
print('UPDATES:', [(u['dcl'], u['tax'], u['tot']) for u in upd]); print('LOG:', LOG)
print('QUEUE:', {k: (v['status'], v.get('ordNum')) for k, v in Q.items()}, 'pages', pages)

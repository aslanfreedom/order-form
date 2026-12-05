# Firebase refuses the DONE patch (HTTP 503): the auto run must stop (no 2nd save of the same item), warn, and
# the retry button must take it off the queue
import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
FAIL = [1]
_h = handler
def handler(route):
    r = route.request
    if r.method == 'PATCH' and FAIL and '"DONE"' in (r.post_data or ''):
        FAIL.pop(); LOG.append(('503',)); return route.fulfill(status=503, body='{"error":"x"}', content_type='application/json')
    return _h(route)
item(1, 'TRN', 'A0022691200001', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)])
item(2, 'TRN', 'A0022691200002', '0105539107526', 505, [('07','52',1,500),('11','01',1,5)])
clicked = []
def act(pg, bt):
    if 'ตัดออกจากคิวไม่ได้' in bt and not clicked:
        clicked.append(1); time.sleep(4)  # nothing else may happen meanwhile
        pg.evaluate("frames['frameset'].document.getElementById('__ofretry').click()")
banners, upd, pages = run({'__OFAUTO': 1}, 20, act)
[print('  -', b.replace('\n', ' / ')[:200]) for b in banners]
print('UPDATES:', [u['dcl'] for u in upd]); print('LOG:', LOG)
print('QUEUE:', {k: (v['status'], v.get('ordNum')) for k, v in Q.items()})

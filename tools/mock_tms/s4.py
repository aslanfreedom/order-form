# owners: the auto run takes only my (T) items that nobody else holds; a lone item of someone else is not auto-picked
import os, sys, time; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
if sys.argv[1:] == ['manual']:
    item(1, 'TRN', 'A0022691200001', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)], by='U')
    banners, upd, pages = run({}, 6)
else:
    item(1, 'TRN', 'A0022691200001', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)])
    item(2, 'TRN', 'A0022691200002', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)], by='U')
    item(3, 'TRN', 'A0022691200003', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)])
    Q['k03']['lock'] = dict(by='U', tok='U 1', at=time.time() * 1000)
    item(4, 'TRN', 'A0022691200004', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)], by=None)
    banners, upd, pages = run({'__OFAUTO': 1}, 20)
[print('  -', b.replace('\n', ' / ')[:200]) for b in banners]
print('UPDATES:', [u['dcl'] for u in upd]); print('QUEUE:', {k: (v['status'], v.get('lock')) for k, v in Q.items()})

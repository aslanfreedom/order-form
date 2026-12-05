import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
item(1, 'TRN', 'A0022691200001', '0105539107526', 570, [('07','52',1,500),('11','02',1,70)])
item(2, 'TRN', 'A0022691200002', '1409903085219', 505, [('07','52',1,500),('11','01',1,5)])
item(3, 'IMP', 'A0020691200003', '0105539107526', 70, [('11','02',1,70)])
item(4, 'TRN', 'A0022691200004', '0105566048748', 1005, [('07','52',2,500),('11','01',1,5)])
clicked = []
def act(pg, bt):
    if 'ไม่ได้กด Update ให้' in bt and not clicked:
        clicked.append(1)
        pg.evaluate("frames['frameset'].document.querySelector('#__ofb [data-skip]').click()")
banners, upd, pages = run({'__OFAUTO': 1}, 40, act)
print('BANNERS:'); [print('  -', b.replace('\n', ' / ')[:160]) for b in banners]
print('UPDATES:', [(u['dcl'], u['tot'], u['n']) for u in upd])
print('LOG:', [l for l in LOG])
print('QUEUE:', {k: (v['status'], v.get('ordNum')) for k, v in Q.items()}, 'pages left', pages)

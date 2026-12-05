import os; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
item(1, 'TRN', 'A0022691200001', '0105566048748', 640, [('07','52',1,500),('11','02',2,70)])
banners, upd, pages = run({}, 12)
[print('  -', b.replace('\n', ' / ')[:160]) for b in banners]; print('UPDATES:', upd, 'LOG:', LOG)

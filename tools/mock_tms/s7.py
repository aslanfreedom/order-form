# usage: s7.py blocked|space|slow|mismatch  — the small print window is up but its Print button is not pressed / does nothing:
#   blocked = the report window is refused (popup blocker), space = the number there has padding, slow = the page never
#   finishes loading, mismatch = it shows another order (must NOT be printed; the message says which number it shows)
import os, sys; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
case = sys.argv[1]
item(1, 'TRN', 'A0022691200001', '0999900000333', 570, [('07', '52', 1, 500), ('11', '02', 1, 70)])
if case == 'blocked': item(2, 'TRN', 'A0022691200002', '0999900000333', 570, [('07', '52', 1, 500), ('11', '02', 1, 70)])
PRNX = {'blocked': "window.open = function () { return null; };",
  'space': "document.getElementsByName('ordNum')[0].value += '  ';",
  'slow': "Object.defineProperty(document, 'readyState', { get: function () { return 'interactive'; } });",
  'mismatch': "document.getElementsByName('ordNum')[0].value = 'TO999999';"}[case]
banners, upd, pages = run({'__OFAUTO': 1}, 42)
prints = [l[1] for l in LOG if l[0] == 'PRINT']; bad = [l for l in LOG if l[0] in ('DIALOG', 'ERR')]
print('LOG:', LOG); print('pages left', pages)
ok = (not prints and len(bad) == 1 and 'TO999999' in bad[0][1]) if case == 'mismatch' else (prints == ['TO001001', 'TO001002'][:len(Q)] and not bad and pages == 1)
print(case, 'OK' if ok else 'FAIL')

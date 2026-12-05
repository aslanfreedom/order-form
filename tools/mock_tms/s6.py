# first bookmark (no __OFAUTO): a clean fill is Updated by itself; "warn" = flagged fill is left for the user;
# "cancel" = the cancel button stops the Update
import os, sys; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'mock_test.py')).read())
case = sys.argv[1] if sys.argv[1:] else 'clean'
item(1, 'TRN', 'A0022691200001', '1409903085219' if case == 'warn' else '0105539107526', 570, [('07','52',1,500),('11','02',1,70)])
done = []
def act(pg, bt):
    if case == 'cancel' and 'กำลังกด Update' in bt and not done:
        done.append(1); pg.evaluate("frames['frameset'].document.querySelector('#__ofb [data-c]').click()")
banners, upd, pages = run({}, 10, act)
[print('  -', b.replace('\n', ' / ')[:160]) for b in banners]
print('UPDATES:', [u['dcl'] for u in upd]); print('QUEUE:', {k: (v['status'], v.get('ordNum')) for k, v in Q.items()})

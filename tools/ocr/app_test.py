import sys, re, os, time
from playwright.sync_api import sync_playwright
import os
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
NM = os.path.join(ROOT, 'node_modules') + '/'

def handler(route):
    u = route.request.url
    m = re.search(r'tesseract\.js@[^/]+/dist/([^?]+)', u)
    if m: return route.fulfill(path=NM + 'tesseract.js/dist/' + m.group(1))
    m = re.search(r'tesseract\.js-core@[^/]+/([^?]+)', u)
    if m: return route.fulfill(path=NM + 'tesseract.js-core/' + m.group(1))
    m = re.search(r'@zxing/library@[^/]+/([^?]+)', u)
    if m: return route.fulfill(path=NM + '@zxing/library/' + m.group(1))
    if 'traineddata' in u: return route.fulfill(path=NM + '@tesseract.js-data/eng/4.0.0/eng.traineddata.gz')
    if u.startswith('https://aslanfreedom.github.io/order-form/'):
        f = u.split('/order-form/')[1].split('?')[0].split('#')[0] or 'index.html'
        p = os.path.join(ROOT, f)
        if os.path.exists(p): return route.fulfill(path=p)
    return route.fulfill(status=404, body='')
with sync_playwright() as pw:
    b = pw.chromium.launch()
    pg = b.new_page()
    pg.route('**/*', handler)
    pg.on('console', lambda m: m.type == 'error' and print('console:', m.text[:300])); pg.on('pageerror', lambda e: print('pageerror:', str(e)[:300]))
    pg.goto('https://aslanfreedom.github.io/order-form/index.html')
    for img in sys.argv[1:]:
        t0 = time.time()
        pg.set_input_files('#fileLib', img)
        pg.wait_for_function("() => { const m = document.getElementById('msg').textContent; return m && !/กำลัง|หาเลข|ลองหมุน/.test(m) }", timeout=300000)
        print(pg.evaluate("JSON.stringify(Object.keys(window.__votes||{}).length)"))
        import base64
        d = pg.evaluate("document.getElementById('dclCrop').src")
        if d.startswith('data:'): open('dclcrop_app.jpg','wb').write(base64.b64decode(d.split(',')[1]))
        r = pg.evaluate("[dcl.value, tax.value, brn.value, dclWarn, document.getElementById('msg').textContent].join(' | ')")
        print(os.path.basename(img), '|', r, '| %.0fs' % (time.time() - t0))
    b.close()

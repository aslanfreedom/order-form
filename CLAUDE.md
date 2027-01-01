# Order Form app (ใบสั่งเก็บ) — Mukdahan Customs House

Phone app that photographs a printed customs declaration (ใบขน), reads it with OCR on the phone, and queues
it; a bookmark on the work PC then fills the Order Form in the customs systems:
- e-Import: portal.customs.net/IMP (Order Form page /IMP/Ent/IMPE4160.jsp)
- e-Transition: portal.customs.net/TMS (/TMS/Ent/TMSE4160.jsp)

The user (Aslan, customs officer) writes in Thai. Reply in Thai. Follow the karpathy guidelines: think first,
simplest change, surgical edits, verify.

## Layout
- `src/index.html` — phone app (PWA). `src/logic.js` — shared logic (splits, declaration-number finder, tax ID
  checksum, branch parsing), inlined into the page at `/*LOGIC*/` and also used by the Node tests.
- `src/bookmarklet.js` — served as `bm.js`. The installed bookmarks are tiny loaders that set `window.__OFQ`
  (queue URL) and inject `bm.js`, so **editing bm.js updates every installed bookmark**. Any bug ships to
  everyone at once.
- `node build.js` — builds `index.html` and `bm.js` from `src/` (runs a syntax check on bm.js).
- Hosting: GitHub Pages (https://aslanfreedom.github.io/order-form/), deploys ~1 min after push to main.
- Queue: Firebase Realtime Database (project mdh-order-form, free Spark plan), REST, secret path
  `/q_<key>/items`. The key comes from the app link's `#k=` hash. **Never commit or print the key.**
  Daily tidy (phone app, on every load): DONE items finished before local midnight are deleted; PENDING stay.

## Business rules (from the user)
- Declaration no.: letter + 3 digits + type digit + YY + MM + 5 digits. 5th char: 0 = import (e-Import),
  2 = transit (e-Transition). Printed with or without hyphens (e.g. A004-0-6912-15823). A letter draft no.
  (QHCG000000001, DWJO…) can sit in the box and must be ignored; the real no. may be printed sideways on the edge.
- Company = 13-digit tax ID + 6-digit branch. Printed branch is the trailing digits: pad left to 6
  (70 → 000070, 0006 → 000006). Transit branch is always 000000. Prefer the importer's tax ID (has a branch;
  company IDs start with 0) over others such as the broker's card no. (บัตรผ่านพิธีการ, a personal ID).
- Receipt codes: 11.01 = 5 baht/unit, 11.02 = 70 baht/unit, never together. Transit adds 07.52 = 500 (truck)
  or 300 (pickup), never mixed. A rest that divides by 70 is 11.02, else 11.01 (505, 515, 600 …).
  Ambiguous totals show choices, truck first.

## Bookmarks
- "Order Form ขาเข้า" (was "กรอกใบสั่งเก็บ"; works in both systems): picker → fills the form → a fill with no warnings is Updated by itself after 1.5 s (cancel
  button); with warnings the user fixes and presses Update. On save it confirms the Order Form No and marks the
  item DONE. No printing.
- "Order Form ผ่านแดน" (was "กรอก+ปริ้นท์ ผ่านแดน"; `window.__OFAUTO=1`, TMS only): transit items one by one; a fill with no warnings is
  Updated, confirmed, marked DONE, printed (search → print dialog → PRN), then `bm.js` re-injects itself for
  the next item. Warnings stop and wait (fix + Update, or skip). `window.__OFDRY=1` = dry run (no Update/Print).

- Shared queue, owners: the phone requires a name (cfg.who) and tags each item `by`. bm.js keeps the PC user's
  name in localStorage `ofWho` (asked on first click, "เปลี่ยนชื่อ" in the picker). Someone else's or an unnamed
  item needs a confirm; the auto run takes only the user's own items. Before filling, bm.js writes
  `lock: {by, tok, at}` and reads it back (another PC's lock holds for 10 min); markDone/skip clear it.

## Testing
- `node test.js && node test_dcl.js` — logic tests (must print 0 FAIL).
- `python3 tools/mock_tms/s1.py` (and s2.py fix|stop|manual|onload, s3.py, s4.py auto|manual, s5.py, s6.py clean|warn|cancel, s7.py blocked|space|slow|mismatch) — runs `bm.js` end to end against a
  mock of the e-Transition pages and the queue (Playwright). Run `node build.js` first.
- `tools/ocr/app_test.py <photos>` — runs the real phone page headless with local Tesseract
  (`npm i --no-save tesseract.js@5 @tesseract.js-data/eng @zxing/library@0.21.3`, all in one command: npm drops unsaved packages it is not given); prints the fields read per photo.
- Real systems: only reachable from the office network (Windows work PC). Never press Update on real forms
  while testing, and don't touch real queue items. For risky changes, ship as a beta file first
  (`beta.html` / `bm-beta.js`), test, then promote.
- Commit as user.name "aslanfreedom", user.email "aslan.kohkaew@gmail.com".

// node build.js  -> rebuilds index.html and bm.js from src/
const fs = require('fs');
const logic = fs.readFileSync('src/logic.js', 'utf8');
const bm = fs.readFileSync('src/bookmarklet.js', 'utf8');
new Function(bm); // syntax check
fs.writeFileSync('bm.js', bm);
const out = fs.readFileSync('src/index.html', 'utf8').replace('/*LOGIC*/', () => logic);
fs.writeFileSync('index.html', out);
console.log('index.html', out.length, 'bytes; bm.js', bm.length, 'bytes');

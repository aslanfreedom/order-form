// node build.js  -> rebuilds index.html from src/
const fs = require('fs');
const logic = fs.readFileSync('src/logic.js', 'utf8');
const bm = fs.readFileSync('src/bookmarklet.js', 'utf8')
  .split('\n').filter(l => !/^\s*\/\//.test(l)).map(l => l.trim()).join('\n');
new Function(bm); // syntax check
const out = fs.readFileSync('src/index.html', 'utf8')
  .replace('/*LOGIC*/', () => logic)
  .replace('/*BM*/', () => JSON.stringify(bm));
fs.writeFileSync('index.html', out);
console.log('index.html built,', out.length, 'bytes');

import fs from 'node:fs';
import path from 'node:path';

const srcDir = 'src';
const files = [];

function collect(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) collect(full);
    else if (/\.(js|jsx)$/.test(entry.name)) files.push(full);
  }
}

collect(srcDir);
const corpus = files.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const unused = [];

for (const file of files) {
  if (file.endsWith('App.jsx') || file.endsWith('main.jsx')) continue;
  const content = fs.readFileSync(file, 'utf8');
  const matches = [
    ...content.matchAll(
      /export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)|export\s+const\s+([A-Za-z0-9_]+)/g
    ),
  ];
  for (const m of matches) {
    const name = m[1] || m[2];
    const count = (corpus.match(new RegExp(`\\b${name}\\b`, 'g')) || []).length;
    if (count <= 1) unused.push({ file, name });
  }
}

if (unused.length > 0) {
  console.log('AVERTISSEMENT exports potentiellement non utilisés :');
  for (const u of unused) console.log(`  ${u.file} -> ${u.name}`);
} else {
  console.log('OK check-dead-exports : aucun export orphelin détecté.');
}

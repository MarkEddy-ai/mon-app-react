import fs from 'node:fs';
import path from 'node:path';

const roots = ['src', 'convex'];
const forbidden = [/supabase/i, /\.from\s*\(/, /ctx\.db\.delete\s*\(/];
const hits = [];

function walk(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '_generated' || entry.name === '.env.local') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
    } else if (/\.(js|jsx|ts|tsx|mjs)$/.test(entry.name)) {
      const lines = fs.readFileSync(full, 'utf8').split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (forbidden.some((re) => re.test(line))) {
          hits.push({ file: full, line: idx + 1, text: line.trim() });
        }
      });
    }
  }
}

roots.forEach(walk);
if (hits.length > 0) {
  console.error('ÉCHEC check-forbidden-ops :');
  for (const h of hits) console.error(`  ${h.file}:${h.line} -> ${h.text}`);
  process.exit(1);
}
console.log('OK check-forbidden-ops : 0 résidu interdit.');

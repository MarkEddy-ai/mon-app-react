import fs from 'node:fs';
import path from 'node:path';
import xlsx from 'xlsx';

const rawDir = path.resolve('staging-data/raw');
const normDir = path.resolve('staging-data/normalized');
const quarDir = path.resolve('staging-data/quarantine');

function normalizeCode(v) {
  return v == null ? '' : String(v).trim().toUpperCase();
}

function toCents(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.round(v * 100);
  const cleaned = String(v ?? '').replace(/\s+/g, '').replace(',', '.');
  const n = Number(cleaned);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
}

const creanceFile = path.join(rawDir, 'creance port de khemisti au 31.06.2026.xlsx');
if (!fs.existsSync(creanceFile)) {
  console.error('Fichier absent dans staging-data/raw/ : creance port de khemisti au 31.06.2026.xlsx');
  process.exit(1);
}

const wb = xlsx.readFile(creanceFile, { cellDates: true });
const ws = wb.Sheets[wb.SheetNames[0]];
const rows = xlsx.utils.sheet_to_json(ws, { header: 1, raw: true });

let currentClient = '';
let currentCode = '';
const valid = [];
const quarantine = [];

for (let i = 4; i < rows.length; i++) {
  const r = rows[i] || [];
  const [client, code, factNo, dateVal, montant, obs] = r;
  if (client && String(client).trim()) currentClient = String(client).trim();
  if (code && String(code).trim()) currentCode = normalizeCode(code);

  const label = `${client ?? ''} ${code ?? ''} ${dateVal ?? ''}`.toUpperCase();
  if (label.includes('TOTAL')) {
    quarantine.push({ row: i + 1, reason: 'SUBTOTAL_OR_TOTAL', client: currentClient, code: currentCode, montant });
    continue;
  }
  if (montant === undefined || montant === null || montant === '') continue;

  const cents = toCents(montant);
  if (cents === null) {
    quarantine.push({ row: i + 1, reason: 'INVALID_AMOUNT', client: currentClient, code: currentCode, montant });
    continue;
  }
  if (cents < 0) {
    quarantine.push({ row: i + 1, reason: 'NEGATIVE_OR_AVOIR', client: currentClient, code: currentCode, cents, obs: obs ?? '' });
    continue;
  }
  if (!currentCode) {
    quarantine.push({ row: i + 1, reason: 'MISSING_CLIENT_CODE', client: currentClient, cents, factNo: factNo ?? '' });
    continue;
  }

  valid.push({
    portCode: 'KHM',
    clientCode: currentCode,
    clientName: currentClient,
    factureRef: factNo != null ? String(factNo).trim() : '',
    date: dateVal instanceof Date ? dateVal.toISOString().slice(0, 10) : String(dateVal ?? ''),
    amountCents: cents,
    obs: obs != null ? String(obs).trim() : '',
    sourceRow: i + 1,
  });
}

fs.writeFileSync(path.join(normDir, 'khemisti_creances_norm.json'), JSON.stringify(valid, null, 2));
fs.writeFileSync(path.join(quarDir, 'khemisti_creances_quarantine.json'), JSON.stringify(quarantine, null, 2));

const sumCents = valid.reduce((acc, x) => acc + x.amountCents, 0);
console.log(`OK Khemisti créances : ${valid.length} lignes valides (${(sumCents / 100).toFixed(2)} DA), ${quarantine.length} en quarantaine.`);

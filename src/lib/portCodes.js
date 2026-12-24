export const PORTS = Object.freeze({
  TPZ: { code: 'TPZ', name: 'Tipaza', legacyKeys: ['tipaza', 'tp'] },
  BHR: { code: 'BHR', name: 'Bouharoun', legacyKeys: ['bouharoun', 'bh'] },
  CHR: { code: 'CHR', name: 'Cherchell', legacyKeys: ['cherchell', 'ch'] },
  GRY: { code: 'GRY', name: 'Gouraya', legacyKeys: ['gouraya', 'gr'] },
  KHM: { code: 'KHM', name: 'Khemisti', legacyKeys: ['khemisti', 'kh'] },
});

export const PORT_LIST = Object.freeze(Object.values(PORTS));

export function normalizePortCode(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const upper = trimmed.toUpperCase();
  if (PORTS[upper]) return upper;
  const key = trimmed.toLowerCase();
  for (const p of PORT_LIST) {
    if (p.name.toLowerCase() === key || p.legacyKeys.includes(key)) {
      return p.code;
    }
  }
  return null;
}

export function createPortLookup(ports = PORT_LIST) {
  const map = new Map();
  for (const p of ports) {
    if (p?.code) map.set(String(p.code).toUpperCase(), p);
    if (p?.name) map.set(String(p.name).toLowerCase(), p);
    for (const k of p?.legacyKeys ?? []) {
      map.set(String(k).toLowerCase(), p);
    }
  }
  return {
    get(raw) {
      if (!raw) return null;
      const code = normalizePortCode(raw);
      if (code && PORTS[code]) return PORTS[code];
      return map.get(String(raw).trim().toLowerCase()) ?? null;
    },
    has(raw) {
      return this.get(raw) !== null;
    },
  };
}

export function normalizeVesselImmat(raw) {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().toUpperCase();
}

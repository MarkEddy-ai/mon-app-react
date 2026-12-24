export function normalizePortCode(value) {
  return value == null ? "" : String(value).trim().toUpperCase();
}

export function createPortLookup(ports) {
  const byKey = new Map();
  const byId = new Map();

  if (!Array.isArray(ports)) return { byKey, byId };

  for (const port of ports) {
    const code = normalizePortCode(port.codePort);
    const name = normalizePortCode(port.nomPort);
    if (code) byKey.set(code, port);
    if (name) byKey.set(name, port);
    if (port._id) byId.set(port._id, port);
  }

  return { byKey, byId };
}

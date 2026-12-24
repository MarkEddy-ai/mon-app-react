const MAX_SAFE_CENTIMES = BigInt(Number.MAX_SAFE_INTEGER);
const DA_PER_KDA_CENTIMES = 100_000n;
const CENTIMES_PER_DA = 100n;

function safeNumberFromBigInt(value) {
  if (value > MAX_SAFE_CENTIMES || value < -MAX_SAFE_CENTIMES) return null;
  return Number(value);
}

function asCentimesBigInt(value) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" && Number.isSafeInteger(value)) {
    return BigInt(value);
  }
  return null;
}

export function parseCentimes(value) {
  const raw = String(value ?? "").trim();
  if (!/^[+-]?\d+$/.test(raw)) return null;
  return safeNumberFromBigInt(BigInt(raw));
}

export function parseDzdToCentimes(value) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^([+-]?)(\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) return null;

  const sign = match[1] === "-" ? -1n : 1n;
  const whole = BigInt(match[2]);
  const fraction = BigInt((match[3] || "").padEnd(2, "0") || "0");
  return safeNumberFromBigInt(sign * (whole * CENTIMES_PER_DA + fraction));
}

export function formatCentimesInput(value) {
  const centimes = asCentimesBigInt(value);
  if (centimes === null) {
    throw new TypeError("Le montant doit être un entier sûr en centimes.");
  }

  const sign = centimes < 0n ? "-" : "";
  const absolute = centimes < 0n ? -centimes : centimes;
  const whole = absolute / CENTIMES_PER_DA;
  const fraction = String(absolute % CENTIMES_PER_DA).padStart(2, "0");
  return `${sign}${whole}.${fraction}`;
}

export function formatMoney(value, unit = "DA") {
  const centimes = asCentimesBigInt(value);
  if (centimes === null) return "Montant invalide";
  if (unit !== "DA" && unit !== "kDA") {
    throw new RangeError('Unité monétaire attendue : "DA" ou "kDA".');
  }

  const divisor = unit === "kDA" ? DA_PER_KDA_CENTIMES : CENTIMES_PER_DA;
  const fractionDigits = unit === "kDA" ? 5 : 2;
  const absolute = centimes < 0n ? -centimes : centimes;
  const whole = absolute / divisor;
  let fraction = String(absolute % divisor).padStart(fractionDigits, "0");
  if (unit === "kDA") fraction = fraction.replace(/0+$/, "");

  const formattedWhole = new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 0,
  }).format(whole);
  const formatted = fraction ? `${formattedWhole},${fraction}` : formattedWhole;
  return `${centimes < 0n ? "−" : ""}${formatted} ${unit}`;
}

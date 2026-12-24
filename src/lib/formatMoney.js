export const DISPLAY_UNITS = Object.freeze({
  DA: 'DA',
  KDA: 'kDA',
});

export function assertSafeCents(cents) {
  if (!Number.isSafeInteger(cents)) {
    throw new Error(`Montant centimes invalide (non entier sûr) : ${cents}`);
  }
  return cents;
}

export function daToCentsSafe(amountDa) {
  const num =
    typeof amountDa === 'number'
      ? amountDa
      : Number(String(amountDa).replace(/\s+/g, '').replace(',', '.'));
  if (!Number.isFinite(num)) {
    throw new Error(`Montant DA invalide : ${amountDa}`);
  }
  return assertSafeCents(Math.round(num * 100));
}

export function parseDzdToCentimes(amountDa) {
  return daToCentsSafe(amountDa);
}

export function centsToDa(cents) {
  return assertSafeCents(cents) / 100;
}

export function centsToKda(cents) {
  return assertSafeCents(cents) / 100000;
}

export function formatMoneyLocked(cents, unit = DISPLAY_UNITS.DA, locale = 'fr-DZ') {
  const safe = assertSafeCents(cents);
  const value = unit === DISPLAY_UNITS.KDA ? safe / 100000 : safe / 100;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${formatted} ${unit}`;
}

export function formatMoney(cents, options = {}) {
  if (typeof options === 'string') {
    return formatMoneyLocked(cents, options);
  }
  const { unit = DISPLAY_UNITS.DA, locale = 'fr-DZ' } = options;
  return formatMoneyLocked(cents, unit, locale);
}

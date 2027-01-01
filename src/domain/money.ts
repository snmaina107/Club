export const DEFAULT_CURRENCY = 'KES';

/**
 * Exact monetary formatting using integer minor units (e.g., KES cents).
 * Floating-point types are never used for financial calculations.
 */
export function formatMoney(
  amountMinor: number,
  currency: string = DEFAULT_CURRENCY,
  showDecimals: boolean = false
): string {
  const safeMinor = Math.trunc(amountMinor);
  const sign = safeMinor < 0 ? '-' : '';
  const absMinor = Math.abs(safeMinor);
  const major = Math.floor(absMinor / 100);
  const minor = absMinor % 100;
  const prefix = currency === 'KES' ? 'KSh ' : `${currency} `;
  const formattedMajor = major.toLocaleString('en-US');

  if (showDecimals || minor !== 0) {
    return `${sign}${prefix}${formattedMajor}.${minor.toString().padStart(2, '0')}`;
  }
  return `${sign}${prefix}${formattedMajor}`;
}

export function kesToMinor(majorAmount: number): number {
  return Math.trunc(majorAmount) * 100;
}

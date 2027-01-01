import { DEFAULT_CURRENCY } from '../domain/money';

export function normalizeKenyanPhone(raw: string): { valid: boolean; e164: string; display: string } {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('254') && digits.length === 12) {
    return {
      valid: true,
      e164: `+${digits}`,
      display: `+254 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`,
    };
  }
  if ((digits.startsWith('07') || digits.startsWith('01')) && digits.length === 10) {
    const rest = digits.slice(1);
    return {
      valid: true,
      e164: `+254${rest}`,
      display: `+254 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`,
    };
  }
  if ((digits.startsWith('7') || digits.startsWith('1')) && digits.length === 9) {
    return {
      valid: true,
      e164: `+254${digits}`,
      display: `+254 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`,
    };
  }
  return { valid: false, e164: raw.trim(), display: raw.trim() };
}

/**
 * Extracts VAT already included in gross KES menu prices (e.g., 16% VAT inclusive).
 */
export function calculateVatIncluded(grossMinor: number, taxRatePercent = 16): number {
  if (grossMinor <= 0 || taxRatePercent <= 0) return 0;
  return Math.round((grossMinor * taxRatePercent) / (100 + taxRatePercent));
}

export function formatSlotLabel(offsetMinutesFromNow: number | null, label: string): number {
  if (offsetMinutesFromNow === null) return Date.now();
  const now = new Date();
  const hour = Number.parseInt(label.split(':')[0] ?? '19', 10);
  const slot = new Date(now);
  slot.setHours(hour, 0, 0, 0);
  if (slot.getTime() < now.getTime() - 15 * 60_000) {
    slot.setDate(slot.getDate() + 1);
  }
  return slot.getTime();
}

export function getArrivalSlots(): { id: string; label: string; startAtMillis: number }[] {
  const now = new Date();
  const slots: { id: string; label: string; startAtMillis: number }[] = [
    { id: 'now', label: 'Now (Walk-in)', startAtMillis: now.getTime() },
  ];
  const candidateHours = [14, 16, 18, 19, 20, 21, 22];
  for (const h of candidateHours) {
    const t = new Date(now);
    t.setHours(h, 0, 0, 0);
    if (t.getTime() > now.getTime() + 10 * 60_000) {
      slots.push({
        id: `h-${h}`,
        label: `${h.toString().padStart(2, '0')}:00`,
        startAtMillis: t.getTime(),
      });
    }
  }
  if (slots.length < 4) {
    // Late night: offer next evening prime slots
    for (const h of [18, 19, 20, 21]) {
      const t = new Date(now);
      t.setDate(t.getDate() + 1);
      t.setHours(h, 0, 0, 0);
      slots.push({
        id: `tmr-${h}`,
        label: `Tomorrow ${h}:00`,
        startAtMillis: t.getTime(),
      });
    }
  }
  return slots.slice(0, 6);
}

export const CURRENCY_CODE = DEFAULT_CURRENCY;

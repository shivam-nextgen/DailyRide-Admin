const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const istFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
});

const RUPEE_PATTERN = /^(?:\d+|\d*\.\d{1,2})$/;

export function formatPaiseToInr(paise: number): string {
  if (!Number.isFinite(paise)) return '₹0.00';
  return inrFormatter.format(paise / 100);
}

export function rupeesToPaise(input: string | number): number {
  const raw = typeof input === 'number' ? String(input) : input.trim();
  if (raw.length === 0 || !RUPEE_PATTERN.test(raw)) {
    throw new Error('Enter a valid non-negative INR amount with at most 2 decimal places.');
  }
  const num = Number(raw);
  if (!Number.isFinite(num) || num < 0) {
    throw new Error('Enter a valid non-negative INR amount.');
  }
  return Math.round(num * 100);
}

export function paiseToRupeesInput(paise: number | null | undefined): string {
  if (paise === null || paise === undefined || !Number.isFinite(paise)) return '';
  return (paise / 100).toFixed(2).replace(/\.00$/, '');
}

export function formatIst(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const date = new Date(isoUtc);
  if (Number.isNaN(date.getTime())) return '—';
  return `${istFormatter.format(date)} IST`;
}

export function bpsToPercentLabel(bps: number): string {
  if (!Number.isFinite(bps)) return '0%';
  const pct = bps / 100;
  return `${Number.isInteger(pct) ? pct : Number(pct.toFixed(2))}%`;
}

export function truncateId(id: string | null | undefined, length = 8): string {
  if (!id) return '—';
  if (id.length <= length + 4) return id;
  return `${id.slice(0, length)}…${id.slice(-4)}`;
}

export function humanizeEnum(value: string | null | undefined): string {
  if (!value) return '—';
  return value
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

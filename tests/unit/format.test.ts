import { describe, expect, it } from 'vitest';
import {
  bpsToPercentLabel,
  formatIst,
  formatPaiseToInr,
  paiseToRupeesInput,
  rupeesToPaise,
} from '@/lib/format';

describe('formatPaiseToInr', () => {
  it('formats paise into Indian INR currency string', () => {
    expect(formatPaiseToInr(123450)).toContain('1,234.50');
    expect(formatPaiseToInr(0)).toContain('0.00');
  });
});

describe('rupeesToPaise', () => {
  it('converts valid rupee inputs to integer paise', () => {
    expect(rupeesToPaise('10')).toBe(1000);
    expect(rupeesToPaise('12.5')).toBe(1250);
    expect(rupeesToPaise('99.99')).toBe(9999);
    expect(rupeesToPaise(0)).toBe(0);
  });

  it('rejects negative values and >2 decimals', () => {
    expect(() => rupeesToPaise('-5')).toThrow();
    expect(() => rupeesToPaise('10.123')).toThrow();
    expect(() => rupeesToPaise('abc')).toThrow();
    expect(() => rupeesToPaise('')).toThrow();
  });
});

describe('paiseToRupeesInput', () => {
  it('formats paise for form inputs', () => {
    expect(paiseToRupeesInput(2000)).toBe('20');
    expect(paiseToRupeesInput(1250)).toBe('12.50');
    expect(paiseToRupeesInput(null)).toBe('');
  });
});

describe('formatIst', () => {
  it('formats UTC ISO timestamp in Asia/Kolkata IST', () => {
    const formatted = formatIst('2026-12-23T05:30:00.000Z');
    expect(formatted).toContain('IST');
    expect(formatted).toContain('2026');
    expect(formatted).toContain('11:00');
  });

  it('returns em-dash for null or invalid dates', () => {
    expect(formatIst(null)).toBe('—');
    expect(formatIst('not-a-date')).toBe('—');
  });
});

describe('bpsToPercentLabel', () => {
  it('converts basis points into readable percentages', () => {
    expect(bpsToPercentLabel(1000)).toBe('10%');
    expect(bpsToPercentLabel(750)).toBe('7.5%');
    expect(bpsToPercentLabel(0)).toBe('0%');
  });
});

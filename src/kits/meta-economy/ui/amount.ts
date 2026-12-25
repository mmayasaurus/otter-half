// How a balance is written: 1,234 and, from ten thousand, 12.3k. Rounded down, so it never promises too much.
import { num } from '@/core/copy';

export function amountText(n: number): string {
  if (n < 10_000) return num(n);
  const [value, unit] = n < 1_000_000 ? [n / 1000, 'k'] : [n / 1_000_000, 'm'];
  return `${Math.floor(value * 10) / 10}${unit}`;
}

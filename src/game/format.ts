import { PushTier } from './types';

export function formatMoney(amount: number, compact = false): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '-' : '';
  if (compact) {
    if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(1)}k`;
  }
  return `${sign}$${Math.round(abs).toLocaleString('en-US')}`;
}

export function formatFans(count: number): string {
  if (count >= 1_000_000) return `${(count / 1_000_000).toFixed(2)}M`;
  if (count >= 1_000) return `${Math.round(count / 1_000)}k`;
  return String(count);
}

export function formatPushLabel(push: PushTier): string {
  switch (push) {
    case 'main_event':
      return 'Main Event';
    case 'upper_mid':
      return 'Upper Midcard';
    case 'midcard':
      return 'Midcard';
    case 'opener':
      return 'Opener';
  }
}

export function formatWeekDate(week: number, year = 2027): string {
  const base = new Date(Date.UTC(year, 0, 4)); // First Monday of the season year
  const weekInYear = ((week - 1) % 52 + 52) % 52;
  base.setUTCDate(base.getUTCDate() + weekInYear * 7);
  return base.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function getRatingLabel(stars: number): string {
  if (stars >= 4.5) return 'All-Time Classic';
  if (stars >= 4.0) return 'Showstealer';
  if (stars >= 3.25) return 'Strong Bout';
  if (stars >= 2.5) return 'Solid TV';
  if (stars >= 1.75) return 'Flat';
  return 'Disaster';
}

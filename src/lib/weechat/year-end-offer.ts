import { SWAP_POINTS_PER_SECOND } from './usage-meter';

export const YEAR_END_CAMPAIGN = 'year-end-2026';
// Existing marketing ledger steps are shared across campaigns; this campaign has one send only.
export const YEAR_END_STEP = '1h';
export const YEAR_END_END = Date.parse('2027-01-01T00:00:00Z');
export const YEAR_END_BONUS_POINTS = 120 * SWAP_POINTS_PER_SECOND;

export function yearEndActive(now: number) {
  return now >= Date.parse('2026-12-24T23:44:00Z') && now < YEAR_END_END;
}

export function canReceiveYearEnd(user: { email?: string; email_confirmed_at?: string; banned_until?: string }, optedOut: boolean, alreadyClaimed: boolean, now: number) {
  return yearEndActive(now) && Boolean(user.email && user.email_confirmed_at) &&
    (!user.banned_until || Date.parse(user.banned_until) <= now) && !optedOut && !alreadyClaimed;
}
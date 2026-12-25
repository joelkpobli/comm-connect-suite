import { CAMERA_SWAP_GIFT_POINTS } from './gifts';

// Second send (maintenance + new version): a new campaign, so members who got the first offer receive this one once.
export const YEAR_END_CAMPAIGN = 'year-end-update-2026';
// Existing marketing ledger steps are shared across campaigns; this campaign has one send only.
export const YEAR_END_STEP = '1h';
export const YEAR_END_END = Date.parse('2027-01-01T00:00:00Z');
// The offer is the camera activation gift itself, added automatically since 25 Dec 2026.
export const YEAR_END_BONUS_POINTS = CAMERA_SWAP_GIFT_POINTS;

export function yearEndActive(now: number) {
  return now >= Date.parse('2026-12-24T23:44:00Z') && now < YEAR_END_END;
}

export function canReceiveYearEnd(user: { email?: string; email_confirmed_at?: string; banned_until?: string }, optedOut: boolean, alreadyClaimed: boolean, now: number) {
  return yearEndActive(now) && Boolean(user.email && user.email_confirmed_at) &&
    (!user.banned_until || Date.parse(user.banned_until) <= now) && !optedOut && !alreadyClaimed;
}
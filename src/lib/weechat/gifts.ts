import { SWAP_POINTS_PER_SECOND } from './usage-meter';

/** Swap Live Visuel offered once per account when Weechat Camera is activated (owner, 28 Dec 2026). */
export const CAMERA_SWAP_GIFT_MINUTES = 3;
export const CAMERA_SWAP_GIFT_POINTS = CAMERA_SWAP_GIFT_MINUTES * 60 * SWAP_POINTS_PER_SECOND;
/** E-mails already sent promised 10 minutes: whoever got one before the change keeps them until 31 December (owner). */
export const PROMISED_SWAP_GIFT = {
  minutes: 10,
  campaigns: ['year-end-update-2026', 'camera-recovery'],
  // Later sends of the same campaigns announce the new gift.
  sentBefore: '2026-12-29T00:00:00Z',
  until: Date.parse('2027-01-01T00:00:00Z'),
};
/** The only free audio trial: one short voice message per account, to hear the result before paying (owner, 26 Dec 2026). */
export const VOICE_TRIAL_SECONDS = 5;

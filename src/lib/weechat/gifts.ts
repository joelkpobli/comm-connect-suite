import { SWAP_POINTS_PER_SECOND } from './usage-meter';

/** Swap Live Visuel offered once per account when Weechat Camera is activated (owner, 25 Dec 2026). */
export const CAMERA_SWAP_GIFT_MINUTES = 10;
export const CAMERA_SWAP_GIFT_POINTS = CAMERA_SWAP_GIFT_MINUTES * 60 * SWAP_POINTS_PER_SECOND;
/** The only free audio trial: one short voice message per account, to hear the result before paying (owner, 26 Dec 2026). */
export const VOICE_TRIAL_SECONDS = 5;

import { SWAP_POINTS_PER_SECOND } from './usage-meter';

/** Swap Live Visuel offered once per account when Weechat Camera is activated (owner, 25 Dec 2026). */
export const CAMERA_SWAP_GIFT_MINUTES = 10;
export const CAMERA_SWAP_GIFT_POINTS = CAMERA_SWAP_GIFT_MINUTES * 60 * SWAP_POINTS_PER_SECOND;
/** Audio time every account can try once before buying. */
export const AUDIO_TRIAL_SECONDS = 60;

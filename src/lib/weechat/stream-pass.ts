// Live broadcasting rights (Windows app): two independent rights with an end date each.
// Days are only ever added by the server after a verified purchase.
export type StreamPassKind = 'replay' | 'live' | 'total';
/** Both broadcasts are offered for two months when the camera licence is activated. */
export const CAMERA_STREAM_DAYS = 60;
export const STREAM_NAMES = {
  replay: { fr: 'Live avec une vidéo', en: 'Recorded video live' },
  live: { fr: 'Live caméra, écran ou avatar', en: 'Camera, screen or avatar live' },
} as const;
/** One grant per account, whatever the invoice: buying a pack that includes the licence again adds nothing. */
export const cameraStreamGrant = (userId: string) =>
  ({ p_user_id: userId, p_kind: 'total' as const, p_days: CAMERA_STREAM_DAYS, p_reference: `camera-stream:${userId}` });

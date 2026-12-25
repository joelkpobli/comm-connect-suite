// Server-fixed price: the character transformation is paid with video points.
export const AI_TASK_PRICES = { characterSwapPerSecond: 3, talkingPhotoPerSecond: 25 } as const;
export const CHARACTER_SWAP_MAX_SECONDS = 15;
export const CHARACTER_SWAP_MAX_BYTES = 25 * 1024 * 1024;
export const TALKING_PHOTO_MAX_SECONDS = 16;
export type AiTaskKind = 'character_swap' | 'talking_photo';
export function aiTaskCost(kind: AiTaskKind, units: number): number {
  const max = kind === 'talking_photo' ? TALKING_PHOTO_MAX_SECONDS : CHARACTER_SWAP_MAX_SECONDS;
  if (!Number.isInteger(units) || units < 1 || units > max) throw new Error('invalid_units');
  return units * (kind === 'talking_photo' ? AI_TASK_PRICES.talkingPhotoPerSecond : AI_TASK_PRICES.characterSwapPerSecond);
}
export const aiTaskReference = (kind: AiTaskKind, userId: string, taskId: string, refund = false) => `ai:${refund ? 'refund:' : ''}${kind}:${userId}:${taskId}`;
// Which scenery the transformed video keeps: the source video's, or the one behind the person in the photo.
export type CharacterSwapScenery = 'video' | 'photo';

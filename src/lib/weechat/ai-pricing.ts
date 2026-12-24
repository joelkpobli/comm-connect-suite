// Server-fixed price: the character transformation is paid with video points.
export const AI_TASK_PRICES = { characterSwapPerSecond: 5 } as const;
export const CHARACTER_SWAP_MAX_SECONDS = 15;
export const CHARACTER_SWAP_MAX_BYTES = 25 * 1024 * 1024;
export type AiTaskKind = 'character_swap';
export function aiTaskCost(_kind: AiTaskKind, units: number): number {
  if (!Number.isInteger(units) || units < 1 || units > CHARACTER_SWAP_MAX_SECONDS) throw new Error('invalid_units');
  return units * AI_TASK_PRICES.characterSwapPerSecond;
}
export const aiTaskReference = (kind: AiTaskKind, userId: string, taskId: string, refund = false) => `ai:${refund ? 'refund:' : ''}${kind}:${userId}:${taskId}`;
// Which scenery the transformed video keeps: the source video's, or the one behind the person in the photo.
export type CharacterSwapScenery = 'video' | 'photo';

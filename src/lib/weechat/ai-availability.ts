import type { AiTaskKind } from './ai-pricing';

// Character transformation: Vidu's API terms of use do not restrict commercial use; the Replicate fallback (Wan 2.2) is Apache 2.0.
// Any other model licence must be verified before a paid creation is exposed.
export function isAiTaskAvailable(kind: AiTaskKind): boolean {
  return kind === 'character_swap' || kind === 'talking_photo';
}

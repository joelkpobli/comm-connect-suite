import type { AiTaskKind } from './ai-pricing';

// Wan 2.2 (character transformation) permits commercial use under Apache 2.0.
// Any other model licence must be verified before a paid creation is exposed.
export function isAiTaskAvailable(kind: AiTaskKind): boolean {
  return kind === 'character_swap';
}

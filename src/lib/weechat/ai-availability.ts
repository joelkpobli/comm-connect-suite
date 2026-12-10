import type { AiTaskKind } from './ai-pricing';

// FLUX Schnell permits commercial use under Apache 2.0. Other model
// licences must be verified before exposing paid creations.
export function isAiTaskAvailable(kind: AiTaskKind): boolean {
  return kind === 'image_generation';
}
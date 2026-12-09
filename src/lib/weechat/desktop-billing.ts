import { BLOCK_SECONDS, swapRate, type SwapMode } from './usage-meter';

// Windows app rates (points per second), fixed server-side.
export type DesktopService = 'swap_live' | 'studio_diffusion';
export const STUDIO_DIFFUSION_POINTS_PER_SECOND = 1;
export const desktopBlockCost = (s: DesktopService, mode: SwapMode = 'visual') =>
  BLOCK_SECONDS * (s === 'swap_live' ? swapRate(mode) : STUDIO_DIFFUSION_POINTS_PER_SECOND);

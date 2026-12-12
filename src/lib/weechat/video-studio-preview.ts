// Presentation only: never consumed by checkout or paid task handlers.
export const proposedVideoPacks = [
  { name: 'Essai', xof: 1900, base: 80, bonus: 0 },
  { name: 'Créateur', xof: 4900, base: 250, bonus: 100 },
  { name: 'Viral Pro', xof: 9900, base: 650, bonus: 200 },
  { name: 'Agence', xof: 24900, base: 1800, bonus: 400 },
] as const;

export function previewClipDuration(source: number, start: number, end: number): number {
  if (![source, start, end].every(Number.isFinite) || source <= 0) return 0;
  const from = Math.max(0, Math.min(source, start));
  return Math.max(0, Math.min(30, Math.min(source, end) - from));
}
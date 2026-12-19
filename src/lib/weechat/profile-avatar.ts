export const profileAvatars = [
  { id: 'initials', symbol: '', fr: 'Initiales', en: 'Initials' },
  { id: 'orbit', symbol: '◎', fr: 'Orbite', en: 'Orbit' },
  { id: 'spark', symbol: '✦', fr: 'Étoile', en: 'Star' },
  { id: 'leaf', symbol: '♧', fr: 'Nature', en: 'Nature' },
  { id: 'wave', symbol: '≋', fr: 'Vague', en: 'Wave' },
] as const;
export const profilePhotoBucket = 'profile-photos';
export const profilePhotoLimit = 2 * 1024 * 1024;
export function validProfilePhoto(file: { type: string; size: number }) {
  return ['image/jpeg', 'image/png', 'image/webp'].includes(file.type) && file.size > 0 && file.size <= profilePhotoLimit;
}
export function ownsProfilePhoto(path: string, owner: string) {
  return path.startsWith(`${owner}/`) && /^[a-zA-Z0-9/-]+\.(jpg|png|webp)$/.test(path);
}
export function profileSymbol(name: string, choice: string) {
  return profileAvatars.find(a => a.id === choice)?.symbol || name.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() ?? '').join('') || 'W';
}
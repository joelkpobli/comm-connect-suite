// Server-trusted catalogue for every checkout provider. Prices (FCFA) come from the
// public pricing grid; the browser only sends an item id, never an amount.
import { swapPlans, audioPlans, cameraLicense } from './landing-copy';
import { studioPacks, studioBonusHours } from './studio-hours';
import type { StreamPassKind } from './stream-pass';

export type CatalogueItem = { id: string; label: string; amountXOF: number; amountUSD: number; points: number; audioSeconds: number; cameraLicense: boolean; validityDays: number; studioSeconds?: number; formerAmountsXOF?: number[]; streamKind?: StreamPassKind; streamDays?: number };

const xof = (s: string) => Number(s.replace(/\D/g, ''));
const usd = (s: string) => Number(s.replace(/\s/g, '').replace(',', '.'));

export const catalogue: CatalogueItem[] = [
  // Weechat Streaming pass: loop hours and both live broadcasts for the same period, never points; validity of the wallets stays untouched.
  ...studioPacks.map(p => ({ id: p.id, label: `Pass Weechat Streaming ${p.name.fr}`, amountXOF: p.amountXOF, amountUSD: p.amountUSD, points: 0, audioSeconds: 0, cameraLicense: false, validityDays: p.days, studioSeconds: p.hours * 3600, streamKind: 'total' as const, streamDays: p.days })),
  ...swapPlans.map(p => ({ id: p.id, label: `Weechat ${p.name}`, amountXOF: xof(p.price.XOF), amountUSD: usd(p.price.USD), points: p.points ?? 0, audioSeconds: (p.bonusAudioMin ?? 0) * 60, cameraLicense: cameraLicense.includedIn.includes(p.id), validityDays: p.validity })),
  ...audioPlans.map(p => ({ id: p.id, label: `Weechat ${p.name}`, amountXOF: xof(p.price.XOF), amountUSD: usd(p.price.USD), points: 0, audioSeconds: (p.audioMin ?? 0) * 60, cameraLicense: false, validityDays: p.validity })),
  { id: 'camera-license', label: 'Licence Weechat Camera (à vie)', amountXOF: cameraLicense.priceXOF, amountUSD: usd(cameraLicense.price.USD), points: 0, audioSeconds: 0, cameraLicense: true, validityDays: 0, formerAmountsXOF: cameraLicense.formerPricesXOF },
];

export const catalogueIds = catalogue.map(i => i.id) as [string, ...string[]];
for (const item of catalogue) {
  const hours = studioBonusHours[item.id];
  if (hours) item.studioSeconds = hours * 3600;
}
export const findItem = (id: string) => catalogue.find(i => i.id === id);

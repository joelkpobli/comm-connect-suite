import grey from '@/assets/partners/grey.svg.asset.json';
import wise from '@/assets/partners/wise.svg.asset.json';
import volet from '@/assets/partners/volet.svg.asset.json';
import doola from '@/assets/partners/doola.svg.asset.json';
import micro1 from '@/assets/partners/micro1.svg.asset.json';
import mercor from '@/assets/partners/mercor.svg.asset.json';
import aitraining from '@/assets/partners/aitraining.svg.asset.json';

// Original marks from the brands' own websites, hosted through Lovable Assets.
// Inline website SVGs retain their paths; viewBox casing is normalized for XML.
const logos: Record<string, { url: string; source: string; symbol?: boolean; dark?: boolean }> = {
  Grey: { url: grey.url, source: 'https://grey.co', dark: true },
  Wise: { url: wise.url, source: 'https://wise.com', symbol: true },
  'Volet (ex-Advcash)': { url: volet.url, source: 'https://volet.com' },
  Doola: { url: doola.url, source: 'https://www.doola.com' },
  micro1: { url: micro1.url, source: 'https://www.micro1.ai' },
  Mercor: { url: mercor.url, source: 'https://www.mercor.com', symbol: true },
  'AI Training Jobs': { url: aitraining.url, source: 'https://aitraining.jobs', symbol: true },
};

export function PartnerLogo({ name }: { name: string }) {
  const logo = logos[name];
  if (!logo) return null;
  return (
    <span className={`partner-logo${logo.dark ? ' partner-logo-dark' : ''}`} aria-hidden="true">
      <img src={logo.url} alt="" width={logo.symbol ? 32 : 88} height={logo.symbol ? 32 : 28} loading="lazy" decoding="async" />
    </span>
  );
}
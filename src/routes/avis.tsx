import { createFileRoute } from '@tanstack/react-router';
import { FeedbackPage } from '@/components/weechat/feedback-page';

const title = 'Votre avis · Weechat';
const description = 'Notez Weechat en un clic et dites-nous ce que vous aimeriez voir dans les prochaines versions.';
const text = (v: unknown) => (typeof v === 'string' ? v.slice(0, 40) : undefined);
export const Route = createFileRoute('/avis')({
  validateSearch: (s: Record<string, unknown>): { sujet?: string; note?: string; idee?: string; lang?: string } => {
    const out: { sujet?: string; note?: string; idee?: string; lang?: string } = {};
    const sujet = text(s['sujet']); if (sujet) out.sujet = sujet;
    const note = text(typeof s['note'] === 'number' ? String(s['note']) : s['note']); if (note) out.note = note;
    const idee = text(s['idee']); if (idee) out.idee = idee;
    const lang = text(s['lang']); if (lang) out.lang = lang;
    return out;
  },
  head: () => ({
    meta: [
      { title }, { name: 'description', content: description }, { name: 'robots', content: 'noindex' },
      { property: 'og:title', content: title }, { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    ],
  }),
  component: FeedbackPage,
});

import { createFileRoute, Link } from '@tanstack/react-router';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/weechat/provider';
import { PartnerLogo } from '@/components/weechat/partner-logo';

const URL = 'https://www.weechat.online/gagner-argent-en-ligne';
const TITLE = 'Gagner de l’argent en ligne : missions IA à distance · Weechat';
const DESC = 'Missions à distance rémunérées pour entraîner l’IA (AI Training Jobs, micro1, Mercor) et solutions pour encaisser vos gains en USD/EUR depuis l’Afrique.';

type Item = readonly [name: string, url: string, fr: string, en: string, cta: readonly [string, string]];
const jobs: readonly Item[] = [
  ['AI Training Jobs', 'https://aitraining.jobs/c/ttvz22', 'Missions rémunérées pour entraîner des modèles d’IA : rédaction, évaluation, langues.', 'Paid tasks training AI models: writing, evaluation, languages.', ['Voir les missions →', 'See the jobs →']],
  ['micro1', 'https://refer.micro1.ai/referral/jobs?referralCode=91bda755-09b1-4304-96ca-ac865f22869d&utm_source=referral&utm_medium=share&utm_campaign=job_referral', 'Postes à distance pour experts et talents, recrutement par entretien IA.', 'Remote roles for experts and talent, hired via AI interview.', ['Postuler →', 'Apply →']],
  ['Mercor', 'https://t.mercor.com/8vAVo', 'Contrats à distance bien payés avec des laboratoires d’IA.', 'Well-paid remote contracts with AI labs.', ['Postuler →', 'Apply →']],
];
const cash: readonly Item[] = [
  ['Grey', 'https://greyapp.page.link/jixhVD5wH6mdykEY7', 'Recevez vos paiements en USD, EUR, GBP.', 'Receive payments in USD, EUR, GBP.', ['Ouvrir un compte →', 'Open an account →']],
  ['Wise', 'https://wise.com/invite/ahpc/joelk1130', 'Transferts internationaux au taux réel.', 'International transfers at the real rate.', ['Ouvrir un compte →', 'Open an account →']],
  ['Volet (ex-Advcash)', 'https://volet.onelink.me/jJs2?pid=User_invite&deep_link_value=G3KwBb8R', 'Portefeuille multidevise et crypto.', 'Multi-currency and crypto wallet.', ['Ouvrir un compte →', 'Open an account →']],
  ['Doola', 'https://app.doola.com/signup/registration?mwr=jol-f806', 'Créez votre société américaine (LLC).', 'Form your US company (LLC).', ['Créer ma société →', 'Start my company →']],
];

export const Route = createFileRoute('/gagner-argent-en-ligne')({
  head: () => ({
    meta: [
      { title: TITLE }, { name: 'description', content: DESC },
      { property: 'og:title', content: TITLE }, { property: 'og:description', content: DESC },
      { property: 'og:url', content: URL }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    ],
    links: [{ rel: 'canonical', href: URL }],
  }),
  component: EarnOnline,
});

function Grid({ items, en }: { items: readonly Item[]; en: boolean }) {
  return <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{items.map(([n, u, fr, e, cta]) => <li key={n}>
    <a href={u} target="_blank" rel="sponsored noopener noreferrer" className="flex h-full flex-col items-start gap-2 rounded-xl border border-border bg-card p-5 text-left transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-ring">
      <PartnerLogo name={n} />
      <strong className="text-lg text-foreground">{n}</strong>
      <span className="text-sm text-muted-foreground">{en ? e : fr}</span>
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-medium text-primary">{en ? cta[1] : cta[0]}</span>
    </a></li>)}</ul>;
}

function EarnOnline() {
  const { locale } = useDemo(); const en = locale === 'en';
  return <div className="dl">
    <div><span className="dl-tag">{en ? 'Opportunities' : 'Opportunités'}</span>
      <h1>{en ? 'Earn money' : 'Gagner de l’argent'} <span>{en ? 'online' : 'en ligne'}</span></h1>
      <p className="dl-lead">{en ? 'Remote paid work, then the right tools to receive your earnings from anywhere.' : 'Des missions rémunérées à distance, puis les bons outils pour encaisser vos gains où que vous soyez.'}</p></div>
    <section className="space-y-3"><h2 className="text-xl font-semibold">{en ? '1. Find remote work' : '1. Trouver une mission à distance'}</h2><Grid items={jobs} en={en} /></section>
    <section className="space-y-3"><h2 className="text-xl font-semibold">{en ? '2. Receive your earnings' : '2. Encaisser vos gains'}</h2><Grid items={cash} en={en} /></section>
    <p className="text-xs text-muted-foreground">{en ? 'Independent services, not operated by Weechat. Some links are partner links. No earnings are guaranteed.' : 'Services indépendants, non opérés par Weechat. Certains liens sont des liens partenaires. Aucun gain n’est garanti.'} <ExternalLink size={12} className="inline" /></p>
    <div className="lp-actions"><Button size="lg" variant="ghost" asChild><Link to="/"><ArrowLeft />{en ? 'Back home' : 'Retour à l’accueil'}</Link></Button></div>
  </div>;
}

import { useQuery, useSuspenseQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { ArrowRight, AudioLines, Camera, Coins, Image, Monitor, Users, Video, Languages, Mic, Clapperboard, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { creditsQuery, audioQuery, validityQuery, studioQuery, streamQuery, fmtExpiry } from '@/lib/weechat/credits-query';
import { profileQuery } from '@/lib/weechat/profile-query';
import { getCameraLicense } from '@/lib/weechat/payments.functions';
import { formatCredits } from '@/lib/weechat/demo-data';
import { TransactionRows } from './shared';
import { useDemo } from './provider';
import { VirtualNumbersOffer } from './virtual-numbers-offer';
import { DashboardWelcome } from './dashboard-welcome';
import { streamStatus } from './stream-offers';
import { AFFILIATE_RATE_PCT } from '@/lib/weechat/affiliate';

const mmss = (s: number) => `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`;

export function DashboardPage() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const { data: credits } = useSuspenseQuery(creditsQuery);
  const { data: profile } = useSuspenseQuery(profileQuery);
  const { data: audio } = useQuery(audioQuery); const { data: v } = useQuery(validityQuery);
  const { data: hasLicense } = useQuery({ queryKey: ['camera-license'], queryFn: () => getCameraLicense() });
  const { data: studio } = useQuery(studioQuery); const { data: pass } = useQuery(streamQuery);
  const pts = credits.totals.balance;
  const rows = credits.entries.slice(0, 5).map(r => ({ id: r.id, date: new Date(r.created_at).toLocaleString(locale), title: r.reason, amount: r.amount, type: r.amount < 0 ? 'usage' as const : 'purchase' as const }));

  const balances = [
    { icon: Coins, label: 'Points', value: `${formatCredits(pts)} pts`, hint: `≈ ${mmss(Math.floor(pts / 2))} Swap Live`, exp: fmtExpiry(v?.credits, !fr) },
    { icon: AudioLines, label: 'Audio', value: audio === undefined ? '…' : mmss(audio), hint: fr ? 'Traduction et messages vocaux' : 'Translation and voice messages', exp: fmtExpiry(v?.audio, !fr) },
  ];
  const loop = studio?.enabled ? `${Math.floor(studio.seconds / 3600)} h ${Math.floor(studio.seconds % 3600 / 60)} min` : null;
  const features = [
    { icon: Video, title: 'Swap Live', desc: fr ? 'Votre avatar dans vos appels et lives.' : 'Your avatar in calls and lives.', to: '/swap-live' as const },
    { icon: Languages, title: fr ? 'Traduction en direct' : 'Live translation', desc: fr ? 'Parlez votre langue, l’autre entend la sienne.' : 'Speak your language, they hear theirs.', to: '/traduction' as const },
    { icon: Mic, title: fr ? 'Message Vocal' : 'Voice message', desc: fr ? 'Une autre voix pour vos audios, 15 s.' : 'Another voice for your audios, 15 s.', to: '/message-vocal' as const, isNew: true },
    { icon: Clapperboard, title: fr ? 'Studio Caméra' : 'Camera Studio', desc: fr ? 'Boucle, rediffusion et direct.' : 'Loop, replay and live.', to: '/studio-camera' as const, isNew: true },
    { icon: Image, title: fr ? 'Photo parlante' : 'Talking photo', desc: fr ? 'Une photo dit votre texte.' : 'A photo says your words.', to: '/swap-photo' as const },
    { icon: Users, title: fr ? 'Avatars et décors' : 'Avatars and backgrounds', desc: fr ? 'La bibliothèque utilisée dans le logiciel.' : 'The library used in the app.', to: '/avatars' as const },
  ];

  return <div className="space-y-10">
    <DashboardWelcome fr={fr} name={profile.display_name || profile.email} />

    <section aria-label={fr ? 'Soldes' : 'Balances'} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {balances.map(b => <article key={b.label} className="min-w-0 flex flex-col gap-2 rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><b.icon size={18} className="text-primary" />{b.label}</div>
        <p className="text-3xl font-bold text-foreground">{b.value}</p>
        <p className="text-sm text-muted-foreground">{b.hint}</p>
        <p className="mt-auto text-xs text-muted-foreground">{b.exp}</p>
      </article>)}
      <article className="min-w-0 flex flex-col gap-3 rounded-lg border border-primary/40 bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Camera size={18} className="text-primary" />Weechat Camera</div>
        {hasLicense
          ? <p className="text-2xl font-bold text-primary">{fr ? 'Active à vie ✓' : 'Lifetime active ✓'}</p>
          : <><p className="text-2xl font-bold text-foreground">{fr ? 'Non activée' : 'Not active'}</p><Button asChild className="mt-auto h-auto whitespace-normal text-center"><Link to="/credits" hash="camera">{fr ? 'Activer la caméra Weechat' : 'Activate Weechat Camera'}</Link></Button></>}
      </article>
      {(pass?.ready || loop) && <article className="min-w-0 flex flex-col gap-2 rounded-lg border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-muted-foreground"><Clapperboard size={18} className="text-primary" />{fr ? 'Studio Caméra' : 'Camera Studio'}</div>
        {loop && <p className="text-sm"><span className="block font-semibold text-foreground">{fr ? 'Vidéo en boucle' : 'Looping video'}</span><span className="text-muted-foreground">{loop}</span></p>}
        {pass?.ready && streamStatus(pass, locale).map(s => <p key={s.key} className="text-sm"><span className="block font-semibold text-foreground">{s.name}</span><span className={s.active ? 'text-primary' : 'text-muted-foreground'}>{s.text}</span></p>)}
        <Link to="/credits" hash="studio" className="mt-auto inline-flex items-center gap-1 text-sm text-primary">{fr ? 'Voir le pass' : 'View the pass'}<ArrowRight size={15} /></Link>
      </article>}
    </section>

    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-semibold">{fr ? 'Vos fonctions' : 'Your features'}</h2><Button asChild variant="ghost" size="sm"><Link to="/telecharger"><Play />{fr ? 'Voir les démos' : 'Watch demos'}</Link></Button></div>
      <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {features.map(f => <li key={f.to}><Link to={f.to} className="grid h-full grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card p-4 text-foreground hover:border-primary">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-primary/15 text-primary"><f.icon size={22} /></span>
          <span className="min-w-0"><strong className="block">{f.title}{'isNew' in f && <em className="new-tag">{fr ? 'Nouveau' : 'New'}</em>}</strong><span className="block text-sm text-muted-foreground">{f.desc}</span></span>
          <ArrowRight size={16} className="text-muted-foreground" />
        </Link></li>)}
      </ul>
    </section>

    <section aria-label={fr ? 'Programme d’affiliation' : 'Affiliate programme'} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-primary/40 bg-card p-5">
      <div className="min-w-0"><h2 className="text-lg font-semibold"><em className="new-tag mr-2">{fr ? 'Nouveau' : 'New'}</em>{fr ? `Gagnez ${AFFILIATE_RATE_PCT} % en recommandant Weechat` : `Earn ${AFFILIATE_RATE_PCT}% by recommending Weechat`}</h2><p className="text-sm text-muted-foreground">{fr ? 'Une commission sur le premier pack de chaque personne que vous amenez. Filleuls illimités.' : 'A commission on the first pack of every person you bring. Unlimited referrals.'}</p></div>
      <Button asChild><Link to="/tableau-de-bord/affiliation">{fr ? 'Ouvrir mon espace affilié' : 'Open my affiliate space'}<ArrowRight size={16} /></Link></Button>
    </section>

    <section className="account-links" aria-label={fr ? 'Votre compte' : 'Your account'}>
      <Button asChild variant="outline"><Link to="/credits">{fr ? 'Gérer mes soldes' : 'Manage balances'}<ArrowRight size={16} /></Link></Button>
      <Button asChild variant="ghost"><Link to="/numeros-virtuels">{fr ? 'Numéros virtuels' : 'Virtual numbers'}<ArrowRight size={16} /></Link></Button>
    </section>

    <section>
      <div className="dashboard-section-header"><h2>{fr ? 'Dernières activités' : 'Latest activity'}</h2><Link to="/historique">{fr ? 'Historique complet' : 'Full history'}<ArrowRight size={15} /></Link></div>
      {rows.length ? <TransactionRows rows={rows} /> : <p className="text-sm text-muted-foreground">{fr ? 'Aucune activité pour le moment.' : 'No activity yet.'}</p>}
    </section>
  </div>;
}

import { useEffect, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BadgePercent, Check, Copy, Gift, Infinity as InfinityIcon, MessageCircle, Megaphone, ShieldCheck, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { applyAffiliate, getMyAffiliate, requestPayout } from '@/lib/weechat/affiliate.functions';
import { AFFILIATE_RATE_PCT, MIN_PAYOUT_XOF, PAYOUT_METHODS, REFERRAL_DISCOUNT_PCT, commissionXOF, discountedXOF, fcfa, referralLink } from '@/lib/weechat/affiliate';
import { audioPlans, swapPlans } from '@/lib/weechat/landing-copy';
import { findItem } from '@/lib/weechat/catalog';
import { WHATSAPP_NUMBER } from '@/lib/weechat/contact';
import { useDemo } from './provider';

const card = 'rounded-lg border border-border bg-card p-5';
const field = 'w-full rounded-md border border-input bg-background p-2 text-sm';
const TARGET = 100_000;

function useUserId() {
  const [id, setId] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setId(data.session?.user.id ?? null));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setId(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return id;
}

const packs = [...swapPlans, ...audioPlans].flatMap(p => { const item = findItem(p.id); return item ? [{ id: p.id, name: p.name, price: item.amountXOF, paid: discountedXOF(item.amountXOF), gain: commissionXOF(discountedXOF(item.amountXOF)) }] : []; });
export const packName = (id: string) => packs.find(p => p.id === id)?.name ?? findItem(id)?.label.replace(/^Weechat\s+/, '') ?? id;

export function AffiliatePage() {
  const { locale } = useDemo(); const fr = locale !== 'en';
  const userId = useUserId();
  const starter = packs.find(p => p.id === 'starter') ?? packs[0];
  const needed = starter ? Math.ceil(TARGET / starter.gain) : 0;
  const noProof = `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(fr ? 'Bonjour Weechat, je veux rejoindre le programme d’affiliation mais je n’ai pas de preuve de communauté. Voici mon cas : ' : 'Hello Weechat, I want to join the affiliate programme but I have no proof of community. Here is my case: ')}`;
  const who = fr
    ? [[Megaphone, 'Créateurs de contenu', 'TikTok, YouTube, Facebook, Instagram : montrez Weechat à votre audience.'], [Users, 'Utilisateurs de Weechat', 'Vous l’utilisez déjà : recommandez-le à vos contacts et à vos groupes.'], [MessageCircle, 'Animateurs de communautés', 'Groupes WhatsApp et Telegram, formateurs, apporteurs d’affaires.']]
    : [[Megaphone, 'Content creators', 'TikTok, YouTube, Facebook, Instagram: show Weechat to your audience.'], [Users, 'Weechat users', 'You already use it: recommend it to your contacts and groups.'], [MessageCircle, 'Community leaders', 'WhatsApp and Telegram groups, trainers, business introducers.']];
  const rules = fr
    ? [[BadgePercent, `${AFFILIATE_RATE_PCT} % sur le premier pack`, 'Vous gagnez une seule fois par personne amenée, sur le premier pack qu’elle achète : Swap Live, Traduction, Studio ou Diffusion. Ses achats suivants ne rapportent rien.'], [InfinityIcon, 'Filleuls illimités, à vie', 'Aucun plafond sur le nombre de personnes que vous amenez, et votre lien n’expire pas.'], [Gift, `${REFERRAL_DISCOUNT_PCT} % offerts à votre filleul`, 'Avec votre lien ou votre code promo, il paie son premier pack moins cher par Mobile Money. Un vrai argument pour vous.'], [ShieldCheck, 'Licence caméra : pas de commission', 'L’activation de la caméra Weechat (10 000 FCFA) ne rapporte rien. Votre filleul reste rattaché à vous jusqu’à son premier pack.']]
    : [[BadgePercent, `${AFFILIATE_RATE_PCT}% on the first pack`, 'You earn once per person you bring, on the first pack they buy: Swap Live, Translation, Studio or Broadcasting. Their later purchases earn nothing.'], [InfinityIcon, 'Unlimited referrals, for life', 'No cap on how many people you bring, and your link never expires.'], [Gift, `${REFERRAL_DISCOUNT_PCT}% off for your referral`, 'With your link or promo code, they pay less for their first pack by Mobile Money. A real selling point for you.'], [ShieldCheck, 'Camera licence: no commission', 'Activating Weechat Camera (10,000 FCFA) earns nothing. Your referral stays attached to you until their first pack.']];
  const steps = fr
    ? ['Créez votre compte, avec Google ou par e-mail.', 'Envoyez votre dossier : vos réseaux, votre communauté, votre façon de promouvoir.', 'Après validation, recevez votre lien personnel et votre code promo.', 'Partagez. À chaque premier pack acheté, votre gain s’ajoute à votre solde.']
    : ['Create your account, with Google or by email.', 'Send your application: your networks, your community, how you promote.', 'Once approved, get your personal link and promo code.', 'Share. Each first pack bought adds your earnings to your balance.'];

  return <div className="dl">
    <div>
      <span className="dl-tag">{fr ? 'Programme d’affiliation' : 'Affiliate programme'}</span>
      <h1>{fr ? 'Recommandez Weechat,' : 'Recommend Weechat,'} <span>{fr ? `gagnez ${AFFILIATE_RATE_PCT} %` : `earn ${AFFILIATE_RATE_PCT}%`}</span></h1>
      <p className="dl-lead">{fr ? `Touchez ${AFFILIATE_RATE_PCT} % du premier pack de chaque personne que vous amenez. Filleuls illimités, retrait dès ${fcfa(MIN_PAYOUT_XOF)}. Visez ${fcfa(TARGET)} par mois et plus.` : `Get ${AFFILIATE_RATE_PCT}% of the first pack of every person you bring. Unlimited referrals, withdrawal from ${fcfa(MIN_PAYOUT_XOF, 'en')}. Aim for ${fcfa(TARGET, 'en')} a month and more.`}</p>
      <div className="lp-actions">
        {userId ? <Button size="lg" asChild><a href="#dossier">{fr ? 'Accéder à mon espace affilié' : 'Open my affiliate space'}</a></Button>
          : <><Button size="lg" asChild><Link to="/inscription">{fr ? 'Devenir affilié' : 'Become an affiliate'}</Link></Button><Button size="lg" variant="outline" asChild><Link to="/connexion">{fr ? 'J’ai déjà un compte' : 'I already have an account'}</Link></Button></>}
      </div>
    </div>

    <section><h2>{fr ? 'Pour qui ?' : 'Who is it for?'}</h2>
      <div className="dl-steps">{who.map(([I, t, d]) => { const Icon = I as typeof Users; return <div key={t as string} className="dl-card"><Icon size={22} className="text-primary" /><h3>{t as string}</h3><p>{d as string}</p></div>; })}</div>
    </section>

    <section><h2>{fr ? 'Ce que vous gagnez par filleul' : 'What you earn per referral'}</h2>
      <div className="overflow-x-auto rounded-lg border border-border"><table className="w-full text-sm">
        <thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-3">{fr ? 'Premier pack acheté' : 'First pack bought'}</th><th className="p-3 text-right">{fr ? 'Prix public' : 'Public price'}</th><th className="p-3 text-right">{fr ? `Votre filleul paie (−${REFERRAL_DISCOUNT_PCT} %)` : `Your referral pays (−${REFERRAL_DISCOUNT_PCT}%)`}</th><th className="p-3 text-right">{fr ? 'Vous gagnez' : 'You earn'}</th></tr></thead>
        <tbody>{packs.map(p => <tr key={p.id} className="border-t border-border"><td className="p-3 font-medium">{p.name}</td><td className="p-3 text-right text-muted-foreground">{fcfa(p.price, locale)}</td><td className="p-3 text-right">{fcfa(p.paid, locale)}</td><td className="p-3 text-right font-semibold text-primary">{fcfa(p.gain, locale)}</td></tr>)}</tbody>
      </table></div>
      {starter && <p className="dl-note">{fr ? `Exemple : ${needed} filleuls qui achètent le pack ${starter.name} dans le mois = ${fcfa(needed * starter.gain)}. Montants calculés pour un paiement Mobile Money. Aucun gain n’est garanti : vos revenus dépendent des achats de vos filleuls.` : `Example: ${needed} referrals buying the ${starter.name} pack in a month = ${fcfa(needed * starter.gain, 'en')}. Amounts computed for a Mobile Money payment. No earnings are guaranteed: your income depends on your referrals’ purchases.`}</p>}
    </section>

    <section><h2>{fr ? 'Les règles, sans surprise' : 'The rules, no surprises'}</h2>
      <div className="dl-steps">{rules.map(([I, t, d]) => { const Icon = I as typeof Users; return <div key={t as string} className="dl-card"><Icon size={22} className="text-primary" /><h3>{t as string}</h3><p>{d as string}</p></div>; })}</div>
    </section>

    <section><h2>{fr ? 'Comment ça marche' : 'How it works'}</h2>
      <ol className="dl-steps">{steps.map((s, i) => <li key={s} className="dl-card"><b>{fr ? `Étape ${i + 1}` : `Step ${i + 1}`}</b><p className="mt-2">{s}</p></li>)}</ol>
      <p className="dl-note">{fr ? `Paiement de vos gains par Mobile Money (Wave, Orange Money, MTN MoMo, Moov Money), USDT ou Wise, sur demande dès ${fcfa(MIN_PAYOUT_XOF)}. Les frais d’envoi sont déduits du montant versé.` : `Your earnings are paid by Mobile Money (Wave, Orange Money, MTN MoMo, Moov Money), USDT or Wise, on request from ${fcfa(MIN_PAYOUT_XOF, 'en')}. Transfer fees are deducted from the amount sent.`}</p>
    </section>

    <section id="dossier"><h2>{fr ? 'Votre espace affilié' : 'Your affiliate space'}</h2>
      {userId === undefined ? <p className="text-muted-foreground">…</p>
        : userId === null ? <div className={card}><p className="text-muted-foreground">{fr ? 'Créez un compte ou connectez-vous pour envoyer votre dossier.' : 'Create an account or sign in to send your application.'}</p><div className="lp-actions"><Button asChild><Link to="/inscription">{fr ? 'Créer mon compte' : 'Create my account'}</Link></Button><Button variant="outline" asChild><Link to="/connexion">{fr ? 'Me connecter' : 'Sign in'}</Link></Button></div></div>
        : <Space fr={fr} noProof={noProof} />}
    </section>
  </div>;
}

type Mine = Awaited<ReturnType<typeof getMyAffiliate>>;

function Space({ fr, noProof }: { fr: boolean; noProof: string }) {
  const load = useServerFn(getMyAffiliate);
  const { data, isLoading, isError } = useQuery({ queryKey: ['affiliate-me'], queryFn: () => load() });
  if (isLoading) return <p className="text-muted-foreground">{fr ? 'Chargement…' : 'Loading…'}</p>;
  if (isError || !data) return <p role="alert" className="text-destructive">{fr ? 'Votre espace affilié est indisponible pour le moment. Réessayez dans un instant.' : 'Your affiliate space is unavailable right now. Try again shortly.'}</p>;
  if (data.status === 'approved') return <Partner fr={fr} data={data} />;
  return <div className="space-y-4">
    {data.status === 'pending' && <p role="status" className={`${card} border-primary/40`}><strong>{fr ? 'Dossier reçu, en attente de validation.' : 'Application received, awaiting review.'}</strong> <span className="text-muted-foreground">{fr ? 'Vous serez prévenu dans votre espace dès qu’il est étudié. Vous pouvez encore le corriger ci-dessous.' : 'You will be notified in your space once it is reviewed. You can still correct it below.'}</span></p>}
    {data.status === 'rejected' && <p role="status" className={`${card} border-destructive/50`}><strong>{fr ? 'Dossier non retenu pour l’instant.' : 'Application not accepted for now.'}</strong> <span className="text-muted-foreground">{data.note || (fr ? 'Complétez vos preuves de communauté puis renvoyez-le.' : 'Add proof of your community and send it again.')}</span></p>}
    <ApplicationForm fr={fr} noProof={noProof} initial={data.status === 'none' ? null : data.form} />
  </div>;
}

function ApplicationForm({ fr, noProof, initial }: { fr: boolean; noProof: string; initial: Extract<Mine, { status: 'pending' | 'rejected' }>['form'] | null }) {
  const send = useServerFn(applyAffiliate); const qc = useQueryClient();
  const [f, setF] = useState({ fullName: initial?.fullName ?? '', country: initial?.country ?? '', whatsapp: initial?.whatsapp ?? '', payoutMethod: (PAYOUT_METHODS as readonly string[]).includes(initial?.payoutMethod ?? '') ? initial!.payoutMethod : 'Wave', payoutAccount: initial?.payoutAccount ?? '', channels: initial?.channels ?? '', strategy: initial?.strategy ?? '' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const m = useMutation({
    mutationFn: () => send({ data: { ...f, payoutMethod: f.payoutMethod as (typeof PAYOUT_METHODS)[number] } }),
    onSuccess: r => { if (r.ok) { toast.success(fr ? 'Dossier envoyé. Nous l’étudions.' : 'Application sent. We are reviewing it.'); qc.invalidateQueries({ queryKey: ['affiliate-me'] }); } else toast.error(fr ? 'Envoi impossible. Réessayez.' : 'Could not send. Try again.'); },
    onError: () => toast.error(fr ? 'Vérifiez les champs : numéro WhatsApp avec indicatif, et au moins une phrase sur vos réseaux et votre stratégie.' : 'Check the fields: WhatsApp number with country code, and at least a sentence about your networks and strategy.'),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); m.mutate(); };
  return <form onSubmit={submit} className={`${card} grid gap-4 sm:grid-cols-2`}>
    <label className="grid gap-1 text-sm"><span>{fr ? 'Nom complet' : 'Full name'}</span><Input required maxLength={80} value={f.fullName} onChange={set('fullName')} /></label>
    <label className="grid gap-1 text-sm"><span>{fr ? 'Pays' : 'Country'}</span><Input required maxLength={60} value={f.country} onChange={set('country')} /></label>
    <label className="grid gap-1 text-sm"><span>{fr ? 'Numéro WhatsApp (avec indicatif)' : 'WhatsApp number (with country code)'}</span><Input required inputMode="tel" placeholder="+225 07 00 00 00 00" maxLength={20} value={f.whatsapp} onChange={set('whatsapp')} /></label>
    <label className="grid gap-1 text-sm"><span>{fr ? 'Moyen de retrait' : 'Withdrawal method'}</span><select className={`${field} h-9`} value={f.payoutMethod} onChange={set('payoutMethod')}>{PAYOUT_METHODS.map(p => <option key={p} value={p}>{p}</option>)}</select></label>
    <label className="grid gap-1 text-sm sm:col-span-2"><span>{fr ? 'Numéro ou adresse pour recevoir vos gains' : 'Number or address to receive your earnings'}</span><Input required maxLength={120} value={f.payoutAccount} onChange={set('payoutAccount')} /></label>
    <label className="grid gap-1 text-sm sm:col-span-2"><span>{fr ? 'Vos réseaux et communautés (liens TikTok, YouTube, Facebook, groupes WhatsApp ou Telegram, nombre d’abonnés)' : 'Your networks and communities (TikTok, YouTube, Facebook links, WhatsApp or Telegram groups, follower counts)'}</span><textarea required minLength={10} maxLength={1000} className={`${field} min-h-24`} value={f.channels} onChange={set('channels')} /></label>
    <label className="grid gap-1 text-sm sm:col-span-2"><span>{fr ? 'Comment comptez-vous faire connaître Weechat ?' : 'How do you plan to promote Weechat?'}</span><textarea required minLength={10} maxLength={1000} className={`${field} min-h-24`} value={f.strategy} onChange={set('strategy')} /></label>
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
      <Button type="submit" size="lg" disabled={m.isPending}>{m.isPending ? '…' : initial ? (fr ? 'Mettre à jour mon dossier' : 'Update my application') : (fr ? 'Envoyer mon dossier' : 'Send my application')}</Button>
      <Button variant="outline" asChild><a href={noProof} target="_blank" rel="noreferrer"><MessageCircle />{fr ? 'Tu n’as pas de preuve ? Contacte-nous sur WhatsApp' : 'No proof? Contact us on WhatsApp'}</a></Button>
    </div>
  </form>;
}

function Partner({ fr, data }: { fr: boolean; data: Extract<Mine, { status: 'approved' }> }) {
  const locale = fr ? 'fr' : 'en'; const ask = useServerFn(requestPayout); const qc = useQueryClient();
  const link = referralLink(data.code); const s = data.stats;
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success(fr ? 'Copié.' : 'Copied.'); } catch { toast.error(fr ? 'Copie impossible. Sélectionnez le texte.' : 'Could not copy. Select the text.'); } };
  const share = `https://wa.me/?text=${encodeURIComponent(fr ? `Change d’apparence en plein appel vidéo avec Weechat. ${REFERRAL_DISCOUNT_PCT} % de réduction sur ton premier pack avec mon lien : ${link}` : `Change your appearance on live video calls with Weechat. ${REFERRAL_DISCOUNT_PCT}% off your first pack with my link: ${link}`)}`;
  const m = useMutation({ mutationFn: () => ask(), onSuccess: r => {
    if (r.ok) { toast.success(fr ? `Demande de retrait de ${fcfa(r.amount)} envoyée.` : `Withdrawal request for ${fcfa(r.amount, 'en')} sent.`); qc.invalidateQueries({ queryKey: ['affiliate-me'] }); }
    else toast.error(r.error === 'open' ? (fr ? 'Une demande est déjà en cours.' : 'A request is already open.') : r.error === 'minimum' ? (fr ? `Retrait possible dès ${fcfa(MIN_PAYOUT_XOF)}.` : `Withdrawal available from ${fcfa(MIN_PAYOUT_XOF, 'en')}.`) : (fr ? 'Demande refusée. Réessayez.' : 'Request refused. Try again.'));
  }, onError: () => toast.error(fr ? 'Demande non envoyée. Réessayez.' : 'Request not sent. Try again.') });
  const kpis = [[fr ? 'Filleuls inscrits' : 'Referrals signed up', String(s.referrals)], [fr ? 'Premiers packs achetés' : 'First packs bought', String(s.buyers)], [fr ? 'Gains cumulés' : 'Total earned', fcfa(s.earned, locale)], [fr ? 'Solde disponible' : 'Available balance', fcfa(s.available, locale)]] as const;
  const label = { requested: fr ? 'En cours' : 'In progress', paid: fr ? 'Payé' : 'Paid', rejected: fr ? 'Refusé' : 'Refused' } as const;
  return <div className="space-y-4">
    <div className={`${card} space-y-3 border-primary/40`}>
      <p className="flex items-center gap-2 font-semibold text-primary"><Check size={18} />{fr ? 'Dossier validé : vous êtes affilié Weechat.' : 'Approved: you are a Weechat affiliate.'}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><Input readOnly value={link} aria-label={fr ? 'Votre lien personnel' : 'Your personal link'} onFocus={e => e.target.select()} /><Button variant="outline" onClick={() => copy(link)}><Copy />{fr ? 'Copier le lien' : 'Copy link'}</Button></div>
      <div className="flex flex-wrap items-center gap-3"><span className="text-sm text-muted-foreground">{fr ? 'Code promo :' : 'Promo code:'}</span><strong className="rounded-md bg-secondary px-3 py-1 text-lg tracking-widest text-secondary-foreground">{data.code}</strong><Button size="sm" variant="ghost" onClick={() => copy(data.code)}><Copy />{fr ? 'Copier' : 'Copy'}</Button><Button size="sm" asChild><a href={share} target="_blank" rel="noreferrer"><MessageCircle />{fr ? 'Partager sur WhatsApp' : 'Share on WhatsApp'}</a></Button></div>
      <p className="text-sm text-muted-foreground">{fr ? `Votre filleul obtient ${REFERRAL_DISCOUNT_PCT} % sur son premier pack en arrivant par votre lien, ou en saisissant votre code sur la page de recharge.` : `Your referral gets ${REFERRAL_DISCOUNT_PCT}% off their first pack by arriving through your link, or by entering your code on the top-up page.`}</p>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map(([l, v]) => <div key={l} className={card}><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-xl font-semibold">{v}</p></div>)}</div>
    <div className={`${card} flex flex-wrap items-center justify-between gap-3`}>
      <div className="min-w-0"><p className="flex items-center gap-2 font-medium"><Wallet size={18} className="text-primary" />{fr ? 'Retirer mes gains' : 'Withdraw my earnings'}</p><p className="text-sm text-muted-foreground">{s.pending > 0 ? (fr ? `Demande de ${fcfa(s.pending)} en cours de traitement.` : `Request for ${fcfa(s.pending, 'en')} being processed.`) : (fr ? `Vers ${data.form.payoutMethod} · ${data.form.payoutAccount}. Possible dès ${fcfa(MIN_PAYOUT_XOF)}, frais d’envoi déduits.` : `To ${data.form.payoutMethod} · ${data.form.payoutAccount}. Available from ${fcfa(MIN_PAYOUT_XOF, 'en')}, transfer fees deducted.`)}</p></div>
      <Button disabled={m.isPending || s.pending > 0 || s.available < MIN_PAYOUT_XOF} onClick={() => m.mutate()}>{fr ? 'Demander le retrait' : 'Request withdrawal'}</Button>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={card}><h3 className="mb-2 font-medium">{fr ? 'Mes commissions' : 'My commissions'}</h3>{data.commissions.length ? <ul className="divide-y divide-border text-sm">{data.commissions.map(c => <li key={c.id} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{packName(c.item_id)} · <span className="text-muted-foreground">{new Date(c.created_at).toLocaleDateString(locale)}</span></span><strong className="shrink-0 text-primary">+{fcfa(c.commission_xof, locale)}</strong></li>)}</ul> : <p className="text-sm text-muted-foreground">{fr ? 'Aucune commission pour le moment. Partagez votre lien.' : 'No commission yet. Share your link.'}</p>}</div>
      <div className={card}><h3 className="mb-2 font-medium">{fr ? 'Mes retraits' : 'My withdrawals'}</h3>{data.payouts.length ? <ul className="divide-y divide-border text-sm">{data.payouts.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{fcfa(p.amount_xof, locale)} · <span className="text-muted-foreground">{new Date(p.created_at).toLocaleDateString(locale)}</span></span><span className="shrink-0">{label[p.status as keyof typeof label] ?? p.status}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">{fr ? 'Aucun retrait demandé.' : 'No withdrawal requested.'}</p>}</div>
    </div>
  </div>;
}

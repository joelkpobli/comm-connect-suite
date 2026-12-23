import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowRight, Check, Copy, Facebook, Linkedin, Lock, MessageCircle, Send, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { applyAffiliate, getMyAffiliate, requestPayout } from '@/lib/weechat/affiliate.functions';
import { AFFILIATE_RATE_PCT, MIN_PAYOUT_XOF, PAYOUT_METHODS, REFERRAL_DISCOUNT_PCT, USDT_NETWORKS, clearAffiliateIntent, fcfa, parsePayout, payoutKind, referralLink, type PayoutMethod } from '@/lib/weechat/affiliate';
import { WHATSAPP_NUMBER } from '@/lib/weechat/contact';
import { packName } from './affiliate-page';
import { useDemo } from './provider';

const card = 'rounded-lg border border-border bg-card p-5';
const field = 'w-full rounded-md border border-input bg-background p-2 text-sm';
const COUNTRIES = ['Bénin', 'Burkina Faso', 'Cameroun', 'Congo', 'Côte d’Ivoire', 'Gabon', 'Ghana', 'Guinée', 'Mali', 'Niger', 'Nigeria', 'RD Congo', 'Sénégal', 'Tchad', 'Togo', 'France', 'Belgique', 'Canada'];
const support = (text: string) => `https://wa.me/${WHATSAPP_NUMBER.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;

type Mine = Awaited<ReturnType<typeof getMyAffiliate>>;
type Filed = Extract<Mine, { status: 'pending' | 'rejected' | 'approved' }>['form'];

/** The member's own affiliate space, inside the dashboard: application first, then link, code, earnings and withdrawals. */
export function AffiliateSpace() {
  const { locale } = useDemo(); const fr = locale !== 'en';
  const load = useServerFn(getMyAffiliate);
  useEffect(() => { clearAffiliateIntent(); }, []);
  const { data, isLoading, isError } = useQuery({ queryKey: ['affiliate-me'], queryFn: () => load() });
  return <div className="space-y-6">
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold sm:text-3xl">{fr ? 'Espace affilié' : 'Affiliate space'}</h1>
      <p className="max-w-2xl text-sm text-muted-foreground">{fr ? `Gagnez ${AFFILIATE_RATE_PCT} % du premier pack de chaque personne que vous amenez. Votre dossier, votre lien, vos gains et vos retraits sont réunis ici.` : `Earn ${AFFILIATE_RATE_PCT}% of the first pack of every person you bring. Your application, link, earnings and withdrawals are gathered here.`}</p>
      <Link to="/affiliation" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline">{fr ? 'Voir les règles et les gains par pack' : 'See the rules and earnings per pack'}<ArrowRight size={14} /></Link>
    </header>
    {isLoading ? <p className="text-muted-foreground">{fr ? 'Chargement…' : 'Loading…'}</p>
      : isError || !data ? <p role="alert" className="text-destructive">{fr ? 'Votre espace affilié est indisponible pour le moment. Réessayez dans un instant.' : 'Your affiliate space is unavailable right now. Try again shortly.'}</p>
      : data.status === 'approved' ? <Partner fr={fr} data={data} />
      : <div className="space-y-4">
        {data.status === 'none' && <p className={card}><strong>{fr ? 'Envoyez votre dossier pour devenir affilié.' : 'Send your application to become an affiliate.'}</strong> <span className="text-muted-foreground">{fr ? 'Notre équipe l’étudie, puis votre lien personnel et votre code promo apparaissent ici.' : 'Our team reviews it, then your personal link and promo code appear here.'}</span></p>}
        {data.status === 'pending' && <p role="status" className={`${card} border-primary/40`}><strong>{fr ? 'Dossier reçu, en attente de validation.' : 'Application received, awaiting review.'}</strong> <span className="text-muted-foreground">{fr ? 'Vous serez prévenu ici dès qu’il est étudié. Vous pouvez encore le corriger ci-dessous.' : 'You will be notified here once it is reviewed. You can still correct it below.'}</span></p>}
        {data.status === 'rejected' && <p role="status" className={`${card} border-destructive/50`}><strong>{fr ? 'Dossier non retenu pour l’instant.' : 'Application not accepted for now.'}</strong> <span className="text-muted-foreground">{data.note || (fr ? 'Complétez vos preuves de communauté puis renvoyez-le.' : 'Add proof of your community and send it again.')}</span></p>}
        <ApplicationForm fr={fr} initial={data.status === 'none' ? null : data.form} />
      </div>}
  </div>;
}

function Field({ label, wide, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={`grid min-w-0 gap-1 text-sm ${wide ? 'sm:col-span-2' : ''}`}><span>{label}</span>{children}</label>;
}

function ApplicationForm({ fr, initial }: { fr: boolean; initial: Filed | null }) {
  const send = useServerFn(applyAffiliate); const qc = useQueryClient();
  const startMethod = (PAYOUT_METHODS as readonly string[]).includes(initial?.payoutMethod ?? '') ? initial!.payoutMethod as PayoutMethod : 'Wave';
  const [f, setF] = useState({ fullName: initial?.fullName ?? '', country: initial?.country ?? '', whatsapp: initial?.whatsapp ?? '', channels: initial?.channels ?? '', strategy: initial?.strategy ?? '' });
  const [method, setMethod] = useState<PayoutMethod>(startMethod);
  const [pay, setPay] = useState<Record<string, string>>(initial?.payout ?? {});
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF(v => ({ ...v, [k]: e.target.value }));
  const p = (k: string) => ({ value: pay[k] ?? '', onChange: (e: { target: { value: string } }) => setPay(v => ({ ...v, [k]: e.target.value })) });
  const kind = payoutKind(method); const network = pay['network'] ?? 'TRC20';
  // Mobile Money is paid in the member's own country unless they say otherwise.
  const details = kind === 'mobile' ? { country: pay['country'] || f.country, phone: pay['phone'] ?? '', holder: pay['holder'] || f.fullName }
    : kind === 'usdt' ? { network, address: pay['address'] ?? '' }
    : { holder: pay['holder'] || f.fullName, email: pay['email'] ?? '', country: pay['country'] || f.country, address: pay['address'] ?? '' };
  const wrong = fr
    ? { mobile: 'Vérifiez votre compte Mobile Money : pays, nom du titulaire et numéro avec l’indicatif (ex. +225…).', usdt: `Adresse USDT invalide pour le réseau ${network}. Vérifiez l’adresse et le réseau choisis.`, wise: 'Vérifiez votre compte Wise : titulaire, e-mail, pays et adresse.' }
    : { mobile: 'Check your Mobile Money account: country, account holder and number with country code (e.g. +225…).', usdt: `Invalid USDT address for the ${network} network. Check the address and the network.`, wise: 'Check your Wise account: holder, email, country and address.' };
  const m = useMutation({
    mutationFn: () => send({ data: { ...f, payoutMethod: method, payout: details } }),
    onSuccess: r => { if (r.ok) { toast.success(fr ? 'Dossier envoyé. Nous l’étudions.' : 'Application sent. We are reviewing it.'); qc.invalidateQueries({ queryKey: ['affiliate-me'] }); } else toast.error(fr ? 'Envoi impossible. Réessayez.' : 'Could not send. Try again.'); },
    onError: () => toast.error(fr ? 'Vérifiez les champs : numéro WhatsApp avec indicatif, et au moins une phrase sur vos réseaux et votre stratégie.' : 'Check the fields: WhatsApp number with country code, and at least a sentence about your networks and strategy.'),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); if (!parsePayout(method, details)) { toast.error(wrong[kind]); return; } m.mutate(); };
  const legend = 'text-base font-semibold sm:col-span-2';
  return <form onSubmit={submit} className={`${card} grid gap-4 sm:grid-cols-2`}>
    <datalist id="affiliate-countries">{COUNTRIES.map(c => <option key={c} value={c} />)}</datalist>
    <h2 className={legend}>{fr ? '1. Vos informations' : '1. About you'}</h2>
    <Field label={fr ? 'Nom complet' : 'Full name'}><Input required maxLength={80} autoComplete="name" value={f.fullName} onChange={set('fullName')} /></Field>
    <Field label={fr ? 'Pays de résidence' : 'Country of residence'}><Input required maxLength={60} list="affiliate-countries" autoComplete="country-name" value={f.country} onChange={set('country')} /></Field>
    <Field label={fr ? 'Numéro WhatsApp (avec indicatif)' : 'WhatsApp number (with country code)'} wide><Input required inputMode="tel" placeholder="+225 07 00 00 00 00" maxLength={20} value={f.whatsapp} onChange={set('whatsapp')} /></Field>

    <h2 className={`${legend} border-t border-border pt-4`}>{fr ? '2. Recevoir vos gains' : '2. Receiving your earnings'}</h2>
    <Field label={fr ? 'Moyen de retrait' : 'Withdrawal method'} wide><select className={`${field} h-9`} value={method} onChange={e => setMethod(e.target.value as PayoutMethod)}>{PAYOUT_METHODS.map(o => <option key={o} value={o}>{o}</option>)}</select></Field>
    {kind === 'mobile' && <>
      <Field label={fr ? `Pays du compte ${method}` : `Country of the ${method} account`}><Input maxLength={60} list="affiliate-countries" placeholder={f.country} {...p('country')} /></Field>
      <Field label={fr ? `Numéro ${method} (avec indicatif)` : `${method} number (with country code)`}><Input required inputMode="tel" placeholder="+225 07 00 00 00 00" maxLength={20} {...p('phone')} /></Field>
      <Field label={fr ? 'Nom du titulaire du compte' : 'Account holder name'} wide><Input maxLength={80} placeholder={f.fullName} {...p('holder')} /></Field>
    </>}
    {kind === 'usdt' && <>
      <Field label={fr ? 'Réseau' : 'Network'}><select className={`${field} h-9`} value={network} onChange={e => setPay(v => ({ ...v, network: e.target.value }))}>{USDT_NETWORKS.map(n => <option key={n} value={n}>{n === 'TRC20' ? 'TRC20 (Tron)' : n === 'BEP20' ? 'BEP20 (BNB Smart Chain)' : 'ERC20 (Ethereum)'}</option>)}</select></Field>
      <Field label={fr ? 'Adresse de votre portefeuille USDT' : 'Your USDT wallet address'}><Input required maxLength={80} spellCheck={false} autoCapitalize="off" className="font-mono" placeholder={network === 'TRC20' ? 'T…' : '0x…'} {...p('address')} /></Field>
      <p className="text-sm text-muted-foreground sm:col-span-2">{fr ? 'Copiez l’adresse depuis votre portefeuille, sur le réseau choisi : un envoi sur une mauvaise adresse ou un mauvais réseau est perdu et ne peut pas être refait.' : 'Copy the address from your wallet, on the chosen network: a transfer to a wrong address or network is lost and cannot be sent again.'}</p>
    </>}
    {kind === 'wise' && <>
      <Field label={fr ? 'Nom du titulaire du compte Wise' : 'Wise account holder name'}><Input maxLength={80} placeholder={f.fullName} {...p('holder')} /></Field>
      <Field label={fr ? 'E-mail du compte Wise' : 'Wise account email'}><Input required type="email" maxLength={120} {...p('email')} /></Field>
      <Field label={fr ? 'Pays' : 'Country'}><Input maxLength={60} list="affiliate-countries" placeholder={f.country} {...p('country')} /></Field>
      <Field label={fr ? 'Adresse complète (rue, ville)' : 'Full address (street, city)'}><Input required maxLength={160} autoComplete="street-address" {...p('address')} /></Field>
    </>}
    <p className="flex items-start gap-2 rounded-md bg-secondary p-3 text-sm text-secondary-foreground sm:col-span-2"><Lock size={16} className="mt-0.5 shrink-0" /><span>{fr ? 'Après validation de votre dossier, ces coordonnées de retrait sont verrouillées. Pour les modifier ensuite, vous devrez nous contacter sur WhatsApp.' : 'Once your application is approved, these withdrawal details are locked. To change them afterwards, you will need to contact us on WhatsApp.'}</span></p>

    <h2 className={`${legend} border-t border-border pt-4`}>{fr ? '3. Votre communauté' : '3. Your community'}</h2>
    <Field wide label={fr ? 'Vos réseaux et communautés (liens TikTok, YouTube, Facebook, groupes WhatsApp ou Telegram, nombre d’abonnés)' : 'Your networks and communities (TikTok, YouTube, Facebook links, WhatsApp or Telegram groups, follower counts)'}><textarea required minLength={10} maxLength={1000} className={`${field} min-h-24`} value={f.channels} onChange={set('channels')} /></Field>
    <Field wide label={fr ? 'Comment comptez-vous faire connaître Weechat ?' : 'How do you plan to promote Weechat?'}><textarea required minLength={10} maxLength={1000} className={`${field} min-h-24`} value={f.strategy} onChange={set('strategy')} /></Field>
    <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
      <Button type="submit" size="lg" disabled={m.isPending}>{m.isPending ? '…' : initial ? (fr ? 'Mettre à jour mon dossier' : 'Update my application') : (fr ? 'Envoyer mon dossier' : 'Send my application')}</Button>
      <Button variant="outline" asChild className="h-auto min-h-9 whitespace-normal py-2 text-left"><a href={support(fr ? 'Bonjour Weechat, je veux rejoindre le programme d’affiliation mais je n’ai pas de preuve de communauté. Voici mon cas : ' : 'Hello Weechat, I want to join the affiliate programme but I have no proof of community. Here is my case: ')} target="_blank" rel="noreferrer"><MessageCircle className="shrink-0" />{fr ? 'Tu n’as pas de preuve ? Contacte-nous sur WhatsApp' : 'No proof? Contact us on WhatsApp'}</a></Button>
    </div>
  </form>;
}

function Partner({ fr, data }: { fr: boolean; data: Extract<Mine, { status: 'approved' }> }) {
  const locale = fr ? 'fr' : 'en'; const ask = useServerFn(requestPayout); const qc = useQueryClient();
  const link = referralLink(data.code); const s = data.stats;
  const copy = async (text: string) => { try { await navigator.clipboard.writeText(text); toast.success(fr ? 'Copié.' : 'Copied.'); } catch { toast.error(fr ? 'Copie impossible. Sélectionnez le texte.' : 'Could not copy. Select the text.'); } };
  const pitch = fr ? `Change d’apparence en plein appel vidéo avec Weechat. ${REFERRAL_DISCOUNT_PCT} % de réduction sur ton premier pack avec mon lien ou mon code ${data.code} :` : `Change your appearance on live video calls with Weechat. ${REFERRAL_DISCOUNT_PCT}% off your first pack with my link or my code ${data.code}:`;
  const url = encodeURIComponent(link);
  const shares = [
    { name: 'WhatsApp', icon: MessageCircle, href: `https://wa.me/?text=${encodeURIComponent(`${pitch} ${link}`)}` },
    { name: 'Facebook', icon: Facebook, href: `https://www.facebook.com/sharer/sharer.php?u=${url}` },
    { name: 'LinkedIn', icon: Linkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${url}` },
    { name: 'Telegram', icon: Send, href: `https://t.me/share/url?url=${url}&text=${encodeURIComponent(pitch)}` },
  ];
  const m = useMutation({ mutationFn: () => ask(), onSuccess: r => {
    if (r.ok) { toast.success(fr ? `Demande de retrait de ${fcfa(r.amount)} envoyée.` : `Withdrawal request for ${fcfa(r.amount, 'en')} sent.`); qc.invalidateQueries({ queryKey: ['affiliate-me'] }); }
    else toast.error(r.error === 'open' ? (fr ? 'Une demande est déjà en cours.' : 'A request is already open.') : r.error === 'minimum' ? (fr ? `Retrait possible dès ${fcfa(MIN_PAYOUT_XOF)}.` : `Withdrawal available from ${fcfa(MIN_PAYOUT_XOF, 'en')}.`) : (fr ? 'Demande refusée. Réessayez.' : 'Request refused. Try again.'));
  }, onError: () => toast.error(fr ? 'Demande non envoyée. Réessayez.' : 'Request not sent. Try again.') });
  const kpis = [[fr ? 'Filleuls inscrits' : 'Referrals signed up', String(s.referrals)], [fr ? 'Premiers packs achetés' : 'First packs bought', String(s.buyers)], [fr ? 'Gains cumulés' : 'Total earned', fcfa(s.earned, locale)], [fr ? 'Solde disponible' : 'Available balance', fcfa(s.available, locale)]] as const;
  const label = { requested: fr ? 'En cours' : 'In progress', paid: fr ? 'Payé' : 'Paid', rejected: fr ? 'Refusé' : 'Refused' } as const;
  return <div className="space-y-4">
    <div className={`${card} space-y-4 border-primary/40`}>
      <p className="flex items-center gap-2 font-semibold text-primary"><Check size={18} className="shrink-0" />{fr ? 'Dossier validé : vous êtes affilié Weechat.' : 'Approved: you are a Weechat affiliate.'}</p>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><Input readOnly value={link} aria-label={fr ? 'Votre lien personnel' : 'Your personal link'} onFocus={e => e.target.select()} /><Button variant="outline" onClick={() => copy(link)}><Copy />{fr ? 'Copier le lien' : 'Copy link'}</Button></div>
      <div className="flex flex-wrap items-center gap-3"><span className="text-sm text-muted-foreground">{fr ? 'Code promo :' : 'Promo code:'}</span><strong className="rounded-md bg-secondary px-3 py-1 text-lg tracking-widest text-secondary-foreground">{data.code}</strong><Button size="sm" variant="ghost" onClick={() => copy(data.code)}><Copy />{fr ? 'Copier le code' : 'Copy code'}</Button></div>
      <div className="space-y-2"><p className="text-sm font-medium">{fr ? 'Partager mon lien' : 'Share my link'}</p>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">{shares.map(sh => <Button key={sh.name} size="sm" variant={sh.name === 'WhatsApp' ? 'default' : 'outline'} asChild><a href={sh.href} target="_blank" rel="noreferrer" aria-label={fr ? `Partager sur ${sh.name}` : `Share on ${sh.name}`}><sh.icon />{sh.name}</a></Button>)}</div></div>
      <p className="text-sm text-muted-foreground">{fr ? `Votre filleul obtient ${REFERRAL_DISCOUNT_PCT} % sur son premier pack en arrivant par votre lien, ou en saisissant votre code sur la page de recharge (paiement Mobile Money).` : `Your referral gets ${REFERRAL_DISCOUNT_PCT}% off their first pack by arriving through your link, or by entering your code on the top-up page (Mobile Money payment).`}</p>
    </div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map(([l, v]) => <div key={l} className={`${card} min-w-0`}><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 break-words text-xl font-semibold">{v}</p></div>)}</div>
    <div className={`${card} space-y-3`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><p className="flex items-center gap-2 font-medium"><Wallet size={18} className="shrink-0 text-primary" />{fr ? 'Retirer mes gains' : 'Withdraw my earnings'}</p><p className="text-sm text-muted-foreground">{s.pending > 0 ? (fr ? `Demande de ${fcfa(s.pending)} en cours de traitement.` : `Request for ${fcfa(s.pending, 'en')} being processed.`) : (fr ? `Possible dès ${fcfa(MIN_PAYOUT_XOF)}, frais d’envoi déduits.` : `Available from ${fcfa(MIN_PAYOUT_XOF, 'en')}, transfer fees deducted.`)}</p></div>
        <Button disabled={m.isPending || s.pending > 0 || s.available < MIN_PAYOUT_XOF} onClick={() => m.mutate()}>{fr ? 'Demander le retrait' : 'Request withdrawal'}</Button>
      </div>
      <div className="grid gap-2 border-t border-border pt-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <p className="min-w-0 text-sm"><span className="flex items-center gap-1.5 text-muted-foreground"><Lock size={14} className="shrink-0" />{fr ? 'Coordonnées de retrait (verrouillées)' : 'Withdrawal details (locked)'}</span><strong className="block break-all">{data.form.payoutMethod} · {data.form.payoutAccount}</strong></p>
        <Button size="sm" variant="outline" asChild><a href={support(fr ? `Bonjour Weechat, je suis affilié (code ${data.code}) et je souhaite modifier mes coordonnées de retrait. Nouvelles coordonnées : ` : `Hello Weechat, I am an affiliate (code ${data.code}) and I would like to change my withdrawal details. New details: `)} target="_blank" rel="noreferrer"><MessageCircle />{fr ? 'Demander une modification' : 'Request a change'}</a></Button>
      </div>
    </div>
    <div className="grid gap-4 lg:grid-cols-2">
      <div className={card}><h2 className="mb-2 font-medium">{fr ? 'Mes commissions' : 'My commissions'}</h2>{data.commissions.length ? <ul className="divide-y divide-border text-sm">{data.commissions.map(c => <li key={c.id} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{packName(c.item_id)} · <span className="text-muted-foreground">{new Date(c.created_at).toLocaleDateString(locale)}</span></span><strong className="shrink-0 text-primary">+{fcfa(c.commission_xof, locale)}</strong></li>)}</ul> : <p className="text-sm text-muted-foreground">{fr ? 'Aucune commission pour le moment. Partagez votre lien.' : 'No commission yet. Share your link.'}</p>}</div>
      <div className={card}><h2 className="mb-2 font-medium">{fr ? 'Mes retraits' : 'My withdrawals'}</h2>{data.payouts.length ? <ul className="divide-y divide-border text-sm">{data.payouts.map(p => <li key={p.id} className="flex justify-between gap-3 py-2"><span className="min-w-0 truncate">{fcfa(p.amount_xof, locale)} · <span className="text-muted-foreground">{new Date(p.created_at).toLocaleDateString(locale)}</span></span><span className="shrink-0">{label[p.status as keyof typeof label] ?? p.status}</span></li>)}</ul> : <p className="text-sm text-muted-foreground">{fr ? 'Aucun retrait demandé.' : 'No withdrawal requested.'}</p>}</div>
    </div>
  </div>;
}

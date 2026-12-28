import { PlanCompare } from './pricing-extras';
import { ReferralBox } from './referral-box';
import { OfferSelector } from './offer-selector';
import { CameraDemos } from './camera-demos';
import { CameraBenefits } from './camera-benefits';
import { studioPlans, withStudioBonuses } from '@/lib/weechat/studio-hours';
import { streamStatus } from './stream-offers';
import { CAMERA_SWAP_GIFT_MINUTES, VOICE_TRIAL_SECONDS } from '@/lib/weechat/gifts';
import { profileQuery } from '@/lib/weechat/profile-query';
import { getCameraGift } from '@/lib/weechat/gifts.functions';
import { WhatsappField, whatsappWhy } from './whatsapp-contact';
import { useEffect, useState } from 'react';
import { useQuery, useQueryClient, useSuspenseQuery } from '@tanstack/react-query';
import { creditsQuery, audioQuery, validityQuery, studioQuery, streamQuery, fmtExpiry } from '@/lib/weechat/credits-query';
import { Link, useLocation } from '@tanstack/react-router';
import { ArrowRight, AudioLines, Check, Clock, Coins, History, ShieldCheck, CreditCard, Smartphone, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useServerFn } from '@tanstack/react-start';
import { startCheckout, getCameraLicense, recheckMyCheckouts } from '@/lib/weechat/payments.functions';
import { cameraLicense, landingCopy } from '@/lib/weechat/landing-copy';
import { PageTitle } from './shared';
import { useDemo } from './provider';
import { formatCredits } from '@/lib/weechat/demo-data';
import { swapPlans, audioPlans, type Currency, type Plan } from '@/lib/weechat/landing-copy';

/** Audio minutes come from the separate audio-time ledger (stored in seconds). */
const fmtAudio = (sec: number | undefined) => sec === undefined ? '…' : sec % 60 ? `${Math.floor(sec / 60)} min ${sec % 60} s` : `${sec / 60} min`;

const sym = (c: Currency) => (c === 'XOF' ? 'FCFA' : c === 'EUR' ? '€' : '$');

/** Two separate balances (points + audio minutes) for the member header. */
export function BalanceChips() {
  const { locale } = useDemo();
  const { data } = useQuery(creditsQuery); const { data: audio } = useQuery(audioQuery);
  const en = locale === 'en';
  return <div className="balance-chips" aria-label={en ? 'Your balances' : 'Vos soldes'}>
    <Link to="/credits" className="balance-chip" title={en ? 'Points' : 'Points'}><Coins size={15} /><strong>{data ? formatCredits(data.totals.balance) : '…'}</strong><span>pts</span></Link>
    <Link to="/credits" hash="audio" className="balance-chip" title={en ? 'Audio translation minutes' : 'Minutes de traduction audio'}><AudioLines size={15} /><strong>{fmtAudio(audio)}</strong></Link>
  </div>;
}

export function CreditsPage({ embedded = false }: { embedded?: boolean } = {}) {
  const { locale } = useDemo();
  const en = locale === 'en';
  const { data: real } = useSuspenseQuery(creditsQuery); const { data: audio } = useQuery(audioQuery); const { data: v } = useQuery(validityQuery);
  const [cur, setCur] = useState<Currency>('XOF');
  const [kind, setKind] = useState<'swap' | 'audio' | 'studio' | 'camera'>('swap');
  const hash = useLocation({ select: location => location.hash });
  useEffect(() => { if (hash === 'camera') setKind('camera'); if (hash === 'diffusion' || hash === 'studio') setKind('studio'); if (hash === 'audio') setKind('audio'); }, [hash]);
  const { data: studio } = useQuery(studioQuery); const { data: pass } = useQuery(streamQuery);
  const checkout = useServerFn(startCheckout);
  const recheck = useServerFn(recheckMyCheckouts); const qc = useQueryClient();
  useEffect(() => { void recheck().then(r => { if (r.completed) void qc.invalidateQueries(); }).catch(() => {}); }, [recheck, qc]);
  const { data: hasLicense } = useQuery({ queryKey: ['camera-license'], queryFn: () => getCameraLicense() });
  const { data: profile } = useQuery(profileQuery);
  const { data: gift } = useQuery({ queryKey: ['camera-gift'], queryFn: () => getCameraGift() });
  const giftMinutes = gift?.minutes ?? CAMERA_SWAP_GIFT_MINUTES;
  const needsCamera = kind === 'studio' && !hasLicense;
  const [busy, setBusy] = useState<string | null>(null);
  const [payError, setPayError] = useState(false);
  const [method, setMethod] = useState<'mobile' | 'card'>('mobile');
  useEffect(() => {
    const resetCheckout = () => { setBusy(null); setPayError(false); };
    window.addEventListener('pageshow', resetCheckout);
    return () => window.removeEventListener('pageshow', resetCheckout);
  }, []);
  const pay = async (itemId: string) => {
    setBusy(itemId); setPayError(false);
    try { const r = await checkout({ data: { itemId, method } }); if (r.ok) { window.location.href = r.url; return; } setPayError(true); }
    catch { setPayError(true); }
    setBusy(null);
  };
  const c = landingCopy(locale);
  const buy = (p: Plan) => <Button size="lg" className="w-full text-base font-semibold" variant={p.popular ? 'default' : 'outline'} disabled={busy !== null || needsCamera} onClick={() => pay(p.id)}>{busy === p.id ? '…' : (needsCamera ? (en ? 'Activate your camera licence first' : 'Activez d’abord votre licence caméra') : (en ? 'Continue to payment' : 'Continuer vers le paiement'))}</Button>;
  const list = kind === 'swap' ? withStudioBonuses(swapPlans, studio?.enabled === true) : kind === 'audio' ? audioPlans : kind === 'studio' ? studioPlans : [];

  return <>
    {!embedded && <>
    <PageTitle title={en ? 'Balances and top-ups' : 'Soldes et recharges'} subtitle={en ? 'Choose only what you need. One-time purchases, no automatic renewal.' : 'Choisissez selon vos besoins. Achats ponctuels, sans renouvellement automatique.'} action={<Button asChild variant="outline"><Link to="/historique"><History />{en ? 'History' : 'Historique'}</Link></Button>} />
    <div className="dual-balance">
      <div className="credits-balance"><div className="flex items-center gap-4"><span className="credits-coin"><Coins size={26} /></span><div><span>{en ? 'Points · Swap Live and creations' : 'Points · Swap Live et créations'}</span><strong>{formatCredits(real.totals.balance)} <small>pts</small></strong><small className="block text-xs text-muted-foreground">{fmtExpiry(v?.credits, en)}</small></div></div><span className="demo-badge"><span />{en ? 'Real balance' : 'Solde réel'}</span></div>
      <div className="credits-balance"><div className="flex items-center gap-4"><span className="credits-coin"><AudioLines size={26} /></span><div><span>{en ? 'Audio translation minutes' : 'Minutes audio'}</span><strong>{fmtAudio(audio)}</strong><small className="block text-xs text-muted-foreground">{fmtExpiry(v?.audio, en)}</small></div></div><span className="demo-badge"><span />{en ? 'Real balance' : 'Solde réel'}</span></div>
      {studio?.enabled && <div className="credits-balance"><div><span>{en ? 'Weechat Streaming · loop broadcast' : 'Weechat Streaming · diffusion en boucle'}</span><strong>{Math.floor(studio.seconds / 3600)} h {Math.floor(studio.seconds % 3600 / 60)} min</strong><small>{fmtExpiry(studio.expiresAt, en)}</small></div></div>}
    </div>
    </>}
    <div className="recharge-toolbar">
      <div className="offer-categories" role="group" aria-label={en ? 'Service' : 'Service'}>
        {(['swap', 'audio', 'studio', 'camera'] as const).map(k => <Button variant="ghost" key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setPayError(false); }}>{k === 'swap' ? (en ? 'Points' : 'Points') : k === 'audio' ? 'Audio' : k === 'studio' ? 'Weechat Streaming' : 'Weechat Camera'}</Button>)}
      </div>
      <div className="offer-currencies" role="group" aria-label={en ? 'Currency' : 'Devise'}>{(['XOF', 'EUR', 'USD'] as const).map(k => <Button size="sm" variant="ghost" key={k} aria-pressed={cur === k} onClick={() => setCur(k)}>{k === 'XOF' ? 'FCFA' : k}</Button>)}</div>
    </div>
    <div className="offer-currencies pay-methods" role="radiogroup" aria-label={en ? 'Payment method' : 'Moyen de paiement'}>
      <Button size="sm" variant="ghost" role="radio" aria-checked={method === 'mobile'} aria-pressed={method === 'mobile'} onClick={() => { setMethod('mobile'); setCur('XOF'); setPayError(false); }}><Smartphone size={15} />Mobile Money</Button>
      <Button size="sm" variant="ghost" role="radio" aria-checked={method === 'card'} aria-pressed={method === 'card'} onClick={() => { setMethod('card'); setPayError(false); }}><CreditCard size={15} />{en ? 'Bank card' : 'Carte bancaire'}</Button>
    </div>
    {kind === 'audio' && <p className="offer-note">{en ? `Used by live translation and voice messages. Voice message: free ${VOICE_TRIAL_SECONDS}-second trial before buying.` : `Utilisé par la traduction en direct et les messages vocaux. Message Vocal : essai gratuit de ${VOICE_TRIAL_SECONDS} secondes avant d’acheter.`}</p>}
    {kind === 'studio' && <p className="offer-note">{en ? 'One pass for your lives (camera, screen, recorded video) and the loop broadcast in calls.' : 'Un seul pass pour vos lives (caméra, écran, vidéo enregistrée) et la diffusion en boucle dans vos appels.'}{pass?.ready && <span className="stream-state">{streamStatus(pass, locale).map(s => <span key={s.key} data-active={s.active}>{s.name} : {s.text}</span>)}</span>}</p>}
    {kind !== 'camera' && <OfferSelector key={kind} plans={list} currency={cur} locale={locale} action={buy} />}
    {kind !== 'camera' && <ReferralBox en={en} />}
    {payError && <p role="alert" className="mt-3 text-sm text-destructive">{en ? 'Payment could not start. Please try again.' : 'Le paiement n’a pas pu démarrer. Réessayez.'}</p>}
    {kind === 'camera' && <div className="space-y-6"><CameraDemos fr={!en} /><div className="lp-prices one camera-offer"><article className="lp-camcard">
      <header><h3>{c.camTitle}</h3><span className="lp-badge">{c.camSub}</span></header>
      <strong>{cameraLicense.price[cur]}<small>{sym(cur)}</small></strong>
      <p className="offer-note">{en ? `${giftMinutes} minutes of Swap Live included on activation.` : `${giftMinutes} minutes de Swap Live offertes à l’activation.`}</p>
      <CameraBenefits fr={!en} studioEnabled={studio?.enabled === true} giftMinutes={giftMinutes} />
      <p className="my-4 text-sm leading-relaxed text-muted-foreground">{en ? 'Your licence and included benefits are activated automatically after payment confirmation. Mobile Money operator fees may be added on the payment page.' : 'Votre licence et les avantages inclus sont activés automatiquement après confirmation du paiement. Des frais de l’opérateur Mobile Money peuvent s’ajouter sur la page de paiement.'}</p>
      {!hasLicense && profile && <div className="mb-4 grid min-w-0 gap-2 rounded-lg border border-border p-4"><h4 className="font-semibold">{en ? 'Would you like help setting up? Leave your WhatsApp' : 'Envie d’être accompagné ? Laissez votre WhatsApp'}</h4><p className="text-sm leading-relaxed text-muted-foreground">{whatsappWhy(en)}</p><WhatsappField en={en} current={profile.whatsapp_number} /></div>}
      {hasLicense ? <span className="demo-badge"><span />{en ? 'Lifetime licence active' : 'Licence active à vie'}</span> : <Button size="lg" className="h-auto w-full whitespace-normal text-center text-base font-semibold" disabled={busy !== null} onClick={() => pay('camera-license')}>{busy === 'camera-license' ? '…' : (en ? 'Activate Weechat Camera' : 'Activer la caméra Weechat')}</Button>}
    </article></div></div>}
    {kind === 'swap' && <PlanCompare locale={locale} cur={cur} studioEnabled={studio?.enabled === true} />}
    <div className="credits-footnote"><ShieldCheck size={18} /><p>{method === 'mobile' ? (en ? 'Mobile Money in 20+ African countries: Wave, Orange Money, MTN MoMo, Moov Money and more. Charged in FCFA.' : 'Mobile Money dans plus de 20 pays d’Afrique : Wave, Orange Money, MTN MoMo, Moov Money et autres. Montant débité en FCFA.') : (en ? 'Secure payment by Visa, Mastercard, Apple Pay or Google Pay.' : 'Paiement sécurisé par Visa, Mastercard, Apple Pay ou Google Pay.')}<span>{en ? 'Your balance is credited automatically after confirmation. ' : 'Votre solde est crédité automatiquement après confirmation.'}</span></p></div>

  </>;
}

import { OfferSelector } from './offer-selector';
import { useQuery } from '@tanstack/react-query';
import { getStudioAvailability } from '@/lib/weechat/studio-hours.functions';
import { studioPlans, withStudioBonuses } from '@/lib/weechat/studio-hours';
import { CameraBenefits } from './camera-benefits';
import avatars from '@/lib/weechat/library-avatars.json';
import { VirtualNumbersOffer } from './virtual-numbers-offer';
import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Check, ChevronDown, Fingerprint, Lock, ShieldCheck, Trash2, EyeOff, MessageCircle, Video, Image as ImageIcon, Languages, Camera, Zap, Headphones, Coins, CalendarClock, Gift, Mic, Play, type LucideIcon } from 'lucide-react';
import 'flag-icons/css/flag-icons.min.css';
import { PaymentLogo } from './payment-logos';
import { Button } from '@/components/ui/button';
import { useDemo } from './provider';
import { landingCopy, landingFaces, swapPlans, audioPlans, momoCountries, momoOperators, classifyLine, cameraLicense, type LineKind, type Currency, type Plan } from '@/lib/weechat/landing-copy';
import { whatsappLink } from '@/lib/weechat/contact';
import { CameraNotaBene, PlanCompare } from './pricing-extras';
import { SwapDemo, TranslateDemo, StreamDemo } from './live-demos';

import heroPortrait from '@/assets/hero-portrait.jpg';
import personaF1 from '@/assets/faces/face1.webp';
import personaF2 from '@/assets/faces/face2.webp';
import personaM1 from '@/assets/faces/face3.webp';

// Official-style platform marks (simplified inline SVG, brand colors).
const platformLogos: { name: string; svg: React.ReactNode }[] = [
  { name: 'WhatsApp', svg: <svg viewBox="0 0 24 24" width="18" height="18" fill="#25D366"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm5.3 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.5.5c-.2.2-.3.4-.1.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.9 1.8.3.2.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.6.4 0 .1 0 .7-.2 1.3Z"/></svg> },
  { name: 'Zoom', svg: <svg viewBox="0 0 24 24" width="18" height="18" fill="#2D8CFF"><path d="M4 6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1.2l4.4 3a.8.8 0 0 0 1.3-.6V6.8a.8.8 0 0 0-1.3-.6L15 9.2V8a2 2 0 0 0-2-2H4Z"/></svg> },
  { name: 'Teams', svg: <svg viewBox="0 0 24 24" width="18" height="18" fill="#6264A7"><rect x="2" y="7" width="11" height="11" rx="2"/><path d="M13 10h6a2 2 0 0 1 2 2v3a3 3 0 0 1-3 3h-5v-8Z" opacity=".7"/><circle cx="7.5" cy="10" r="1.6" fill="#fff"/><path d="M4.6 16.5c.4-2 1.5-3 2.9-3s2.5 1 2.9 3" stroke="#fff" strokeWidth="1.4" fill="none"/></svg> },
  { name: 'Google Meet', svg: <svg viewBox="0 0 24 24" width="18" height="18"><rect x="2" y="6" width="13" height="12" rx="2.5" fill="#00897B"/><path d="M15 10.5 21 7v10l-6-3.5v-3Z" fill="#F9AB00"/></svg> },
  { name: 'Messenger', svg: <svg viewBox="0 0 24 24" width="18" height="18"><defs><linearGradient id="msg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#00B2FF"/><stop offset="1" stopColor="#A033FF"/></linearGradient></defs><path fill="url(#msg)" d="M12 2C6.5 2 2 6.1 2 11.2c0 2.9 1.4 5.5 3.7 7.2V22l3.4-1.9c.9.3 1.9.4 2.9.4 5.5 0 10-4.1 10-9.3S17.5 2 12 2Zm5.7 7.4-3 4.8c-.5.8-1.5 1-2.3.5l-2.4-1.8a.6.6 0 0 0-.7 0l-3.2 2.4c-.4.3-.9-.2-.6-.6l3-4.8c.5-.8 1.5-1 2.3-.5l2.4 1.8c.2.2.5.2.7 0l3.2-2.4c.4-.3.9.2.6.6Z"/></svg> },
  { name: 'Instagram', svg: <svg viewBox="0 0 24 24" width="18" height="18"><defs><linearGradient id="ig" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#FEDA75"/><stop offset=".5" stopColor="#D62976"/><stop offset="1" stopColor="#962FBF"/></linearGradient></defs><rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="url(#ig)"/><circle cx="12" cy="12" r="4.2" fill="none" stroke="#fff" strokeWidth="1.8"/><circle cx="17.2" cy="6.8" r="1.3" fill="#fff"/></svg> },
  { name: 'TikTok', svg: <svg viewBox="0 0 24 24" width="18" height="18"><path fill="#25F4EE" d="M16.6 3c.4 2 1.8 3.6 3.9 3.9v3c-1.5 0-2.9-.5-4-1.3v6.6A6.1 6.1 0 1 1 10 9.1v3.2a3 3 0 1 0 3.4 3V3h3.2Z"/><path fill="#FE2C55" d="M17.6 3.8c.5 1.7 1.8 3 3.6 3.3v2.2a7 7 0 0 1-3.9-1.4v7.3a6.4 6.4 0 1 1-6.4-6.4c.3 0 .7 0 1 .1v2.3a4.1 4.1 0 1 0 3.2 4V3.8h2.5Z" opacity=".85"/></svg> },
  { name: 'Telegram', svg: <svg viewBox="0 0 24 24" width="18" height="18" fill="#229ED9"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm4.9 6.9-1.7 8c-.1.6-.5.7-1 .4l-2.6-1.9-1.2 1.2c-.2.2-.3.3-.6.3l.2-2.7 5-4.5c.2-.2 0-.3-.3-.1l-6.2 3.9-2.6-.9c-.6-.2-.6-.6.1-.9l10-3.8c.5-.2.9.1.9.9Z"/></svg> },
  { name: 'Discord', svg: <svg viewBox="0 0 24 24" width="18" height="18" fill="#5865F2"><path d="M19.3 5.4A16 16 0 0 0 15.4 4l-.5 1a14 14 0 0 0-5.8 0L8.6 4a16 16 0 0 0-3.9 1.4C2.2 9.3 1.5 13.1 1.8 16.8A16 16 0 0 0 6.7 20l1-1.7a10 10 0 0 1-1.6-.8l.4-.3a11.4 11.4 0 0 0 11 0l.4.3c-.5.3-1 .6-1.6.8l1 1.7a16 16 0 0 0 4.9-3.2c.4-4.2-.7-7.9-2.9-11.4ZM8.7 14.6c-1 0-1.7-.9-1.7-2s.7-2 1.7-2 1.8.9 1.7 2c0 1.1-.7 2-1.7 2Zm6.6 0c-1 0-1.7-.9-1.7-2s.7-2 1.7-2 1.8.9 1.7 2c0 1.1-.7 2-1.7 2Z"/></svg> },
];

const featureRoutes = ['/swap-live', '/traduction', '/studio-camera', '/message-vocal'] as const;
const featureIds = ['swap', 'translation', 'studio', 'messages'] as const;
// Section of the guides page that explains each feature step by step.
const featureGuides = ['swap', 'translation', 'guide-diffusion', 'messages'] as const;
const isNew = (id: string) => id === 'studio' || id === 'messages';

/** A still picture until the visitor asks for the demonstration, so nothing heavy loads on its own. */
function DemoOnDemand({ poster, label, children }: { poster: string; label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  if (open) return <>{children}</>;
  return <button type="button" className="lp-poster" onClick={() => setOpen(true)}>
    <img src={poster} alt="" loading="lazy" decoding="async" width={800} height={500} />
    <span><Play size={18} aria-hidden="true" />{label}</span>
  </button>;
}

function VoiceCard({ fr }: { fr: boolean }) {
  return <div className="lp-voice">
    <p><Mic size={18} aria-hidden="true" />{fr ? 'Votre voix' : 'Your voice'}</p>
    <div aria-hidden="true">{[10, 22, 34, 18, 40, 26, 14, 30, 20, 36, 12, 24].map((h, i) => <i key={i} style={{ height: h }} />)}</div>
    <p><ArrowRight size={18} aria-hidden="true" />{fr ? 'Message avec la voix choisie · MP3' : 'Message in the chosen voice · MP3'}</p>
  </div>;
}

const lineIcon: Record<LineKind, LucideIcon> = { live: Video, photo: ImageIcon, translate: Languages, vcam: Camera, languages: Languages, speed: Zap, support: Headphones, points: Coins, validity: CalendarClock };
const opTones: Record<string, string> = {
  'Wave': 'light', 'Orange Money': 'light', 'MTN MoMo': 'mtn',
  'Moov Money': 'dark', 'Airtel Money': 'light',
};

function PlanLines({ plan, locale, c }: { plan: Plan; locale: 'fr' | 'en'; c: ReturnType<typeof landingCopy> }) {
  const lines = (plan.lines[locale] ?? plan.lines.fr ?? []).map(l => ({ l, ...classifyLine(l) }));
  const main = lines.filter(x => !x.bonus && x.kind !== 'validity'); const bonus = lines.filter(x => x.bonus); const valid = lines.find(x => x.kind === 'validity');
  return <>
    <ul>{main.map(({ l, kind }) => { const I = lineIcon[kind]; return <li key={l}><I size={16} />{l}</li>; })}</ul>
    {bonus.length > 0 && <div className="lp-bonus"><span><Gift size={14} />{c.bonusLabel}</span><ul>{bonus.map(({ l, kind }) => { const I = lineIcon[kind]; return <li key={l}><I size={16} />{l.replace(/^Bonus\s*:\s*/i, '')}</li>; })}</ul></div>}
    {valid && <p className="lp-valid"><CalendarClock size={14} />{valid.l}</p>}
  </>;
}

function DiscoveryCard({ plan, cur, locale, c }: { plan: Plan; cur: Currency; locale: 'fr' | 'en'; c: ReturnType<typeof landingCopy> }) {
  const sym = cur === 'XOF' ? 'FCFA' : cur === 'EUR' ? '€' : '$';
  return <article className="lp-discovery">
    <div><span className="lp-badge">{plan.badge}</span><h3>{plan.name}</h3><p className="lp-pts">{new Intl.NumberFormat('fr-FR').format(plan.points ?? 0)} {c.points}</p></div>
    <div className="lp-discovery-lines"><PlanLines plan={plan} locale={locale} c={c} /></div>
    <div className="lp-discovery-cta"><strong>{plan.price[cur]}<small>{sym}</small></strong><Button asChild variant="outline"><Link to="/credits">{c.choose}</Link></Button></div>
  </article>;
}

export function PlanCard({ plan, cur, locale, c, action }: { plan: Plan; cur: Currency; locale: 'fr' | 'en'; c: ReturnType<typeof landingCopy>; action?: React.ReactNode }) {
  const sym = cur === 'XOF' ? 'FCFA' : cur === 'EUR' ? '€' : '$';
  return <article className={plan.popular ? 'popular' : ''}>
    {plan.popular && <span className="lp-pop">{c.popular}</span>}
    <header><h3>{plan.name}</h3>{plan.badge && <span className="lp-badge">{plan.badge}</span>}<span className="lp-validity">{plan.validity} {c.days}</span></header>
    <strong>{plan.price[cur]}<small>{sym}</small></strong>
    {plan.points && <p className="lp-pts">{new Intl.NumberFormat('fr-FR').format(plan.points)} {c.points} · ≈ {Math.round(plan.points / 2 / 60)} min Swap Live</p>}
    <PlanLines plan={plan} locale={locale} c={c} />
    {action ?? <Button asChild variant={plan.popular ? 'default' : 'outline'}><Link to="/credits">{c.choose} {plan.name}</Link></Button>}
  </article>;
}

function HeroFaces({ fallback }: { fallback: string }) {
  const list = [fallback, ...landingFaces.map(f => f.src)];
  const [i, setI] = useState(0);
  useEffect(() => { if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; const t = setInterval(() => setI(v => (v + 1) % list.length), 1600); return () => clearInterval(t); }, [list.length]);
  return <>{list.map((src, n) => <img key={src} className={`lp-hero-photo lp-hero-swap ${n === i ? 'on' : ''}`} src={src} alt="" aria-hidden={n !== i} width={1600} height={1008} loading={n === 0 ? 'eager' : 'lazy'} />)}<span className="lp-hero-live" aria-hidden="true">● LIVE</span></>;
}

export function HomePage() {
  const { locale } = useDemo(); const c = landingCopy(locale);
  const [tab, setTab] = useState(0);
  const [mode, setMode] = useState<'swap' | 'audio' | 'studio' | 'camera'>('swap');
  const { data: studioEnabled } = useQuery({ queryKey: ['studio-availability'], queryFn: () => getStudioAvailability(), staleTime: 60000 });
  const [cur, setCur] = useState<Currency>('XOF');
  const [open, setOpen] = useState<number | null>(0);
  const plans = mode === 'swap' ? withStudioBonuses(swapPlans, studioEnabled === true) : mode === 'audio' ? audioPlans : mode === 'studio' ? studioPlans : [];
  const fr = locale === 'fr';
  const panel = c.panels[tab] ?? c.panels[0]!;
  const id = featureIds[tab] ?? 'swap';
  return <div className="lp">

    <section className="lp-hero">
      <HeroFaces fallback={heroPortrait} />
      <div className="lp-hero-shade" aria-hidden="true" />
      <div className="lp-hero-inner">
        <h1>{c.heroTitle[0]}<br /><span>{c.heroTitle[1]}</span></h1>
        <p>{c.heroText}</p>
        <div className="lp-actions"><Button size="lg" asChild><Link to="/inscription">{c.start} <ArrowRight /></Link></Button><Button size="lg" variant="outline" asChild><a href="#pricing">{c.pricing}</a></Button></div>
        <small className="lp-note"><ShieldCheck size={14} />{c.heroNote}</small>
      </div>
    </section>

    <section className="lp-band">
      <span className="lp-eyebrow">{c.bandEyebrow}</span><h2>{c.bandTitle}</h2>
      <div className="lp-specs">{(c.specs ?? []).map(s => <span key={s}>{s}</span>)}</div>
      <div className="lp-platforms">{(platformLogos ?? []).map(p => <span key={p.name} className="lp-plat">{p.svg}{p.name}</span>)}</div>
    </section>

    <section className="lp-section"><h2>{c.audTitle}</h2>
      <div className="lp-steps">{c.audience.map(([t, d]) => <article key={t}><h3>{t}</h3><p>{d}</p></article>)}</div>
    </section>

    <section id="how" className="lp-section"><h2>{c.howTitle}</h2><p className="lp-lead">{c.howText}</p>
      <div className="lp-steps">{(c.steps ?? []).map(([t, d], n) => <article key={t}><span>0{n + 1}</span><h3>{t}</h3><p>{d}</p></article>)}</div>
    </section>

    <section id="features" className="lp-section"><h2>{c.featTitle}</h2>
      <div className="lp-tabs" role="tablist">{c.tabs.map((t, n) => <button key={t} type="button" role="tab" aria-selected={tab === n} className={tab === n ? 'active' : ''} onClick={() => setTab(n)}>{t}{isNew(featureIds[n] ?? '') && <em className="new-tag">{fr ? 'Nouveau' : 'New'}</em>}</button>)}</div>
      <div id={`feat-${id}`} className="lp-panel" role="tabpanel">
        <div>
          <span className="lp-status">{panel.status}</span><h3>{panel.title}</h3><p>{panel.text}</p>
          <ul>{panel.points.map(p => <li key={p}><Check size={16} />{p}</li>)}</ul>
          <div className="lp-actions">
            <Button asChild><Link to={featureRoutes[tab] ?? '/telecharger'}>{c.ctas[tab]} <ArrowRight /></Link></Button>
            {id === 'messages' && <Button asChild variant="outline"><Link to="/swap-photo">{fr ? 'Photo parlante' : 'Talking photo'}</Link></Button>}
            <Button asChild variant="ghost"><Link to="/telecharger" hash={featureGuides[tab] ?? 'swap'}>{c.guide}</Link></Button>
          </div>
        </div>
        <div className="lp-visual" key={id}>
          {id === 'swap' ? <DemoOnDemand poster={avatars[0]?.url ?? heroPortrait} label={fr ? 'Voir la démo' : 'Watch the demo'}><SwapDemo fr={fr} /></DemoOnDemand>
            : id === 'translation' ? <DemoOnDemand poster={avatars[1]?.url ?? heroPortrait} label={fr ? 'Voir la démo' : 'Watch the demo'}><TranslateDemo fr={fr} /></DemoOnDemand>
            : id === 'studio' ? <DemoOnDemand poster={avatars[2]?.url ?? heroPortrait} label={fr ? 'Voir la démo' : 'Watch the demo'}><StreamDemo fr={fr} kind="replay" /></DemoOnDemand>
            : <VoiceCard fr={fr} />}
        </div>
      </div>
    </section>

    <section id="security" className="lp-section"><span className="lp-eyebrow">{c.secEyebrow}</span><h2>{c.secTitle}</h2>
      <div className="lp-cards">{(c.sec ?? []).map(([t, d], n) => { const I = [Fingerprint, Lock, Trash2, EyeOff][n] ?? Lock; return <article key={t}><I size={22} /><h3>{t}</h3><p>{d}</p></article>; })}</div>
    </section>

    <section id="virtual-numbers" className="lp-section">
      <span className="lp-eyebrow">{locale === 'en' ? 'Virtual numbers' : 'Numéros virtuels'}</span><h2>{locale === 'en' ? 'A number from another country, without a SIM' : 'Un numéro d’un autre pays, sans carte SIM'}</h2>
      <VirtualNumbersOffer />
    </section>

    <section id="pricing" className="lp-section">
      <span className="lp-eyebrow">{c.priceEyebrow}</span><h2>{c.priceTitle}</h2><p className="lp-lead">{c.priceText}</p>
      <div className="recharge-toolbar">
        <div className="offer-categories" role="group" aria-label={locale === 'fr' ? 'Service' : 'Service'}>
          {([['swap', fr ? 'Points' : 'Points'], ['audio', 'Audio'], ...(studioEnabled ? [['studio', fr ? 'Studio Caméra' : 'Camera Studio']] : []), ['camera', 'Weechat Camera']] as [typeof mode, string][]).map(([k, label]) => <Button variant="ghost" key={k} aria-pressed={mode === k} onClick={() => setMode(k)}>{label}</Button>)}
        </div>
        <div className="offer-currencies" role="group" aria-label={locale === 'fr' ? 'Devise' : 'Currency'}>{(['XOF', 'EUR', 'USD'] as const).map(k => <Button size="sm" variant="ghost" key={k} aria-pressed={cur === k} onClick={() => setCur(k)}>{k === 'XOF' ? 'FCFA' : k}</Button>)}</div>
      </div>
      {mode === 'camera' ? <div className="lp-prices one camera-offer"><article className="lp-camcard">
        <header><h3>{c.camTitle}</h3><span className="lp-badge">{c.camSub}</span></header>
        <strong>{cameraLicense.price[cur]}<small>{cur === 'XOF' ? 'FCFA' : cur === 'EUR' ? '€' : '$'}</small></strong>
        <CameraBenefits fr={fr} studioEnabled={studioEnabled === true} />
        <Button asChild size="lg"><Link to="/credits" hash="camera">{fr ? 'Activer la caméra Weechat' : 'Activate Weechat Camera'}</Link></Button>
      </article></div> : <OfferSelector key={mode} plans={plans} currency={cur} locale={locale} />}
      {mode === 'swap' && <PlanCompare locale={locale} cur={cur} studioEnabled={studioEnabled === true} />}
      {mode === 'swap' && <small className="lp-conso">{c.consumptionNote}</small>}
      {mode === 'studio' && <small className="lp-conso"><Link to="/studio-camera">{fr ? 'Voir les trois fonctions du Studio Caméra' : 'See the three Camera Studio features'}</Link></small>}
      <small className="lp-disclaimer">{c.priceDisclaimer}</small>
    </section>

    <section id="faq" className="lp-section narrow"><h2>{c.faqTitle}</h2>
      <div className="lp-faq">{(c.faq ?? []).map(([q, a], n) => <div key={q} className={open === n ? 'open' : ''}><button aria-expanded={open === n} onClick={() => setOpen(open === n ? null : n)}>{q}<ChevronDown size={18} /></button>{open === n && <p>{a}</p>}</div>)}</div>
    </section>

    <section className="lp-help"><MessageCircle size={26} /><div><h3>{c.helpTitle}</h3><p>{c.helpText}</p></div><Button variant="outline" asChild><a href={whatsappLink(locale)} target="_blank" rel="noreferrer">{c.helpCta}</a></Button></section>

    <section className="lp-final"><h2>{c.finalTitle}</h2><p>{c.finalText}</p><div className="lp-actions"><Button size="lg" asChild><Link to="/inscription">{c.signup}</Link></Button><Button size="lg" variant="outline" asChild><Link to="/connexion">{c.haveAccount}</Link></Button></div></section>
  </div>;
}

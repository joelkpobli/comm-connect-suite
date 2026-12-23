import { useEffect, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BadgePercent, Gift, Infinity as InfinityIcon, MessageCircle, Megaphone, ShieldCheck, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { AFFILIATE_RATE_PCT, AFTER_AUTH_KEY, MIN_PAYOUT_XOF, PRIVATE_AFFILIATE_PATH, REFERRAL_DISCOUNT_PCT, commissionXOF, discountedXOF, fcfa } from '@/lib/weechat/affiliate';
import { audioPlans, swapPlans } from '@/lib/weechat/landing-copy';
import { findItem } from '@/lib/weechat/catalog';
import { useDemo } from './provider';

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
  const who = fr
    ? [[Megaphone, 'Créateurs de contenu', 'TikTok, YouTube, Facebook, Instagram : montrez Weechat à votre audience.'], [Users, 'Utilisateurs de Weechat', 'Vous l’utilisez déjà : recommandez-le à vos contacts et à vos groupes.'], [MessageCircle, 'Animateurs de communautés', 'Groupes WhatsApp et Telegram, formateurs, apporteurs d’affaires.']]
    : [[Megaphone, 'Content creators', 'TikTok, YouTube, Facebook, Instagram: show Weechat to your audience.'], [Users, 'Weechat users', 'You already use it: recommend it to your contacts and groups.'], [MessageCircle, 'Community leaders', 'WhatsApp and Telegram groups, trainers, business introducers.']];
  const rules = fr
    ? [[BadgePercent, `${AFFILIATE_RATE_PCT} % sur le premier pack`, 'Vous gagnez une seule fois par personne amenée, sur le premier pack qu’elle achète : Swap Live, Traduction, Studio ou Diffusion. Ses achats suivants ne rapportent rien.'], [InfinityIcon, 'Filleuls illimités, à vie', 'Aucun plafond sur le nombre de personnes que vous amenez, et votre lien n’expire pas.'], [Gift, `${REFERRAL_DISCOUNT_PCT} % offerts à votre filleul`, 'Avec votre lien ou votre code promo, il paie son premier pack moins cher par Mobile Money. Un vrai argument pour vous.'], [ShieldCheck, 'Licence caméra : pas de commission', 'L’activation de la caméra Weechat (10 000 FCFA) ne rapporte rien. Votre filleul reste rattaché à vous jusqu’à son premier pack.']]
    : [[BadgePercent, `${AFFILIATE_RATE_PCT}% on the first pack`, 'You earn once per person you bring, on the first pack they buy: Swap Live, Translation, Studio or Broadcasting. Their later purchases earn nothing.'], [InfinityIcon, 'Unlimited referrals, for life', 'No cap on how many people you bring, and your link never expires.'], [Gift, `${REFERRAL_DISCOUNT_PCT}% off for your referral`, 'With your link or promo code, they pay less for their first pack by Mobile Money. A real selling point for you.'], [ShieldCheck, 'Camera licence: no commission', 'Activating Weechat Camera (10,000 FCFA) earns nothing. Your referral stays attached to you until their first pack.']];
  const steps = fr
    ? ['Créez votre compte Weechat gratuit, avec Google ou par e-mail. Vous en avez déjà un ? Connectez-vous.', 'Dans votre tableau de bord, ouvrez « Espace affilié » et envoyez votre dossier : vos réseaux, votre communauté, vos coordonnées de retrait.', 'Après validation, votre lien personnel et votre code promo apparaissent dans votre Espace affilié.', 'Partagez sur WhatsApp, Facebook, LinkedIn ou Telegram. À chaque premier pack acheté, votre gain s’ajoute à votre solde.']
    : ['Create your free Weechat account, with Google or by email. Already have one? Sign in.', 'In your dashboard, open “Affiliate space” and send your application: your networks, your community, your withdrawal details.', 'Once approved, your personal link and promo code appear in your Affiliate space.', 'Share on WhatsApp, Facebook, LinkedIn or Telegram. Each first pack bought adds your earnings to your balance.'];
  // The visitor came for the programme: after sign-up or sign-in they land in their affiliate space.
  const remember = () => { try { sessionStorage.setItem(AFTER_AUTH_KEY, PRIVATE_AFFILIATE_PATH); } catch { /* private browsing: they land on the dashboard */ } };
  const actions = userId ? <Button size="lg" asChild><Link to="/tableau-de-bord/affiliation">{fr ? 'Ouvrir mon espace affilié' : 'Open my affiliate space'}</Link></Button>
    : <><Button size="lg" asChild><Link to="/inscription" onClick={remember}>{fr ? 'Devenir affilié' : 'Become an affiliate'}</Link></Button><Button size="lg" variant="outline" asChild><Link to="/connexion" onClick={remember}>{fr ? 'J’ai déjà un compte' : 'I already have an account'}</Link></Button></>;

  return <div className="dl">
    <div>
      <span className="dl-tag">{fr ? 'Programme d’affiliation' : 'Affiliate programme'}</span>
      <h1>{fr ? 'Recommandez Weechat,' : 'Recommend Weechat,'} <span>{fr ? `gagnez ${AFFILIATE_RATE_PCT} %` : `earn ${AFFILIATE_RATE_PCT}%`}</span></h1>
      <p className="dl-lead">{fr ? `Touchez ${AFFILIATE_RATE_PCT} % du premier pack de chaque personne que vous amenez. Filleuls illimités, retrait dès ${fcfa(MIN_PAYOUT_XOF)}. Visez ${fcfa(TARGET)} par mois et plus.` : `Get ${AFFILIATE_RATE_PCT}% of the first pack of every person you bring. Unlimited referrals, withdrawal from ${fcfa(MIN_PAYOUT_XOF, 'en')}. Aim for ${fcfa(TARGET, 'en')} a month and more.`}</p>
      <div className="lp-actions">{actions}</div>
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

    <section><h2>{fr ? 'Prêt à commencer ?' : 'Ready to start?'}</h2>
      <p className="dl-lead">{userId ? (fr ? 'Votre dossier, votre lien, votre code promo, vos gains et vos retraits se trouvent dans votre tableau de bord, rubrique Espace affilié.' : 'Your application, link, promo code, earnings and withdrawals are in your dashboard, under Affiliate space.') : (fr ? 'Le dossier se remplit dans votre compte Weechat. Créez-le gratuitement, ou connectez-vous si vous en avez déjà un : vous arriverez directement dans votre Espace affilié.' : 'The application is filled in from your Weechat account. Create it for free, or sign in if you already have one: you will land straight in your Affiliate space.')}</p>
      <div className="lp-actions">{actions}</div>
    </section>
  </div>;
}

import { useEffect, useState } from 'react';
import { Link, getRouteApi } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Check, MessageCircle, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { saveFeedback } from '@/lib/weechat/feedback.functions';
import { IDEA_TOPICS, TOPIC_LABELS, feedbackWhatsapp, ideaTopic, ratingTopic, starValue, type FeedbackInput, type IdeaTopic } from '@/lib/weechat/feedback';
import { useDemo } from './provider';

const route = getRouteApi('/avis');
const copy = {
  fr: {
    rateTitle: 'Votre avis compte', rateSub: (what: string) => `Quelle note donnez-vous à ${what} ?`, stars: (n: number) => `${n} sur 5`,
    ideaTitle: 'Que devons-nous ajouter ?', ideaSub: 'Choisissez ce que vous aimeriez voir dans les prochaines versions.',
    comment: 'Un mot de plus ? (facultatif)', commentHint: 'Ce qui vous a plu, ce qui doit être amélioré, ce qui vous manque…',
    save: 'Enregistrer mon avis', saving: 'Enregistrement…', whatsapp: 'Envoyer sur WhatsApp',
    signedOut: 'Vous n’êtes pas connecté : envoyez votre avis sur WhatsApp, ou connectez-vous pour l’enregistrer aussi dans votre compte.', signIn: 'Se connecter',
    pick: 'Choisissez d’abord une note.', thanks: 'Merci ! Votre avis est bien enregistré.', also: 'Vous pouvez aussi nous l’envoyer sur WhatsApp pour en discuter avec l’équipe.',
    failed: 'Enregistrement impossible pour le moment. Envoyez-le sur WhatsApp.',
  },
  en: {
    rateTitle: 'Your opinion matters', rateSub: (what: string) => `How would you rate ${what}?`, stars: (n: number) => `${n} out of 5`,
    ideaTitle: 'What should we add?', ideaSub: 'Choose what you would like to see in the next releases.',
    comment: 'Anything to add? (optional)', commentHint: 'What you liked, what should be improved, what you are missing…',
    save: 'Save my opinion', saving: 'Saving…', whatsapp: 'Send on WhatsApp',
    signedOut: 'You are not signed in: send your opinion on WhatsApp, or sign in to also save it to your account.', signIn: 'Sign in',
    pick: 'Choose a rating first.', thanks: 'Thank you! Your opinion has been saved.', also: 'You can also send it on WhatsApp to discuss it with the team.',
    failed: 'Saving is unavailable for now. Send it on WhatsApp.',
  },
} as const;

export function FeedbackPage() {
  const search = route.useSearch();
  const { locale: uiLocale } = useDemo();
  const locale = search.lang === 'en' || search.lang === 'fr' ? search.lang : uiLocale === 'en' ? 'en' : 'fr';
  const c = copy[locale];
  const isIdea = Boolean(search.idee);
  const topic = ratingTopic(search.sujet);
  const [stars, setStars] = useState<number | null>(() => starValue(search.note));
  const [idea, setIdea] = useState<IdeaTopic>(() => ideaTopic(search.idee));
  const [comment, setComment] = useState('');
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  useEffect(() => { supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session))); }, []);
  const save = useServerFn(saveFeedback);
  const { mutate, isPending, data: result, isError } = useMutation({ mutationFn: (input: FeedbackInput) => save({ data: input }) });

  const text = comment.trim();
  const input: FeedbackInput | null = isIdea
    ? { kind: 'idea', topic: idea, locale, ...(text ? { comment: text } : {}) }
    : stars ? { kind: 'rating', topic, rating: stars, locale, ...(text ? { comment: text } : {}) } : null;
  const done = result?.saved === true;
  const failed = isError || result?.saved === false;

  return <section className="mx-auto max-w-xl px-4 py-12">
    <h1 className="text-3xl font-bold">{isIdea ? c.ideaTitle : c.rateTitle}</h1>
    <p className="mt-2 text-lg text-muted-foreground">{isIdea ? c.ideaSub : c.rateSub(TOPIC_LABELS[topic][locale])}</p>
    <div className="mt-8 space-y-5 rounded-xl border border-border bg-card p-6">
      {isIdea
        ? <div role="radiogroup" aria-label={c.ideaTitle} className="grid gap-2">{IDEA_TOPICS.map((t) => <button key={t} type="button" role="radio" aria-checked={idea === t} onClick={() => setIdea(t)} className={`rounded-lg border px-4 py-3 text-left font-medium transition-colors ${idea === t ? 'border-primary bg-primary/10 text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>{TOPIC_LABELS[t][locale]}</button>)}</div>
        : <div role="radiogroup" aria-label={c.rateTitle} className="flex justify-center gap-1 sm:gap-2">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={stars === n} aria-label={c.stars(n)} onClick={() => setStars(n)} className="rounded-md p-2 focus-visible:outline-2 focus-visible:outline-ring"><Star className={`size-9 sm:size-10 ${stars !== null && n <= stars ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground'}`} /></button>)}</div>}
      <label className="block space-y-1"><span className="font-medium">{c.comment}</span>
        <textarea rows={4} maxLength={1000} placeholder={c.commentHint} value={comment} onChange={(e) => setComment(e.target.value)} className="w-full rounded-md border border-input bg-background px-3 py-2 text-base" /></label>
      {done
        ? <p role="status" className="flex items-start gap-2 text-foreground"><Check className="mt-0.5 size-5 shrink-0 text-primary" /><span><strong>{c.thanks}</strong> {c.also}</span></p>
        : signedIn === false ? <p className="text-sm text-muted-foreground">{c.signedOut} <Link to="/connexion" className="underline">{c.signIn}</Link></p> : null}
      {failed ? <p role="alert" className="text-sm text-destructive">{c.failed}</p> : null}
      {!input && !isIdea ? <p className="text-sm text-muted-foreground">{c.pick}</p> : null}
      <div className="flex flex-col gap-3 sm:flex-row">
        {signedIn && !done ? <Button disabled={!input || isPending} onClick={() => { if (input) mutate(input); }}>{isPending ? c.saving : c.save}</Button> : null}
        {input
          ? <Button asChild variant={signedIn && !done ? 'outline' : 'default'}><a href={feedbackWhatsapp(input)} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 size-4" />{c.whatsapp}</a></Button>
          : <Button variant="outline" disabled><MessageCircle className="mr-2 size-4" />{c.whatsapp}</Button>}
      </div>
    </div>
  </section>;
}

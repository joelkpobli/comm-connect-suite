import { useEffect, useRef, useState } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Headset, Send, Ticket, ArrowLeft, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { askAssistant, submitTicket } from '@/lib/weechat/assistant.functions';
import { ASSISTANT_NAME, MAX_QUESTION_CHARS, quickAnswers, type AskInput } from '@/lib/weechat/assistant';
import { whatsappLink } from '@/lib/weechat/contact';
import { useDemo } from './provider';

type Message = { role: 'user' | 'assistant'; text: string };
export function WeechatAssistant() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const path = useRouterState({ select: s => s.location.pathname });
  const [open, setOpen] = useState(false); const [ticket, setTicket] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]); const [question, setQuestion] = useState('');
  const [error, setError] = useState(''); const [escalate, setEscalate] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const ask = useServerFn(askAssistant);
  const activeLocale = useRef(locale); activeLocale.current = locale;
  const mutation = useMutation({ mutationFn: (variables: { data: AskInput }) => ask(variables), retry: false, onSuccess: (r, variables) => {
    if (variables.data.locale !== activeLocale.current) return;
    if (r.status === 'ok') { setMessages(m => [...m, { role: 'assistant' as const, text: r.text }].slice(-20)); setEscalate(r.escalate); }
    else { setError(r.status === 'limit' || r.status === 'busy' ? (fr ? 'Limite de questions atteinte. Les guides et les tickets restent disponibles.' : 'Question limit reached. Guides and tickets are still available.') : (fr ? 'La réponse IA est indisponible. Consultez les guides ou laissez un ticket.' : 'AI answers are unavailable. Read the guides or leave a ticket.')); setEscalate(true); }
  }, onError: () => { setError(fr ? 'Réponse indisponible. Vous pouvez laisser un ticket.' : 'Answer unavailable. You can leave a ticket.'); setEscalate(true); } });
  // Switching the site's language immediately switches the assistant too.
  useEffect(() => { setMessages([]); setError(''); setEscalate(false); }, [locale]);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, error, mutation.isPending]);
  const answers = quickAnswers(locale);
  function send() {
    const text = question.trim(); if (!text || mutation.isPending) return;
    const next: Message[] = [...messages, { role: 'user', text }]; setMessages(next.slice(-20)); setQuestion(''); setError('');
    mutation.mutate({ data: { locale, messages: next.slice(-6).map(({ role, text: t }) => ({ role, text: t.slice(0, 1500) })) } });
  }
  return <Dialog open={open} onOpenChange={setOpen}>
    <DialogTrigger asChild><Button className="wa-float" aria-label={fr ? 'Ouvrir Assistant Weechat' : 'Open Weechat Assistant'}><Headset size={24}/><span>{ASSISTANT_NAME[locale]}</span></Button></DialogTrigger>
    <DialogContent className="flex h-[min(760px,90dvh)] max-w-lg flex-col gap-0 overflow-hidden p-0">
      <DialogHeader className="border-b border-border p-5 pr-12"><DialogTitle className="flex items-center gap-2"><Headset className="size-5 text-primary"/>{ASSISTANT_NAME[locale]}</DialogTitle><DialogDescription>{fr ? 'Guides instantanés · Questions · Équipe Weechat' : 'Instant guides · Questions · Weechat team'}</DialogDescription></DialogHeader>
      {ticket ? <div className="min-h-0 flex-1 overflow-y-auto p-5"><Button variant="ghost" size="sm" onClick={() => setTicket(false)}><ArrowLeft size={16}/>{fr ? 'Retour aux questions' : 'Back to questions'}</Button><TicketForm locale={locale} page={path} messages={messages}/></div> : <>
      <div className="min-h-0 flex-1 overflow-y-auto p-5">
        <p className="mb-4 text-sm text-muted-foreground">{fr ? 'Bienvenue sur Weechat ! Choisissez votre sujet : les réponses ci-dessous sont immédiates, sans appel à l’IA.' : 'Welcome to Weechat! Choose your topic: the answers below are instant, with no AI call.'}</p>
        <Accordion key={locale} type="single" collapsible className="space-y-2">{answers.map(a => {
          const links = a.links ?? (a.link ? [a.link] : []);
          return <AccordionItem key={a.id} value={a.id} className="rounded-xl border border-border px-3">
            <AccordionTrigger className="gap-3 py-3 focus-visible:outline-2 focus-visible:outline-ring">{a.q}</AccordionTrigger>
            <AccordionContent className="pt-1">
              <p className="whitespace-pre-wrap break-words">{a.a}</p>
              {links.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{links.map(link => <Button asChild key={link.label} variant="outline" size="sm">{'to' in link ? <Link to={link.to}>{link.label}</Link> : <a href={link.href} target="_blank" rel="noreferrer">{link.label}</a>}</Button>)}</div>}
            </AccordionContent>
          </AccordionItem>;
        })}</Accordion>
        <div aria-live="polite" className="mt-5 space-y-4">{messages.map((m, i) => {
          return <div key={`${i}-${m.role}`} className={`rounded-xl p-3 text-sm ${m.role === 'user' ? 'ml-6 bg-primary/10' : 'mr-2 border border-border bg-muted/40'}`}><p className="mb-1 text-xs font-semibold text-muted-foreground">{m.role === 'user' ? (fr ? 'Vous' : 'You') : ASSISTANT_NAME[locale]}</p><p className="whitespace-pre-wrap break-words">{m.text}</p></div>;
        })}{mutation.isPending && <p role="status" className="text-sm text-muted-foreground">{fr ? 'Je prépare votre réponse…' : 'Preparing your answer…'}</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{escalate && <Button variant="outline" onClick={() => setTicket(true)}><Ticket size={16}/>{fr ? 'Laisser un ticket à l’équipe' : 'Leave a ticket for the team'}</Button>}<div ref={end}/></div>
      </div>
      <form className="border-t border-border p-4" onSubmit={e => { e.preventDefault(); send(); }}>
        <p className="mb-3 text-xs text-muted-foreground">{fr ? 'Vos questions et les derniers échanges sont transmis à un service d’IA pour vous répondre. N’indiquez aucun mot de passe ni code de paiement.' : 'Your questions and recent conversation are sent to an AI service to answer you. Do not include passwords or payment codes.'}</p>
        <div className="flex gap-2"><Input aria-label={fr ? 'Votre question' : 'Your question'} placeholder={fr ? 'Une autre question ?' : 'Another question?'} maxLength={MAX_QUESTION_CHARS} value={question} onChange={e => setQuestion(e.target.value)} disabled={mutation.isPending}/><Button size="icon" aria-label={fr ? 'Envoyer la question' : 'Send question'} disabled={!question.trim() || mutation.isPending}><Send size={18}/></Button></div>
      </form>
      </>}
      <div className="flex flex-wrap gap-2 border-t border-border px-4 py-3"><Button variant="ghost" size="sm" onClick={() => setTicket(true)}><Ticket size={16}/>{fr ? 'Soumettre un ticket' : 'Submit a ticket'}</Button><Button asChild variant="ghost" size="sm"><a href={whatsappLink(locale)} target="_blank" rel="noreferrer"><MessageCircle size={16}/>{fr ? 'Équipe sur WhatsApp' : 'Team on WhatsApp'}</a></Button></div>
    </DialogContent>
  </Dialog>;
}
function TicketForm({ locale, page, messages }: { locale: 'fr' | 'en'; page: string; messages: Message[] }) {
  const fr = locale === 'fr'; const [contact, setContact] = useState(''); const [message, setMessage] = useState(''); const [agree, setAgree] = useState(false);
  const submit = useServerFn(submitTicket); const mutation = useMutation({ mutationFn: submit, retry: false });
  if (mutation.data?.saved) return <p role="status" className="mt-6 rounded-lg border border-border p-4">{fr ? 'Votre ticket a été enregistré. L’équipe vous répondra sur l’e-mail ou le numéro WhatsApp indiqué.' : 'Your ticket has been saved. The team will reply using the e-mail or WhatsApp number you provided.'}</p>;
  return <form className="mt-4 space-y-4" onSubmit={e => { e.preventDefault(); if (agree) mutation.mutate({ data: { contact, message, locale, page, transcript: messages.slice(-8).map(m => ({ role: m.role, text: m.text.slice(0, 1500) })) } }); }}>
    <h3 className="font-semibold">{fr ? 'Laisser un ticket' : 'Leave a ticket'}</h3>
    <p className="text-sm text-muted-foreground">{fr ? 'Votre ticket sera reçu par l’équipe dans son espace administrateur, sans envoi automatique sur WhatsApp. Décrivez ce qui vous bloque ; les derniers échanges seront joints. L’équipe vous recontactera à l’adresse ou au numéro indiqué.' : 'Your ticket will reach the team in its admin area, with no automatic WhatsApp message. Describe what is blocking you; your recent conversation will be included. The team will reply using the address or number you provide.'}</p>
    <label className="block text-sm">{fr ? 'E-mail ou numéro WhatsApp' : 'E-mail or WhatsApp number'}<Input required minLength={3} maxLength={255} value={contact} onChange={e => setContact(e.target.value)}/></label>
    <label className="block text-sm">{fr ? 'Votre message' : 'Your message'}<textarea className="mt-2 min-h-32 w-full rounded-md border border-input bg-background p-3" required minLength={5} maxLength={2000} value={message} onChange={e => setMessage(e.target.value)}/></label>
    <label className="flex items-start gap-2 text-xs text-muted-foreground"><input type="checkbox" required checked={agree} onChange={e => setAgree(e.target.checked)}/>{fr ? 'J’accepte que l’équipe reçoive mon contact, mon message et les derniers échanges pour me répondre.' : 'I agree that the team receives my contact, message and recent conversation to reply to me.'}</label>
    <Button disabled={!agree || mutation.isPending}>{mutation.isPending ? (fr ? 'Envoi…' : 'Sending…') : (fr ? 'Envoyer le ticket' : 'Send ticket')}</Button>
    {(mutation.isError || mutation.data?.saved === false) && <p role="alert" className="text-sm text-destructive">{fr ? 'Ticket non enregistré. Réessayez plus tard ou contactez l’équipe sur WhatsApp.' : 'Ticket not saved. Try later or contact the team on WhatsApp.'}</p>}
  </form>;
}

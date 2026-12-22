import { useServerFn } from '@tanstack/react-start';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { listTickets, setTicketHandled } from '@/lib/weechat/assistant.functions';
import { useDemo } from './provider';
export function FounderTickets() {
  const { locale } = useDemo(); const fr = locale === 'fr';
  const list = useServerFn(listTickets); const update = useServerFn(setTicketHandled); const qc = useQueryClient();
  const query = useQuery({ queryKey: ['founder-tickets'], queryFn: () => list() });
  const mutation = useMutation({ mutationFn: update, onSuccess: () => qc.invalidateQueries({ queryKey: ['founder-tickets'] }) });
  if (query.isLoading) return <p>{fr ? 'Chargement des tickets…' : 'Loading tickets…'}</p>;
  if (query.isError) return <p role="alert">{fr ? 'Tickets indisponibles.' : 'Tickets unavailable.'}</p>;
  return <div className="space-y-4"><h2 className="font-semibold">{fr ? 'Tickets de l’Assistant Weechat' : 'Weechat Assistant tickets'}</h2><p className="text-sm text-muted-foreground">{fr ? 'Répondez au contact indiqué, puis marquez le ticket comme traité.' : 'Reply to the contact provided, then mark the ticket as handled.'}</p>{!query.data?.length && <p>{fr ? 'Aucun ticket pour le moment.' : 'No tickets yet.'}</p>}{query.data?.map(t => <article key={t.id} className="space-y-3 rounded-xl border border-border bg-card p-4"><div className="flex flex-wrap justify-between gap-2"><strong className="break-all">{t.contact}</strong><span className="text-sm text-muted-foreground">{t.locale.toUpperCase()} · {new Date(t.at).toLocaleString(locale)}</span></div><p className="whitespace-pre-wrap break-words">{t.message}</p><p className="text-xs text-muted-foreground">{t.page}</p>{t.transcript.length > 0 && <details><summary className="cursor-pointer text-sm">{fr ? 'Voir les derniers échanges' : 'View recent conversation'}</summary>{t.transcript.map((m, i) => <p key={i} className="mt-2 whitespace-pre-wrap text-sm"><strong>{m.role === 'user' ? (fr ? 'Visiteur' : 'Visitor') : 'Assistant'} : </strong>{m.text}</p>)}</details>}<Button variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { id: t.id, handled: !t.handled } })}>{t.handled ? (fr ? 'Traité · Rouvrir' : 'Handled · Reopen') : (fr ? 'Marquer comme traité' : 'Mark as handled')}</Button></article>)}{mutation.isError && <p role="alert">{fr ? 'Modification non enregistrée.' : 'Change not saved.'}</p>}</div>;
}

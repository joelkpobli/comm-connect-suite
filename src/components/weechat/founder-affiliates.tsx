import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { founderListAffiliates, founderReviewAffiliate, founderSettlePayout } from '@/lib/weechat/affiliate.functions';
import { fcfa } from '@/lib/weechat/affiliate';

const card = 'rounded-xl border border-border bg-card p-4';
const STATUS = { pending: 'En attente', approved: 'Validé', rejected: 'Refusé' } as const;

/** Founder tab: applications to review, partner figures and withdrawals to pay by hand. */
export function AffiliatesPanel() {
  const list = useServerFn(founderListAffiliates), review = useServerFn(founderReviewAffiliate), settle = useServerFn(founderSettlePayout);
  const qc = useQueryClient();
  const { data, isLoading, isError } = useQuery({ queryKey: ['founder-affiliates'], queryFn: () => list() });
  const [notes, setNotes] = useState<Record<string, string>>({});
  const done = (ok: boolean, message: string) => { if (ok) { toast.success(message); qc.invalidateQueries({ queryKey: ['founder-affiliates'] }); } else toast.error('Opération refusée. Actualisez la page.'); };
  const m = useMutation({ mutationFn: async (run: () => Promise<void>) => run(), onError: () => toast.error('Opération non confirmée. Réessayez.') });
  if (isLoading) return <p className="text-muted-foreground">Chargement…</p>;
  if (isError || !data) return <p className="text-destructive">Affiliation indisponible pour le moment.</p>;
  const pending = data.affiliates.filter(a => a.status === 'pending'), others = data.affiliates.filter(a => a.status !== 'pending');
  const open = data.payouts.filter(p => p.status === 'requested'), closed = data.payouts.filter(p => p.status !== 'requested');
  const owed = data.affiliates.reduce((s, a) => s + a.available + a.pending, 0), paid = data.affiliates.reduce((s, a) => s + a.paid, 0);
  const kpis = [['Affiliés validés', String(others.filter(a => a.status === 'approved').length)], ['Dossiers à étudier', String(pending.length)], ['Commissions à payer', fcfa(owed)], ['Déjà payé', fcfa(paid)]] as const;
  return <div className="space-y-6">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{kpis.map(([l, v]) => <div key={l} className={card}><p className="text-xs text-muted-foreground">{l}</p><p className="mt-1 text-2xl font-semibold">{v}</p></div>)}</div>

    <section className="space-y-3"><h3 className="font-medium">Retraits à payer</h3>
      <p className="text-sm text-muted-foreground">Envoyez le montant moins les frais de transfert (à la charge de l’affilié), puis marquez le retrait comme payé.</p>
      {open.length ? open.map(p => <div key={p.id} className={`${card} space-y-2 border-primary/40`}>
        <div className="flex flex-wrap justify-between gap-2"><span className="min-w-0 break-all"><strong>{p.name}</strong> · {p.email}</span><strong className="text-primary">{fcfa(p.amount)}</strong></div>
        <p className="text-sm text-muted-foreground">Envoyer vers {p.method} · <span className="text-foreground">{p.account}</span> · demandé le {new Date(p.createdAt).toLocaleString('fr-FR')}</p>
        <div className="flex flex-wrap gap-2"><Input className="max-w-xs" placeholder="Référence du transfert (facultatif)" value={notes[p.id] ?? ''} onChange={e => setNotes(n => ({ ...n, [p.id]: e.target.value }))} />
          <Button disabled={m.isPending} onClick={() => m.mutate(async () => done((await settle({ data: { id: p.id, decision: 'paid', note: notes[p.id] ?? '' } })).ok, 'Retrait marqué comme payé.'))}>Marquer comme payé</Button>
          <Button variant="outline" disabled={m.isPending} onClick={() => m.mutate(async () => done((await settle({ data: { id: p.id, decision: 'rejected', note: notes[p.id] ?? '' } })).ok, 'Retrait refusé, solde rendu.'))}>Refuser</Button></div>
      </div>) : <p className="text-sm text-muted-foreground">Aucun retrait en attente.</p>}
    </section>

    <section className="space-y-3"><h3 className="font-medium">Dossiers à étudier</h3>
      {pending.length ? pending.map(a => <div key={a.userId} className={`${card} space-y-2`}>
        <div className="flex flex-wrap justify-between gap-2 text-sm"><span className="min-w-0 break-all"><strong className="text-base">{a.fullName}</strong> · {a.email} · {a.country}</span><span className="text-muted-foreground">{new Date(a.createdAt).toLocaleString('fr-FR')}</span></div>
        <p className="text-sm">WhatsApp : <a className="text-primary underline" href={`https://wa.me/${a.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noreferrer">{a.whatsapp}</a> · Retrait : {a.payoutMethod} · {a.payoutAccount}</p>
        <p className="whitespace-pre-wrap break-words text-sm"><span className="text-muted-foreground">Réseaux : </span>{a.channels}</p>
        <p className="whitespace-pre-wrap break-words text-sm"><span className="text-muted-foreground">Stratégie : </span>{a.strategy}</p>
        <div className="flex flex-wrap gap-2"><Input className="max-w-sm" placeholder="Message au candidat (facultatif)" value={notes[a.userId] ?? ''} onChange={e => setNotes(n => ({ ...n, [a.userId]: e.target.value }))} />
          <Button disabled={m.isPending} onClick={() => m.mutate(async () => done((await review({ data: { userId: a.userId, decision: 'approved', note: notes[a.userId] ?? '' } })).ok, 'Affilié validé : son lien est actif.'))}>Valider</Button>
          <Button variant="outline" disabled={m.isPending} onClick={() => m.mutate(async () => done((await review({ data: { userId: a.userId, decision: 'rejected', note: notes[a.userId] ?? '' } })).ok, 'Dossier refusé.'))}>Refuser</Button></div>
      </div>) : <p className="text-sm text-muted-foreground">Aucun dossier en attente.</p>}
    </section>

    <section className="space-y-3"><h3 className="font-medium">Affiliés</h3>
      <div className="overflow-x-auto rounded-xl border border-border"><table className="w-full text-sm"><thead className="bg-muted/50 text-left text-xs text-muted-foreground"><tr><th className="p-3">Affilié</th><th className="p-3">Code</th><th className="p-3">Statut</th><th className="p-3 text-right">Filleuls</th><th className="p-3 text-right">Packs</th><th className="p-3 text-right">Gagné</th><th className="p-3 text-right">Payé</th><th className="p-3 text-right">Solde</th><th className="p-3" /></tr></thead><tbody>
        {others.map(a => <tr key={a.userId} className="border-t border-border"><td className="p-3"><strong>{a.fullName}</strong><span className="block break-all text-xs text-muted-foreground">{a.email}</span></td><td className="p-3 font-mono">{a.code}</td><td className={`p-3 ${a.status === 'approved' ? 'text-primary' : 'text-destructive'}`}>{STATUS[a.status]}</td><td className="p-3 text-right">{a.referrals}</td><td className="p-3 text-right">{a.buyers}</td><td className="p-3 text-right">{fcfa(a.earned)}</td><td className="p-3 text-right">{fcfa(a.paid)}</td><td className="p-3 text-right font-semibold">{fcfa(a.available + a.pending)}</td>
          <td className="p-3 text-right"><Button size="sm" variant="outline" disabled={m.isPending} onClick={() => m.mutate(async () => done((await review({ data: { userId: a.userId, decision: a.status === 'approved' ? 'rejected' : 'approved', note: '' } })).ok, a.status === 'approved' ? 'Affilié suspendu.' : 'Affilié validé.'))}>{a.status === 'approved' ? 'Suspendre' : 'Valider'}</Button></td></tr>)}
        {!others.length && <tr><td colSpan={9} className="p-6 text-center text-muted-foreground">Aucun affilié pour l'instant.</td></tr>}
      </tbody></table></div>
    </section>

    {closed.length > 0 && <section className="space-y-2"><h3 className="font-medium">Historique des retraits</h3><ul className={`${card} divide-y divide-border text-sm`}>{closed.map(p => <li key={p.id} className="flex flex-wrap justify-between gap-2 py-2"><span className="min-w-0 break-all">{p.name} · {fcfa(p.amount)} · {p.method}{p.note ? ` · ${p.note}` : ''}</span><span className={p.status === 'paid' ? 'text-primary' : 'text-muted-foreground'}>{p.status === 'paid' ? 'Payé' : 'Refusé'} · {p.settledAt ? new Date(p.settledAt).toLocaleDateString('fr-FR') : ''}</span></li>)}</ul></section>}
  </div>;
}

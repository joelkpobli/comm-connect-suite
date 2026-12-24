import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { founderRecheckPayment, listFounderPayments } from '@/lib/weechat/founder.functions';
import { findItem } from '@/lib/weechat/catalog';
import { FounderCameraRecovery } from './founder-camera-recovery';
import { FounderYearEndOffer } from './founder-year-end-offer';

export function FounderPayments() {
  const list = useServerFn(listFounderPayments), verify = useServerFn(founderRecheckPayment);
  const qc = useQueryClient(); const [id, setId] = useState('');
  const { data, isPending, error, refetch } = useQuery({ queryKey: ['founder-payments'], queryFn: () => list() });
  const m = useMutation({ mutationFn: (sessionId: string) => verify({ data: { sessionId } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ['founder-payments'] }); void qc.invalidateQueries({ queryKey: ['founder-overview'] }); void qc.invalidateQueries({ queryKey: ['founder-users'] }); } });
  const status: Record<string, string> = { open: 'En attente', paid: 'Confirmé et livré', cancelled: 'Annulé / refusé', failed: 'À vérifier' };
  const result: Record<string, string> = { completed: 'Paiement confirmé et livré. Un paiement déjà crédité ne reçoit aucun crédit supplémentaire.', pending: 'SebPay indique que le paiement est encore en attente. Aucun crédit ajouté.', cancelled: 'SebPay indique un paiement annulé ou refusé. Aucun crédit ajouté.', failed: 'Impossible de confirmer : vérifiez la référence dans SebPay, le montant et l’offre. Aucun crédit manuel ajouté.' };
  return <div className="space-y-4">
    <FounderYearEndOffer />
    <FounderCameraRecovery />
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 className="font-semibold">Revérifier un paiement SebPay</h2>
      <p className="text-sm text-muted-foreground">Copiez l’identifiant de session depuis le détail du paiement SebPay ou l’adresse de retour (checkout_session_id). Le paiement est vérifié auprès de SebPay ; un même achat ne peut pas être crédité deux fois. Pour un achat antérieur au journal, utilisez cette référence plutôt qu’une recharge manuelle.</p>
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); m.mutate(id.trim()); }}>
        <Input aria-label="Identifiant de session SebPay" className="min-w-0 flex-1" value={id} onChange={e => { setId(e.target.value); m.reset(); }} placeholder="Identifiant de session SebPay" />
        <Button type="submit" disabled={m.isPending || !/^[A-Za-z0-9_-]{4,120}$/.test(id.trim())}>{m.isPending ? 'Vérification…' : 'Vérifier auprès de SebPay'}</Button>
      </form>
      {m.data && <p role="status" className="text-sm">{result[m.data.status]}</p>}
      {m.isError && <p role="alert" className="text-sm text-destructive">Vérification indisponible. Réessayez plus tard.</p>}
      {data && !data.webhookConfigured && <p className="text-sm text-destructive">Le secret de signature SebPay manque : les confirmations automatiques ne peuvent pas être reçues.</p>}
    </section>
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="mb-3 flex flex-wrap justify-between gap-2"><h2 className="font-semibold">Journal des paiements</h2><Button variant="outline" size="sm" onClick={() => void refetch()}>Actualiser</Button></div>
      <p className="mb-3 text-sm text-muted-foreground">Les 100 dernières sessions enregistrées depuis cette mise à jour. Seuls les paiements confirmés et livrés comptent comme ventes. Ce journal ne remplace pas les encaissements SebPay.</p>
      {isPending ? <p>Chargement…</p> : error ? <p role="alert">Journal indisponible.</p> : !data?.rows.length ? <p className="text-sm text-muted-foreground">Aucun paiement enregistré dans le journal.</p> : <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr><th className="p-2">Date</th><th className="p-2">Offre et compte</th><th className="p-2">Montant</th><th className="p-2">État</th><th className="p-2">Référence</th></tr></thead><tbody>{data.rows.map(r => <tr key={r.id} className="border-t border-border"><td className="p-2">{new Date(r.created_at).toLocaleString('fr-FR')}</td><td className="p-2">{findItem(r.item_id)?.label ?? r.item_id}<small className="block break-all text-muted-foreground">{r.user_id}</small></td><td className="whitespace-nowrap p-2">{r.amount_xof.toLocaleString('fr-FR')} FCFA</td><td className="p-2">{status[r.status] ?? r.status}</td><td className="break-all p-2">{r.provider}:{r.session_id}</td></tr>)}</tbody></table></div>}
    </section>
  </div>;
}

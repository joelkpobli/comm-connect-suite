import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Button } from '@/components/ui/button';
import { listCameraRecoveryDrafts, previewCameraRecovery } from '@/lib/weechat/founder.functions';
import { RECOVERY_STEPS, type RecoveryStep } from '@/lib/weechat/camera-recovery';

export function FounderCameraRecovery() {
  const [copied, setCopied] = useState(false);
  const list = useServerFn(listCameraRecoveryDrafts), preview = useServerFn(previewCameraRecovery);
  const query = useQuery({ queryKey: ['founder-camera-recovery'], queryFn: () => list() });
  const draft = useMutation({ mutationFn: (input: { data: { userId: string; step: RecoveryStep } }) => preview(input) });
  return <section className="space-y-3 rounded-xl border border-border bg-card p-4">
    <h2 className="font-semibold">Relances caméra · préparation</h2>
    <p className="text-sm text-muted-foreground">Un dossier par personne, même après plusieurs tentatives. Les achats de caméra confirmés, licences actives, comptes non confirmés et suspendus sont exclus. Les étapes indiquent le temps écoulé depuis la première tentative, pas des e-mails envoyés.</p>
    <p role="status" className="rounded-lg border border-border p-3 text-sm">Envois désactivés : le propriétaire confirme l’accord promotionnel du groupe actuel. Cela ne vaut pas automatiquement pour de nouveaux inscrits. JK Software services LLC figure dans les modèles ; l’adresse professionnelle requise par Resend et le suivi anti-doublon restent à finaliser. Resend fournira le lien personnel de désinscription lors d’un envoi par campagne. Aucun contact n’est transféré à Resend.</p>
    <Button size="sm" variant="outline" onClick={() => { draft.reset(); void query.refetch(); }}>Actualiser les dossiers caméra</Button>
    {query.isPending ? <p>Chargement des dossiers…</p> : query.isError ? <p role="alert">Liste complète indisponible. Réessayez plus tard ; aucun envoi n’a été fait.</p> : !query.data?.rows.length ? <p>Aucun dossier caméra à préparer.</p> : <div className="space-y-3">{query.data.rows.map(row => <div key={row.userId} className="space-y-2 border-t border-border pt-3">
      <p className="break-all text-sm font-medium">{row.name || row.email} {row.name && <span className="font-normal text-muted-foreground">· {row.email}</span>}</p>
      <p className="text-xs text-muted-foreground">{row.locale.toUpperCase()} · Première tentative : {new Date(row.abandonedAt).toLocaleString('fr-FR')} · Étapes atteintes : {row.due.length ? row.due.join(', ') : 'moins d’une heure'}</p>
      <div className="flex flex-wrap gap-2">{RECOVERY_STEPS.map(step => <Button key={step} variant="outline" size="sm" disabled={draft.isPending} onClick={() => { setCopied(false); draft.mutate({ data: { userId: row.userId, step } }); }}>Aperçu {step}</Button>)}</div>
    </div>)}</div>}
    {draft.isError && <p role="alert">Aperçu indisponible : le compte a peut-être changé. Actualisez la liste.</p>}
    {draft.data && <div className="space-y-2 border-t border-border pt-3"><p className="text-sm font-medium">Objet : {draft.data.subject}</p><p className="text-xs text-muted-foreground">Aperçu seulement. Aucun e-mail envoyé. Le HTML pour Resend inclut sa balise de désinscription : elle fonctionne dans ses campagnes, pas dans un envoi simple.</p><Button variant="outline" size="sm" onClick={() => { void navigator.clipboard.writeText(draft.data.resendHtml).then(() => setCopied(true), () => setCopied(false)); }}>{copied ? "HTML copié" : "Copier le HTML pour Resend"}</Button><iframe title="Aperçu de la relance caméra" sandbox="" referrerPolicy="no-referrer" srcDoc={draft.data.html} className="h-[650px] w-full rounded-lg border border-border bg-white" /></div>}
  </section>;
}

import { createFileRoute, useRouter } from '@tanstack/react-router';
import { MotionTransferPage } from '@/components/weechat/motion-transfer';
import { motionJobsQuery } from '@/lib/weechat/motion-query';
import { Button } from '@/components/ui/button';
import { useDemo } from '@/components/weechat/provider';
import { motionCopy } from '@/lib/weechat/motion-copy';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/motion-transfer')({
  head: () => pageHead('Motion Transfer', 'Transformez une vidéo avec vos photos. Choisissez votre mode et voyez le coût en points avant de générer.'),
  loader: ({ context }) => context.queryClient.ensureQueryData(motionJobsQuery),
  pendingComponent: () => <p role="status">Motion Transfer…</p>,
  errorComponent: ({ reset }) => { const router = useRouter(); const { locale } = useDemo(); const c = motionCopy[locale]; return <div role="alert"><p>{c.error}</p><Button onClick={async () => { await router.invalidate(); reset(); }}>{c.retry}</Button></div>; },
  notFoundComponent: () => <p>Motion Transfer — 404</p>,
  component: MotionTransferPage,
});

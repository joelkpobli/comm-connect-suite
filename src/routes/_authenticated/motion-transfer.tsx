import { createFileRoute } from '@tanstack/react-router';
import { MotionTransferPage } from '@/components/weechat/motion-transfer';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/motion-transfer')({
  head: () => pageHead('Motion Transfer', 'Transformez une vidéo avec vos photos. Choisissez votre mode et voyez le coût en points avant de générer.'),
  component: MotionTransferPage,
});

import { createFileRoute } from '@tanstack/react-router';
import { AffiliateSpace } from '@/components/weechat/affiliate-space';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/_authenticated/tableau-de-bord_/affiliation')({
  head: () => pageHead('Espace affilié', 'Votre dossier d’affiliation Weechat, votre lien, votre code promo, vos gains et vos retraits.'),
  component: AffiliateSpace,
});

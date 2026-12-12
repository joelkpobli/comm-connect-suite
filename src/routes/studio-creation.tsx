import { createFileRoute } from '@tanstack/react-router';
import { VideoStudioPreview } from '@/components/weechat/video-studio-preview';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/studio-creation')({
  validateSearch: (search: Record<string, unknown>): { outil?: string } =>
    typeof search['outil'] === 'string' ? { outil: search['outil'] } : {},
  head: () => ({ meta: [...pageHead('Studio création vidéo — Aperçu', 'Découvrez la présentation du futur Studio vidéo Weechat : remplacement de personnage, photo parlante et texte en vidéo. Aucun paiement ni génération dans cet aperçu.').meta, { name: 'robots', content: 'noindex, nofollow' }] }),
  component: VideoStudioPreview,
});
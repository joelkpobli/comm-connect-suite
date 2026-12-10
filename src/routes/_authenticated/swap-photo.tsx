import { createFileRoute } from '@tanstack/react-router';
import { SwapPhotoPage } from '@/components/weechat/modules';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/swap-photo')({ head: () => pageHead('Studio IA — Création d’images | Weechat', 'Créez des images dans le Studio IA Weechat avec vos jetons IA. Swap Photo et les créations vidéo restent en attente de validation.'), component: SwapPhotoPage });

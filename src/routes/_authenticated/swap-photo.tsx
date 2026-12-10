import { createFileRoute } from '@tanstack/react-router';
import { SwapPhotoPage } from '@/components/weechat/modules';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/swap-photo')({ head: () => pageHead('Studio IA — Images et transformation vidéo | Weechat', 'Créez des images avec vos jetons IA et transformez une vidéo de 15 secondes avec vos points dans le Studio IA Weechat.'), component: SwapPhotoPage });

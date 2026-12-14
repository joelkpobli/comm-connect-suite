import { createFileRoute } from '@tanstack/react-router';
import { SwapPhotoPage } from '@/components/weechat/modules';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/swap-photo')({ head: () => pageHead('Transformation vidéo | Weechat', 'Remplacez la personne d’une vidéo de 15 secondes par celle d’une photo, avec vos points Weechat.'), component: SwapPhotoPage });

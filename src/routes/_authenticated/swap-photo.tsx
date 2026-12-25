import { createFileRoute } from '@tanstack/react-router';
import { SwapPhotoPage } from '@/components/weechat/modules';
import { pageHead } from '@/lib/weechat/metadata';
export const Route = createFileRoute('/_authenticated/swap-photo')({ head: () => pageHead('Photo parlante | Weechat', 'Faites dire votre texte à une photo autorisée, avec vos points Weechat.'), component: SwapPhotoPage });

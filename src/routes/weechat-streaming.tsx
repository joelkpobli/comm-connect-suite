import { createFileRoute } from '@tanstack/react-router';
import { WeechatStreaming } from '@/components/weechat/weechat-streaming';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/weechat-streaming')({
  head: () => pageHead('Weechat Streaming : vos lives TikTok, YouTube, Facebook', 'Passez en direct avec votre avatar, votre caméra, votre écran ou une vidéo, avec un guide pas à pas pour chaque plateforme.'),
  component: WeechatStreaming,
});

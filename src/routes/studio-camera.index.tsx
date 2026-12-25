import { createFileRoute } from '@tanstack/react-router';
import { StudioCameraHub } from '@/components/weechat/studio-camera';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/studio-camera/')({
  head: () => pageHead('Studio Caméra Weechat : boucle, rediffusion et direct', 'Vidéo en boucle, rediffusion en direct et direct caméra depuis votre PC Windows, avec un seul pass Studio Caméra.'),
  component: StudioCameraHub,
});

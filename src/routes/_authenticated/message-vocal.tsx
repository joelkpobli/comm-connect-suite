import { createFileRoute } from '@tanstack/react-router';
import { VoiceMessagePage } from '@/components/weechat/voice-message';
import { pageHead } from '@/lib/weechat/metadata';

export const Route = createFileRoute('/_authenticated/message-vocal')({
  head: () => pageHead('Message Vocal | Weechat', 'Changez votre voix ou transformez un texte en message audio de 15 secondes avec Weechat.'),
  component: VoiceMessagePage,
});

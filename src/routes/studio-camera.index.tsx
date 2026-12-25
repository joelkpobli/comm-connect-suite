import { createFileRoute, redirect } from '@tanstack/react-router';

// Ancien nom de Weechat Streaming : les liens déjà partagés restent valables.
export const Route = createFileRoute('/studio-camera/')({
  beforeLoad: () => { throw redirect({ to: '/weechat-streaming', statusCode: 301 }); },
});

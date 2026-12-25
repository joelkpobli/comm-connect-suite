import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/studio-camera/$fonction')({
  beforeLoad: () => { throw redirect({ to: '/weechat-streaming', statusCode: 301 }); },
});

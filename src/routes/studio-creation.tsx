import { createFileRoute, redirect } from '@tanstack/react-router';

// The video Studio preview was withdrawn; the old address sends visitors to the home page.
export const Route = createFileRoute('/studio-creation')({
  beforeLoad: () => { throw redirect({ to: '/', statusCode: 301 }); },
});

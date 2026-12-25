import { createFileRoute, redirect } from '@tanstack/react-router';
// Restyle Live was withdrawn (25 Dec 2026); old links go to Swap Live.
export const Route = createFileRoute('/_authenticated/restyle-live')({ beforeLoad: () => { throw redirect({ to: '/swap-live', replace: true }); } });

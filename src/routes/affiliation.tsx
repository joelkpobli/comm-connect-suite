import { createFileRoute } from '@tanstack/react-router';
import { AffiliatePage } from '@/components/weechat/affiliate-page';

const URL = 'https://www.weechat.online/affiliation';
const TITLE = 'Programme d’affiliation Weechat : gagnez 20 % par filleul';
const DESC = 'Recommandez Weechat et touchez 20 % du premier pack de chaque personne que vous amenez. Filleuls illimités, 5 % offerts à vos filleuls, retrait par Mobile Money.';

export const Route = createFileRoute('/affiliation')({
  head: () => ({
    meta: [
      { title: TITLE }, { name: 'description', content: DESC },
      { property: 'og:title', content: TITLE }, { property: 'og:description', content: DESC },
      { property: 'og:url', content: URL }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary' },
    ],
    links: [{ rel: 'canonical', href: URL }],
  }),
  component: AffiliatePage,
});

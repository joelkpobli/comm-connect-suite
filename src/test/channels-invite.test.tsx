import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { ChannelsInvite } from '@/components/weechat/channels-invite';
import { DemoProvider, useDemo } from '@/components/weechat/provider';

function English() { const { setLocale } = useDemo(); return <button onClick={() => setLocale('en')}>en</button>; }

describe('channels invitation', () => {
  beforeEach(() => localStorage.clear());

  it('offers both official channels in French and English, and stays closed once dismissed', async () => {
    const view = render(<DemoProvider><English /><ChannelsInvite /></DemoProvider>);
    const wa = await screen.findByRole('link', { name: 'Rejoindre sur WhatsApp' });
    expect(wa.getAttribute('href')).toBe('https://whatsapp.com/channel/0029VbEmcYL29757RyrI4V0o');
    expect(screen.getByRole('link', { name: 'Rejoindre sur Telegram' }).getAttribute('href')).toBe('https://t.me/weechat3');

    fireEvent.click(screen.getByText('en'));
    expect(await screen.findByRole('link', { name: 'Join on WhatsApp' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Join on Telegram' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Hide this message' }));
    expect(screen.queryByRole('link', { name: 'Join on WhatsApp' })).toBeNull();
    view.unmount();
    render(<DemoProvider><ChannelsInvite /></DemoProvider>);
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull();
  });
});

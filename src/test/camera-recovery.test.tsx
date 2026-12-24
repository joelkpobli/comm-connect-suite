import { describe, expect, it } from 'vitest';
import { sendTemplateEmail } from '@/lib/email-templates/send-email';

describe('Relances caméra en préparation', () => {
  it.each(['camera-recovery-1h', 'camera-recovery-24h', 'camera-recovery-72h'])('%s ne peut pas être envoyé par le service d’e-mails de l’application', async name => {
    await expect(sendTemplateEmail(name, 'test@example.com')).rejects.toThrow('Marketing template');
  });
});
import { createServerFn } from '@tanstack/react-start';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { profileSchema } from './profile-schema';
import { ownsProfilePhoto, profilePhotoBucket } from './profile-avatar';
import { whatsappSchema } from './whatsapp-number';

const profileColumns = 'display_name, ui_locale, voice_language, avatar_choice, avatar_path, whatsapp_number, whatsapp_prompt_dismissed_at';

export const getProfile = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from('profiles').select(profileColumns).eq('id', context.userId).single();
    if (error) throw new Error('Profile unavailable');
    let photoUrl: string | null = null;
    if (data.avatar_choice === 'photo' && data.avatar_path) {
      const signed = await context.supabase.storage.from(profilePhotoBucket).createSignedUrl(data.avatar_path, 3600);
      photoUrl = signed.data?.signedUrl ?? null;
    }
    return { ...data, photoUrl, email: String(context.claims['email'] ?? '') };
  });

export const saveProfile = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => profileSchema.parse(input))
  .handler(async ({ context, data }) => {
    if (data.avatar_path && !ownsProfilePhoto(data.avatar_path, context.userId)) throw new Error('Invalid profile photo');
    if (data.avatar_choice === 'photo') {
      if (!data.avatar_path) throw new Error('Missing profile photo');
      const signed = await context.supabase.storage.from(profilePhotoBucket).createSignedUrl(data.avatar_path, 60);
      if (signed.error) throw new Error('Profile photo unavailable');
    }
    const update = { display_name: data.display_name, ui_locale: data.ui_locale, voice_language: data.voice_language,
      ...(data.avatar_choice !== undefined ? { avatar_choice: data.avatar_choice } : {}),
      ...(data.avatar_path !== undefined ? { avatar_path: data.avatar_path } : {}) };
    const { data: saved, error } = await context.supabase.from('profiles').update(update).eq('id', context.userId).select(profileColumns).single();
    if (error) throw new Error('Profile update failed');
    return saved;
  });

export const saveWhatsapp = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(input => whatsappSchema.parse(input))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from('profiles').update({ whatsapp_number: data.number }).eq('id', context.userId).select('id').single();
    if (error) throw new Error('WhatsApp number not saved');
    return { ok: true };
  });

export const dismissWhatsappPrompt = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from('profiles').update({ whatsapp_prompt_dismissed_at: new Date().toISOString() }).eq('id', context.userId);
    if (error) throw new Error('Profile update failed');
    return { ok: true };
  });

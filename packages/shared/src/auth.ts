import type { RealtimeChannel } from '@supabase/supabase-js';
import { create } from 'zustand';
import { normalizePhone, phoneToEmail } from './format';
import { clearPushToken } from './push';
import { fromRow } from './rows';
import { supabase } from './supabase';
import type { Role, User, Vehicle, WithId } from './types';

interface AuthState {
  ready: boolean;
  uid: string | null;
  user: WithId<User> | null;
  login: (phone: string, password: string, allowed: Role[]) => Promise<void>;
  register: (p: { name: string; phone: string; password: string; role: 'BUYER' | 'COURIER'; vehicle?: Vehicle }) => Promise<void>;
  logout: () => Promise<void>;
}

const authMessage = (e: { code?: string; message?: string; name?: string }) => {
  if (e.name === 'AuthRetryableFetchError' || /network|fetch/i.test(e.message ?? '')) return 'İnternet bağlantısı yoxdur';
  return (
    {
      invalid_credentials: 'Nömrə və ya şifrə yanlışdır',
      user_banned: 'Hesabınız bloklanıb',
      user_already_exists: 'Bu nömrə ilə hesab artıq var',
      email_exists: 'Bu nömrə ilə hesab artıq var',
      weak_password: 'Şifrə ən azı 6 simvol olmalıdır',
      over_request_rate_limit: 'Çox cəhd edildi. Bir az sonra yenidən yoxlayın',
      over_email_send_rate_limit: 'Çox cəhd edildi. Bir az sonra yenidən yoxlayın',
      email_not_confirmed: 'Hesab təsdiqlənməyib (Supabase-də "Confirm email" söndürülməlidir)',
      signup_disabled: 'Qeydiyyat hazırda bağlıdır',
    } as Record<string, string>
  )[e.code ?? ''] ?? `Xəta baş verdi${e.message ? `: ${e.message}` : ''}`;
};

const roleNames: Record<Role, string> = { BUYER: 'müştəri', COURIER: 'kuryer', SELLER: 'satıcı', ADMIN: 'admin' };

async function loadProfile(uid: string) {
  const { data } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
  return data ? fromRow<User>(data) : null;
}

let channel: RealtimeChannel | null = null;
let currentUid: string | null = null;

export const useAuth = create<AuthState>((set) => {
  const apply = async (uid: string | null) => {
    if (uid === currentUid && uid !== null) return;
    currentUid = uid;
    if (channel) {
      void supabase.removeChannel(channel);
      channel = null;
    }
    if (!uid) {
      set({ ready: true, uid: null, user: null });
      return;
    }
    set({ uid });
    const handle = (user: WithId<User> | null) => {
      if (currentUid !== uid) return;
      // Blocked accounts: every server function refuses them; the app also signs them out.
      if (user?.status === 'BLOCKED') {
        void supabase.auth.signOut();
        return;
      }
      set({ ready: true, user });
    };
    handle(await loadProfile(uid).catch(() => null));
    // The profile updates live (e.g. when an admin approves a courier).
    channel = supabase
      .channel(`profile-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${uid}` }, (p) =>
        handle(p.new && 'id' in p.new ? fromRow<User>(p.new as Record<string, unknown>) : null),
      )
      .subscribe();
  };

  // Don't await Supabase calls inside the auth callback (supabase-js recommendation).
  supabase.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => void apply(session?.user.id ?? null), 0);
  });

  return {
    ready: false,
    uid: null,
    user: null,

    login: async (phone, password, allowed) => {
      const { data, error } = await supabase.auth.signInWithPassword({ email: phoneToEmail(phone), password });
      if (error || !data.user) throw new Error(authMessage(error ?? {}));
      // Each app is for specific roles; refuse accounts that belong to another app.
      const profile = await loadProfile(data.user.id);
      if (profile?.status === 'BLOCKED') {
        await supabase.auth.signOut();
        throw new Error('Hesabınız bloklanıb');
      }
      if (!profile || !allowed.includes(profile.role)) {
        await supabase.auth.signOut();
        throw new Error(`Bu hesab ${profile ? roleNames[profile.role] : ''} hesabıdır. Uyğun tətbiqdən istifadə edin.`);
      }
    },

    register: async ({ name, phone, password, role, vehicle }) => {
      // The database creates the profile (role BUYER, or COURIER waiting for approval).
      const { data, error } = await supabase.auth.signUp({
        email: phoneToEmail(phone),
        password,
        options: { data: { name: name.trim(), phone: normalizePhone(phone), role, vehicle: vehicle ?? 'SCOOTER' } },
      });
      if (error) throw new Error(authMessage(error));
      if (!data.session) throw new Error(authMessage({ code: 'email_not_confirmed' }));
      // An existing number returns a user without identities instead of an error
      if (data.user && data.user.identities && data.user.identities.length === 0) throw new Error(authMessage({ code: 'user_already_exists' }));
    },

    logout: async () => {
      await clearPushToken().catch(() => {});
      await supabase.auth.signOut();
    },
  };
});

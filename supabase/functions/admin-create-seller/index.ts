/**
 * Creates a seller login + store. Called by the admin from the seller app (admin tabs).
 * Needs the server-side key (creating someone else's login), so it cannot run in the app.
 * Deployed with verify_jwt = false; the caller's login is checked here instead.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, env, json, serviceKey } from '../_shared/http.ts';

const normalizePhone = (s: string) => {
  const t = String(s ?? '').replace(/[\s\-()]/g, '');
  return t.startsWith('+') ? t : t.startsWith('994') ? `+${t}` : t.startsWith('0') ? `+994${t.slice(1)}` : `+994${t}`;
};
const phoneToEmail = (p: string) => `${p.slice(1)}@phone.halalgo.app`;

function randomPassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

interface Body {
  applicationId?: string;
  ownerName?: string;
  phone?: string;
  password?: string;
  storeName?: string;
  type?: 'RESTAURANT' | 'STORE';
  tags?: string[];
  address?: string;
  lat?: number;
  lng?: number;
  deliveryFee?: number;
  minOrder?: number;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST gözlənilir' }, 405);
  try {
    const url = env('SUPABASE_URL');
    const admin = createClient(url, serviceKey(), { auth: { persistSession: false, autoRefreshToken: false } });

    // 1) only an active ADMIN may call this
    const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    const { data: who } = await admin.auth.getUser(token);
    if (!who?.user) return json({ error: 'Daxil olun' }, 401);
    const { data: me } = await admin.from('profiles').select('role,status').eq('id', who.user.id).maybeSingle();
    if (me?.role !== 'ADMIN' || me?.status !== 'ACTIVE') return json({ error: 'Bu əməliyyata icazə yoxdur' }, 403);

    // 2) validate input
    const b = (await req.json()) as Body;
    const phone = normalizePhone(b.phone ?? '');
    if (!/^\+994\d{9}$/.test(phone)) return json({ error: 'Telefon nömrəsi düzgün deyil' }, 400);
    const ownerName = String(b.ownerName ?? '').trim().slice(0, 80);
    const storeName = String(b.storeName ?? '').trim().slice(0, 80);
    if (ownerName.length < 2 || storeName.length < 2) return json({ error: 'Ad və məkan adı tələb olunur' }, 400);
    if (b.password && String(b.password).length < 6) return json({ error: 'Şifrə ən azı 6 simvol olmalıdır' }, 400);
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return json({ error: 'Məkanın yeri düzgün deyil' }, 400);

    // 3) login: new account, or an existing seller with the same number (gets another store)
    let uid: string;
    let password: string | null = String(b.password || '') || randomPassword();
    const { data: existing } = await admin.from('profiles').select('id,role').eq('phone', phone).maybeSingle();
    if (existing) {
      if (existing.role !== 'SELLER') return json({ error: 'Bu nömrə başqa hesabda istifadə olunur' }, 409);
      uid = existing.id;
      password = null; // unchanged
    } else {
      const { data, error } = await admin.auth.admin.createUser({ email: phoneToEmail(phone), password, email_confirm: true, user_metadata: { name: ownerName } });
      if (error || !data.user) return json({ error: 'Hesab yaradılmadı: ' + (error?.message ?? '') }, 400);
      uid = data.user.id;
    }

    // 4) profile → SELLER, store, application → APPROVED (one database function)
    const { data: storeId, error } = await admin.rpc('service_create_seller_store', {
      p_owner: uid,
      p_owner_name: ownerName,
      p_store: {
        name: storeName,
        type: b.type === 'STORE' ? 'STORE' : 'RESTAURANT',
        tags: (Array.isArray(b.tags) ? b.tags : []).map((t) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 8),
        phone,
        address: String(b.address ?? '').trim().slice(0, 200),
        lat,
        lng,
        delivery_fee: Math.max(0, Math.min(10000, Math.round(Number(b.deliveryFee) || 0))),
        min_order: Math.max(0, Math.min(100000, Math.round(Number(b.minOrder) || 0))),
      },
      p_application: b.applicationId || null,
    });
    if (error) {
      if (!existing) await admin.auth.admin.deleteUser(uid).catch(() => {}); // don't leave a half-made login
      return json({ error: error.message }, 400);
    }
    return json({ storeId, phone, password });
  } catch (e) {
    return json({ error: 'Server xətası: ' + (e as Error).message }, 500);
  }
});

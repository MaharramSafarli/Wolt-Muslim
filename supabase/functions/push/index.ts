/**
 * Sends one notification to a phone through Firebase Cloud Messaging (HTTP v1, free).
 * Called by the database (trigger on `notifications` insert, via pg_net) — not by the apps.
 * Secrets: PUSH_SECRET (shared with the database), FCM_SERVICE_ACCOUNT (Firebase service-account JSON).
 * Deployed with verify_jwt = false; the shared secret is checked here instead.
 */
import { createClient } from 'npm:@supabase/supabase-js@2';
import { env, json, serviceKey } from '../_shared/http.ts';

interface ServiceAccount {
  project_id: string;
  client_email: string;
  private_key: string;
  token_uri?: string;
}

const b64url = (data: ArrayBuffer | Uint8Array | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

let cached: { token: string; exp: number } | null = null;

/** OAuth access token for FCM, signed with the service account's private key (RS256). */
async function accessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.exp - 60 > now) return cached.token;
  const tokenUri = sa.token_uri ?? 'https://oauth2.googleapis.com/token';
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claims = b64url(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: tokenUri, iat: now, exp: now + 3600 }));
  const pem = sa.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(`${header}.${claims}`));
  const r = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${header}.${claims}.${b64url(sig)}` }),
  });
  const d = (await r.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!d.access_token) throw new Error(`FCM token: ${d.error ?? r.status}`);
  cached = { token: d.access_token, exp: now + (d.expires_in ?? 3600) };
  return d.access_token;
}

/** constant-time comparison of the shared secret */
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let x = 0;
  for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return x === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const secret = Deno.env.get('PUSH_SECRET') ?? '';
  const given = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!secret || !same(given, secret)) return json({ error: 'unauthorized' }, 401);

  const raw = Deno.env.get('FCM_SERVICE_ACCOUNT');
  if (!raw) return json({ skipped: 'FCM_SERVICE_ACCOUNT not set' });
  const { token, user_id, title, body, order_id } = (await req.json()) as { token: string; user_id: string; title: string; body: string; order_id: string | null };
  if (!token) return json({ skipped: 'no token' });

  try {
    const sa = JSON.parse(raw) as ServiceAccount;
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${sa.project_id}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${await accessToken(sa)}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: {
          token,
          notification: { title, body },
          data: order_id ? { orderId: String(order_id) } : {},
          android: { priority: 'HIGH', notification: { channel_id: 'orders', sound: 'default' } },
        },
      }),
    });
    if (r.ok) return json({ sent: true });
    const err = await r.text();
    // the app was uninstalled or the token expired → forget it
    if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(err)) {
      const admin = createClient(env('SUPABASE_URL'), serviceKey(), { auth: { persistSession: false } });
      await admin.from('push_tokens').delete().eq('user_id', user_id).eq('token', token);
    }
    return json({ sent: false, status: r.status, error: err.slice(0, 300) });
  } catch (e) {
    return json({ sent: false, error: (e as Error).message }, 500);
  }
});

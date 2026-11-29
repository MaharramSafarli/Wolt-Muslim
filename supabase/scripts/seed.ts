/**
 * Creates (or updates) the admin account and, with --demo, demo stores and test accounts.
 * Uses the server-side key, so it runs only in GitHub Actions ("Deploy Supabase") or the tests.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… ADMIN_PHONE=+994501234567 ADMIN_PASSWORD='…' \
 *   npx tsx scripts/seed.ts [--demo]
 */
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
const demo = process.argv.includes('--demo');
const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const normalizePhone = (s: string) => {
  const t = s.replace(/[\s\-()]/g, '');
  return t.startsWith('+') ? t : t.startsWith('994') ? `+${t}` : t.startsWith('0') ? `+994${t.slice(1)}` : `+994${t}`;
};
const phoneToEmail = (p: string) => `${normalizePhone(p).slice(1)}@phone.halalgo.app`;

function check<T>(r: { data: T; error: { message: string } | null }, what: string): T {
  if (r.error) throw new Error(`${what}: ${r.error.message}`);
  return r.data;
}

/** Creates the login (or resets its password) and gives the profile its role. */
async function user(rawPhone: string, password: string, name: string, role: 'BUYER' | 'COURIER' | 'SELLER' | 'ADMIN', status: 'ACTIVE' | 'PENDING' = 'ACTIVE') {
  const phone = normalizePhone(rawPhone);
  const existing = check(await db.from('profiles').select('id').eq('phone', phone).maybeSingle(), 'find user');
  let id: string;
  if (existing) {
    id = existing.id;
    check(await db.auth.admin.updateUserById(id, { password }), 'update password');
  } else {
    const r = await db.auth.admin.createUser({ email: phoneToEmail(phone), password, email_confirm: true, user_metadata: { name, role: role === 'COURIER' ? 'COURIER' : 'BUYER' } });
    if (r.error || !r.data.user) throw new Error(`create ${phone}: ${r.error?.message}`);
    id = r.data.user.id;
  }
  if (role === 'ADMIN' || role === 'SELLER') check(await db.rpc('service_set_role', { p_user: id, p_role: role }), 'set role');
  check(await db.from('profiles').update({ name, status }).eq('id', id), 'profile');
  return id;
}

type Menu = Record<string, [string, number, string?][]>;
const stores: { name: string; description: string; type: 'RESTAURANT' | 'STORE'; tags: string[]; address: string; lat: number; lng: number; deliveryFee: number; minOrder: number; avgPrepMinutes: number; rating: number; ratingCount: number; menu: Menu }[] = [
  { name: 'Nəfis Kabab', description: 'Manqalda bişmiş kabablar və Azərbaycan mətbəxi', type: 'RESTAURANT', tags: ['Kabab', 'Azərbaycan mətbəxi'], address: 'Nizami küç. 45, Bakı', lat: 40.3777, lng: 49.8485, deliveryFee: 199, minOrder: 800, avgPrepMinutes: 20, rating: 9.2, ratingCount: 412,
    menu: { Kabablar: [['Lülə kabab', 850, 'Quzu ətindən, lavaş, soğan və sumaq ilə'], ['Tikə kabab', 1200, 'Marinadlı quzu əti'], ['Toyuq kababı', 750, 'Toyuq filesi, göyərti ilə']], 'İsti yeməklər': [['Şah plov', 1800, 'Qazmaqlı, quru meyvəli plov'], ['Yarpaq dolması', 1000, 'Qatıqla'], ['Piti', 1100]], İçkilər: [['Ayran', 200], ['Nar şirəsi', 350], ['Çay', 150]] } },
  { name: 'Burger Evi', description: 'Halal mal ətindən şirəli burgerlər', type: 'RESTAURANT', tags: ['Burger', 'Fast food'], address: '28 May küç. 12, Bakı', lat: 40.3795, lng: 49.8494, deliveryFee: 149, minOrder: 600, avgPrepMinutes: 15, rating: 8.9, ratingCount: 268,
    menu: { Burgerlər: [['Klassik burger', 790, 'Mal əti, cheddar, xiyar turşusu'], ['Dubl burger', 1190, 'İki kotlet, iki pendir'], ['Toyuq burger', 690]], Qəlyanaltılar: [['Kartof fri', 350], ['Soğan halqaları', 420]], İçkilər: [['Limonad', 300], ['Su 0.5 L', 100]] } },
  { name: 'Pizza Halal', description: 'Odun sobasında italyan pizzası', type: 'RESTAURANT', tags: ['Pizza', 'İtalyan'], address: 'Füzuli küç. 60, Bakı', lat: 40.3842, lng: 49.8587, deliveryFee: 199, minOrder: 1000, avgPrepMinutes: 18, rating: 9.0, ratingCount: 190,
    menu: { Pizzalar: [['Marqarita', 1100, 'Pomidor sousu, motsarella, reyhan'], ['Sucuqlu pizza', 1400], ['Toyuqlu BBQ', 1450]], Salatlar: [['Sezar toyuqla', 900]] } },
  { name: 'Qutab House', description: 'Ənənəvi qutablar və şirniyyatlar', type: 'RESTAURANT', tags: ['Azərbaycan mətbəxi', 'Səhər yeməyi'], address: 'Bülbül pr. 18, Bakı', lat: 40.3762, lng: 49.8565, deliveryFee: 99, minOrder: 500, avgPrepMinutes: 12, rating: 9.4, ratingCount: 533,
    menu: { Qutablar: [['Ətli qutab', 180], ['Göyərtili qutab', 150], ['Balqabaqlı qutab', 160]], Şirniyyat: [['Paxlava (4 ədəd)', 600], ['Şəkərbura (4 ədəd)', 500]] } },
  { name: 'Təzə Market', description: 'Gündəlik ərzaq, meyvə-tərəvəz, halal ət', type: 'STORE', tags: ['Market', 'Ərzaq'], address: 'Azadlıq pr. 95, Bakı', lat: 40.3955, lng: 49.8456, deliveryFee: 249, minOrder: 1000, avgPrepMinutes: 10, rating: 8.7, ratingCount: 120,
    menu: { 'Meyvə və tərəvəz': [['Pomidor 1 kq', 250], ['Xiyar 1 kq', 200], ['Alma (Quba) 1 kq', 220]], 'Süd məhsulları': [['Süd 1 L', 180], ['Qatıq 500 q', 150]], Çörək: [['Təndir çörəyi', 70], ['Lavaş', 50]] } },
  { name: 'Şirin Çörək', description: 'Təzə çörək, tortlar və pirojnalar', type: 'STORE', tags: ['Çörəkxana', 'Desert'], address: 'Səməd Vurğun küç. 34, Bakı', lat: 40.3818, lng: 49.8424, deliveryFee: 149, minOrder: 500, avgPrepMinutes: 8, rating: 9.1, ratingCount: 88,
    menu: { Tortlar: [['Napoleon (dilim)', 450], ['Şokoladlı tort (dilim)', 500]], Çörək: [['Baget', 120], ['Kruassan', 180]] } },
];

async function main() {
  const adminPhone = normalizePhone(process.env.ADMIN_PHONE ?? '+994500000000');
  const adminPassword = process.env.ADMIN_PASSWORD ?? (process.env.CI_TEST ? 'admin123' : '');
  if (adminPassword.length < 8 && !process.env.CI_TEST) throw new Error('Set ADMIN_PASSWORD (at least 8 characters)');
  await user(adminPhone, adminPassword, 'Admin', 'ADMIN');
  console.log('Admin:', adminPhone);
  if (!demo) return;

  const buyer = await user('+994501111111', 'buyer123', 'Aysel Məmmədova', 'BUYER');
  const hasAddr = check(await db.from('addresses').select('id').eq('user_id', buyer).limit(1), 'addresses');
  if (!hasAddr.length) check(await db.from('addresses').insert({ user_id: buyer, label: 'Ev', street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14, 3-cü mərtəbə', lat: 40.383, lng: 49.871 }), 'address');
  const courier = await user('+994502222222', 'courier123', 'Rəşad Əliyev', 'COURIER');
  check(await db.from('couriers').update({ lat: 40.38, lng: 49.852, is_online: false }).eq('id', courier), 'courier');
  await user('+994502222223', 'courier123', 'Elvin Quliyev', 'COURIER', 'PENDING');

  for (const [i, s] of stores.entries()) {
    const phone = `+99455333333${i}`;
    const owner = await user(phone, 'seller123', `${s.name} sahibi`, 'SELLER');
    const found = check(await db.from('stores').select('id').eq('owner_id', owner).eq('name', s.name).maybeSingle(), 'store');
    if (found) continue;
    const { menu, ...d } = s;
    const store = check(
      await db.from('stores').insert({
        owner_id: owner, name: d.name, description: d.description, type: d.type, tags: d.tags, address: d.address, lat: d.lat, lng: d.lng,
        delivery_fee: d.deliveryFee, min_order: d.minOrder, avg_prep_minutes: d.avgPrepMinutes, rating: d.rating, rating_count: d.ratingCount,
        phone, delivery_radius_km: 8, opens_at: '00:00', closes_at: '00:00', is_open: true, is_active: true,
      }).select('id').single(),
      'insert store',
    );
    let c = 0;
    for (const [catName, products] of Object.entries(menu)) {
      const cat = check(await db.from('menu_categories').insert({ store_id: store.id, name: catName, sort: c++ }).select('id').single(), 'category');
      check(
        await db.from('products').insert(products.map(([name, price, description], p) => ({ store_id: store.id, category_id: cat.id, name, price, description: description ?? '', sort: p }))),
        'products',
      );
    }
  }
  check(await db.from('promo_codes').upsert({ code: 'XOSGELDIN', percent_off: 20, min_subtotal: 1000, is_active: true }), 'promo');
  const apps = check(await db.from('partner_applications').select('id').eq('phone', '+994507777777'), 'applications');
  if (!apps.length) {
    check(await db.from('partner_applications').insert({ business_name: 'Dadlı Döner', contact_name: 'Kamran Hüseynov', phone: '+994507777777', address: 'Neftçilər pr. 100, Bakı', category: 'Restoran', message: 'Salam, döner restoranımızı əlavə etmək istəyirik.' }), 'application');
  }
  console.log('Demo data created.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

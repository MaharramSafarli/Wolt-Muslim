/**
 * Full order flow + cheating attempts against a real local Supabase (database, auth, REST API,
 * storage, Edge Function), using the exact code the apps use (packages/shared/src/ops.ts).
 * Run with:  npm test   (starts everything in Docker — see run.sh)
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { checkPromo, createSeller, hasActiveDelivery, insertOnly, orderAction, placeOrder, pushCourierLocation, rateOrder, setCourierOnline, setUserStatus, updateRow } from '../../packages/shared/src/ops';
import { fromRow } from '../../packages/shared/src/rows';
import { DEFAULT_TARIFF, courierPay, deliveryFee, storeCard, type DeliveryTariff } from '../../packages/shared/src/geo';
import type { Order } from '../../packages/shared/src/types';

const URL = process.env.SUPABASE_URL!;
const ANON = process.env.SUPABASE_ANON_KEY!;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const opts = { auth: { persistSession: false, autoRefreshToken: false } };
const service = createClient(URL, SERVICE, opts);
const email = (p: string) => `${p.replace('+', '')}@phone.halalgo.app`;

const ok = (m: string) => console.log(`  ✓ ${m}`);
function fail(m: string): never {
  throw new Error(m);
}

async function login(phone: string, password: string) {
  const sb = createClient(URL, ANON, opts);
  const { data, error } = await sb.auth.signInWithPassword({ email: email(phone), password });
  if (error) fail(`login ${phone}: ${error.message}`);
  return { sb, uid: data.user!.id };
}

/** The promise must reject (ops throw readable errors). Returns the message. */
async function denied(p: Promise<unknown>, what: string, expect?: RegExp) {
  try {
    await p;
  } catch (e) {
    const msg = (e as Error).message;
    if (expect && !expect.test(msg)) fail(`${what}: blocked, but with an unexpected message "${msg}"`);
    ok(`blocked: ${what}${expect ? ` ("${msg}")` : ''}`);
    return msg;
  }
  fail(`NOT blocked: ${what}`);
}

/** A raw query must fail with an error. */
async function deniedErr(q: PromiseLike<{ error: unknown }>, what: string) {
  const { error } = await q;
  if (error) return ok(`blocked: ${what}`);
  fail(`NOT blocked: ${what}`);
}

/** A raw query must fail or change/return no rows (RLS filters silently). */
async function deniedQ(q: PromiseLike<{ data: unknown; error: unknown }>, what: string) {
  const { data, error } = await q;
  if (error || data == null || (Array.isArray(data) && data.length === 0)) return ok(`blocked: ${what}`);
  fail(`NOT blocked: ${what} → ${JSON.stringify(data).slice(0, 200)}`);
}

async function notified(uid: string, title: string) {
  for (let i = 0; i < 10; i++) {
    const { data } = await service.from('notifications').select('id').eq('user_id', uid).eq('title', title);
    if (data?.length) return ok(`notification "${title}"`);
    await new Promise((r) => setTimeout(r, 200));
  }
  fail(`missing notification "${title}"`);
}

async function getOrder(sb: SupabaseClient, id: string) {
  const { data, error } = await sb.from('orders').select('*').eq('id', id).maybeSingle();
  if (error) fail(error.message);
  return data ? fromRow<Order>(data) : null;
}

async function storeByName(name: string) {
  const { data } = await service.from('stores').select('*').eq('name', name).single();
  return data!;
}
async function productByName(storeId: string, name: string) {
  const { data } = await service.from('products').select('*').eq('store_id', storeId).eq('name', name).single();
  return data!;
}

async function main() {
  const buyer = await login('+994501111111', 'buyer123');
  const seller = await login('+994553333330', 'seller123');
  const seller2 = await login('+994553333331', 'seller123');
  const courier = await login('+994502222222', 'courier123');
  const admin = await login('+994500000000', 'admin123');
  const anon = createClient(URL, ANON, opts);
  ok('signed in: buyer, sellers, courier, admin');

  const kabab = await storeByName('Nəfis Kabab');
  const burger = await storeByName('Burger Evi');
  const lule = await productByName(kabab.id, 'Lülə kabab');
  const ayran = await productByName(kabab.id, 'Ayran');
  const fri = await productByName(burger.id, 'Kartof fri');
  // the apps' row mapping: opening hours stay "HH:MM" text, store cards can be computed
  const card = storeCard(fromRow(kabab), { lat: 40.38, lng: 49.85 });
  if (typeof card.opensAt !== 'string' || typeof card.openNow !== 'boolean') fail('store row mapping broken');
  ok('store rows map correctly for the apps (hours, open now, fee, distance)');
  const home = { street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14', lat: 40.383, lng: 49.871 };

  // ---------------------------------------------------------------- registration
  const hacker = createClient(URL, ANON, opts);
  const su = await hacker.auth.signUp({ email: email('+994509999990'), password: 'secret123', options: { data: { name: 'Hack', role: 'SELLER' } } });
  if (su.error) fail(su.error.message);
  const { data: hp } = await hacker.from('profiles').select('role,status').single();
  if (hp?.role !== 'BUYER') fail(`self sign-up as seller gave role ${hp?.role}`);
  ok('blocked: self sign-up as seller (became a buyer)');
  await deniedQ(hacker.from('profiles').update({ role: 'ADMIN' }).eq('id', su.data.user!.id).select(), 'buyer making themselves admin');
  await deniedQ(hacker.from('profiles').update({ status: 'ACTIVE', phone: '+994500000000' }).eq('id', su.data.user!.id).select(), 'changing own status/phone');
  await updateRow(hacker, 'profiles', su.data.user!.id, { name: 'Yeni Ad' });
  ok('user can change own name');
  await denied(hacker.auth.signUp({ email: 'evil@example.com', password: 'secret123' }).then((r) => { if (r.error || !r.data.user) throw new Error(r.error?.message ?? 'x'); }), 'sign-up with a non-phone login');

  const pend = createClient(URL, ANON, opts);
  const ps = await pend.auth.signUp({ email: email('+994509999999'), password: 'secret123', options: { data: { name: 'Yeni Kuryer', role: 'COURIER', vehicle: 'BICYCLE' } } });
  if (ps.error) fail(ps.error.message);
  const pendingId = ps.data.user!.id;
  const { data: pp } = await pend.from('profiles').select('role,status').single();
  const { data: pc } = await pend.from('couriers').select('vehicle,is_online').single();
  if (pp?.role !== 'COURIER' || pp.status !== 'PENDING' || pc?.vehicle !== 'BICYCLE') fail('courier sign-up not pending');
  ok('courier sign-up waits for approval');
  await denied(setCourierOnline(pend, true), 'pending courier going online', /təsdiqlənməyib/);
  await deniedQ(pend.from('couriers').update({ is_online: true }).eq('id', pendingId).select(), 'courier row edited directly');

  // ---------------------------------------------------------------- partner form (no login)
  await insertOnly(anon, 'partner_applications', { businessName: 'Test Kafe', contactName: 'Anar', phone: '+994551112233', address: 'Bakı', category: 'Kafe', message: 'Salam' });
  ok('partner application sent without login');
  await deniedQ(anon.from('partner_applications').select('*'), 'guest reading applications');
  await deniedQ(buyer.sb.from('partner_applications').select('*'), 'buyer reading applications');
  await deniedErr(anon.from('partner_applications').insert({ business_name: 'X Kafe', contact_name: 'Anar', phone: '+994551112299', status: 'APPROVED' }), 'application sent as already approved');
  const { data: appRow } = await admin.sb.from('partner_applications').select('id,status').eq('business_name', 'Test Kafe').single();
  if (appRow?.status !== 'NEW') fail('admin cannot read application');
  ok('admin sees the application');

  // ---------------------------------------------------------------- store / menu rules
  await deniedQ(seller.sb.from('stores').update({ name: 'Hacked' }).eq('id', burger.id).select(), 'seller editing another store');
  await deniedQ(buyer.sb.from('products').update({ price: 1 }).eq('id', lule.id).select(), 'buyer changing a price');
  await deniedQ(seller2.sb.from('products').update({ price: 1 }).eq('id', lule.id).select(), 'another seller changing a price');
  await deniedQ(seller.sb.from('stores').update({ rating: 10 }).eq('id', kabab.id).select(), 'seller setting own rating');
  await deniedQ(seller.sb.from('stores').update({ owner_id: buyer.uid }).eq('id', kabab.id).select(), 'seller giving store away');
  await denied(updateRow(seller.sb, 'stores', kabab.id, { isActive: false }), 'seller re-activating/hiding store (admin only)');
  await deniedQ(seller.sb.from('products').insert({ store_id: kabab.id, category_id: (await productByName(burger.id, 'Kartof fri')).category_id, name: 'X', price: 100 }).select(), 'product in another store\'s category');
  await updateRow(seller.sb, 'stores', kabab.id, { isOpen: true, description: 'Ən dadlı kabablar' });
  ok('seller can edit own store');

  // ---------------------------------------------------------------- cheating on orders
  const fake = { buyer_id: buyer.uid, buyer: {}, store_id: kabab.id, seller_id: seller.uid, store: {}, items: [], subtotal: 1, delivery_fee: 0, discount: 0, total: 1, courier_earning: 0, address: home, distance_km: 1, travel_minutes: 1 };
  await deniedQ(buyer.sb.from('orders').insert(fake).select(), 'order inserted directly');
  await deniedQ(buyer.sb.from('orders').insert({ ...fake, status: 'DELIVERED' }).select(), 'order created as delivered');
  const raw = (items: unknown[], extra: Record<string, unknown> = {}) =>
    buyer.sb.rpc('place_order', { p_store_id: kabab.id, p_items: items, p_address: home, ...extra }).then((r) => {
      if (r.error) throw new Error(r.error.message);
      return r.data as { id: string };
    });
  await denied(raw([{ product_id: lule.id, quantity: -3 }]), 'negative quantity', /Miqdar/);
  await denied(raw([{ product_id: lule.id, quantity: 0.5 }, { product_id: lule.id, quantity: 0 }]), 'zero quantity', /Miqdar/);
  await denied(raw([{ product_id: fri.id, quantity: 3 }]), 'product from another store', /tapılmadı/);
  await denied(raw([{ product_id: 'not-a-uuid', quantity: 1 }]), 'invalid product id', /tapılmadı/);
  await denied(raw([{ product_id: ayran.id, quantity: 1 }]), 'below minimum order', /Minimum/);
  await denied(raw([{ product_id: lule.id, quantity: 1 }], { p_address: { street: 'Gəncə', lat: 40.68, lng: 46.36 } }), 'address outside delivery radius', /çatdırılma yoxdur/);
  await denied(placeOrder(seller.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home }), 'seller placing an order');
  await denied(checkPromo(buyer.sb, 'YOXDUR', 5000).then((r) => { if (!r.valid) throw new Error(r.message); }), 'unknown promo code');

  // the app sends a price — the server ignores it and uses the menu
  const cheat = await raw([{ product_id: lule.id, quantity: 2, price: 1, name: 'Pulsuz' }], { p_travel_minutes: 1, p_promo_code: null });
  const co = (await getOrder(buyer.sb, cheat.id))!;
  const fee = deliveryFee(DEFAULT_TARIFF, co.distanceKm);
  if (co.subtotal !== 2 * lule.price || co.items[0].price !== lule.price || co.items[0].name !== 'Lülə kabab') fail(`server used app prices: ${JSON.stringify(co.items)}`);
  if (co.total !== co.subtotal + co.deliveryFee - co.discount || Math.abs(co.deliveryFee - fee) > 10) fail('total/fee wrong');
  if (co.travelMinutes < 2) fail(`travel minutes not clamped: ${co.travelMinutes}`);
  ok(`prices come from the menu (sent 0,01 ₼, charged ${co.subtotal / 100} ₼; travel ${co.travelMinutes} min)`);
  await orderAction(buyer.sb, cheat.id, { action: 'cancel', by: 'BUYER' });

  // ---------------------------------------------------------------- real order
  await setCourierOnline(courier.sb, true, { lat: 40.38, lng: 49.852 });
  const promo = await checkPromo(buyer.sb, 'xosgeldin', 2550);
  if (!promo.valid) fail('promo should be valid');
  ok(`promo XOSGELDIN gives ${promo.discount} qəpik off`);
  const placed = await placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 3, note: 'Soğansız' }], address: home, promoCode: 'XOSGELDIN' });
  let o = (await getOrder(buyer.sb, placed.id))!;
  if (o.discount !== Math.round(o.subtotal * 0.2) || o.buyer.name !== 'Aysel Məmmədova' || o.store.name !== 'Nəfis Kabab') fail('order snapshot wrong');
  ok(`order #${placed.code} placed: total ${o.total}, ETA ${o.estimatedDeliveryAt?.toISOString()}`);
  await notified(seller.uid, `Yeni sifariş #${placed.code}`);

  await deniedQ(buyer.sb.from('orders').update({ status: 'DELIVERED' }).eq('id', placed.id).select(), 'buyer marking own order delivered');
  await deniedQ(buyer.sb.from('orders').update({ total: 1 }).eq('id', placed.id).select(), 'buyer changing the total');
  await denied(orderAction(seller2.sb, placed.id, { action: 'accept', prepMinutes: 10 }), 'another restaurant accepting the order');
  await denied(orderAction(courier.sb, placed.id, { action: 'accept', prepMinutes: 10 }), 'courier accepting for the restaurant');
  if (await getOrder(courier.sb, placed.id)) fail('courier sees order before restaurant accepts');
  ok('blocked: courier seeing order before restaurant accepts');
  if (await getOrder(seller2.sb, placed.id)) fail('other seller sees the order');
  ok('blocked: other restaurant seeing the order');
  await denied(orderAction(courier.sb, placed.id, { action: 'claim' }), 'claiming an order that is not accepted yet');

  await orderAction(seller.sb, placed.id, { action: 'accept', prepMinutes: 15 });
  await notified(buyer.uid, 'Sifarişiniz qəbul edildi');
  await denied(orderAction(buyer.sb, placed.id, { action: 'cancel', by: 'BUYER' }), 'buyer cancelling after acceptance', /ləğv etmək olmur/);
  await denied(orderAction(buyer.sb, placed.id, { action: 'cancel', by: 'ADMIN' }), 'buyer using admin cancel');

  const { data: pool } = await courier.sb.from('orders').select('id').is('courier_id', null).in('status', ['PREPARING', 'READY']);
  if (!pool?.some((x) => x.id === placed.id)) fail('not in courier pool');
  ok('order visible to approved couriers');
  const { data: pendPool } = await pend.from('orders').select('id').is('courier_id', null);
  if (pendPool?.length) fail('pending courier sees the pool');
  ok('blocked: unapproved courier seeing the pool');
  await denied(orderAction(pend, placed.id, { action: 'claim' }), 'unapproved courier taking the order');

  await orderAction(courier.sb, placed.id, { action: 'claim' });
  await notified(buyer.uid, 'Kuryer təyin edildi');
  await notified(seller.uid, `Sifariş #${placed.code}: kuryer təyin edildi`);
  if (!(await hasActiveDelivery(courier.sb, courier.uid))) fail('active delivery not found');
  await denied(orderAction(seller.sb, placed.id, { action: 'pickedUp' }), 'seller marking picked up');

  await pushCourierLocation(courier.sb, { lat: 40.379, lng: 49.85 });
  o = (await getOrder(buyer.sb, placed.id))!;
  if (o.courierLocation?.lat !== 40.379) fail('location not on order');
  ok(`buyer sees courier at ${o.courierLocation.lat},${o.courierLocation.lng}`);
  await deniedQ(buyer.sb.from('couriers').select('*'), 'buyer reading courier profiles');

  await orderAction(seller.sb, placed.id, { action: 'ready' });
  await notified(courier.uid, `Sifariş #${placed.code} hazırdır`);
  await orderAction(courier.sb, placed.id, { action: 'pickedUp' });
  await notified(buyer.uid, 'Kuryer yoldadır');
  await denied(orderAction(buyer.sb, placed.id, { action: 'delivered' }), 'buyer marking delivered');

  await new Promise((r) => setTimeout(r, 2100)); // location updates are throttled to one per 2 s
  await pushCourierLocation(courier.sb, { lat: 40.384, lng: 49.871 });
  await notified(buyer.uid, 'Kuryer yaxınlaşır');

  await orderAction(courier.sb, placed.id, { action: 'delivered' });
  await notified(buyer.uid, 'Sifariş çatdırıldı');
  await denied(rateOrder(buyer.sb, placed.id, { storeRating: 9 }), 'rating 9 of 5');
  await denied(rateOrder(seller.sb, placed.id, { storeRating: 5 }), 'seller rating own order');
  await rateOrder(buyer.sb, placed.id, { storeRating: 5, courierRating: 5, comment: 'Əla!' });
  await denied(rateOrder(buyer.sb, placed.id, { storeRating: 1 }), 'rating the same order twice', /Artıq/);
  const after = await storeByName('Nəfis Kabab');
  if (after.rating_count !== kabab.rating_count + 1) fail('store rating not updated');
  ok(`delivered and rated (store now ${after.rating} from ${after.rating_count})`);

  // ---------------------------------------------------------------- promo reuse + buyer cancel
  await denied(placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 2 }], address: home, promoCode: 'XOSGELDIN' }), 'using the welcome code twice', /artıq istifadə/);
  const second = await placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home });
  await denied(orderAction(hacker, second.id, { action: 'cancel', by: 'BUYER' }), "cancelling someone else's order");
  await orderAction(buyer.sb, second.id, { action: 'cancel', by: 'BUYER' });
  await notified(seller.uid, `Sifariş #${second.code} ləğv edildi`);

  // ---------------------------------------------------------------- one delivery at a time + race
  const third = await placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home });
  const fourth = await placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home });
  await orderAction(seller.sb, third.id, { action: 'accept', prepMinutes: 10 });
  await orderAction(seller.sb, fourth.id, { action: 'accept', prepMinutes: 10 });
  await setUserStatus(admin.sb, pendingId, 'ACTIVE');
  await notified(pendingId, 'Hesabınız təsdiqləndi');
  await setCourierOnline(pend, true, { lat: 40.38, lng: 49.85 });
  const race = await Promise.allSettled([orderAction(courier.sb, third.id, { action: 'claim' }), orderAction(pend, third.id, { action: 'claim' })]);
  if (race.filter((r) => r.status === 'fulfilled').length !== 1) fail(`race: ${race.map((r) => r.status).join(',')}`);
  ok('two couriers claiming at once: exactly one wins');
  const winner = (await getOrder(service, third.id))!.courierId === courier.uid ? courier.sb : pend;
  await denied(orderAction(winner, fourth.id, { action: 'claim' }), 'second delivery at the same time', /aktiv çatdırılma/);
  await orderAction(admin.sb, third.id, { action: 'cancel', by: 'ADMIN', reason: 'Test' });
  await notified(buyer.uid, 'Sifariş ləğv edildi');
  await orderAction(admin.sb, fourth.id, { action: 'cancel', by: 'ADMIN' });

  // ---------------------------------------------------------------- delivery tariff (admin panel)
  await deniedQ(buyer.sb.from('delivery_settings').update({ base_fee: 0 }).eq('id', true).select(), 'buyer changing delivery prices');
  await deniedQ(seller.sb.from('delivery_settings').update({ per_km_fee: 0 }).eq('id', true).select(), 'seller changing delivery prices');
  const newTariff: DeliveryTariff = { baseFee: 300, includedKm: 1, perKmFee: 100, maxFee: 2000, maxDistanceKm: 10, courierBase: 200, courierPerKm: 50 };
  await updateRow(admin.sb, 'delivery_settings', 'true', newTariff);
  const priced = await placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home });
  const po = (await getOrder(buyer.sb, priced.id))!;
  if (po.deliveryFee !== deliveryFee(newTariff, po.distanceKm) || Math.abs(po.courierEarning - courierPay(newTariff, po.distanceKm)) > 10) {
    fail(`tariff not applied: fee ${po.deliveryFee}, courier ${po.courierEarning}`);
  }
  ok(`admin tariff applied: ${po.distanceKm} km → customer ${po.deliveryFee}, courier ${po.courierEarning} qəpik`);
  await updateRow(admin.sb, 'delivery_settings', 'true', { maxDistanceKm: 0.5 });
  await denied(placeOrder(buyer.sb, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 1 }], address: home }), 'order beyond the maximum distance', /çatdırılma yoxdur/);
  await updateRow(admin.sb, 'delivery_settings', 'true', DEFAULT_TARIFF as unknown as Record<string, unknown>);
  await orderAction(buyer.sb, priced.id, { action: 'cancel', by: 'BUYER' });

  // ---------------------------------------------------------------- admin
  await denied(createSeller(buyer.sb, { ownerName: 'X', phone: '+994551119999', storeName: 'X Kafe', type: 'RESTAURANT', tags: [], address: 'Bakı', lat: 40.4, lng: 49.86, deliveryFee: 0, minOrder: 0 }), 'buyer creating a seller account', /icazə/);
  const created = await createSeller(admin.sb, { applicationId: appRow!.id, ownerName: 'Anar', phone: '0551112233', storeName: 'Test Kafe', type: 'RESTAURANT', tags: ['Kafe'], address: 'Bakı', lat: 40.4, lng: 49.86, deliveryFee: 199, minOrder: 500 });
  if (!created.password || created.phone !== '+994551112233') fail('seller login not created');
  const fresh = await login('+994551112233', created.password);
  const { data: myStore } = await fresh.sb.from('stores').select('id,name,is_open').eq('owner_id', fresh.uid);
  if (myStore?.[0]?.name !== 'Test Kafe' || myStore[0].is_open) fail('new seller has no (closed) store');
  const { data: appAfter } = await admin.sb.from('partner_applications').select('status,store_id').eq('id', appRow!.id).single();
  if (appAfter?.status !== 'APPROVED' || appAfter.store_id !== myStore[0].id) fail('application not approved');
  ok('admin created a seller account + store; seller can log in; application approved');
  const again = await createSeller(admin.sb, { ownerName: 'Anar', phone: '+994551112233', storeName: 'Test Kafe 2', type: 'STORE', tags: [], address: 'Bakı', lat: 40.4, lng: 49.86, deliveryFee: 0, minOrder: 0 });
  if (again.password !== null) fail('existing seller password should not change');
  ok('same number again → second store, password unchanged');
  await denied(createSeller(admin.sb, { ownerName: 'Xəyal', phone: '+994501111111', storeName: 'Buyer Kafe', type: 'RESTAURANT', tags: [], address: 'Bakı', lat: 40.4, lng: 49.86, deliveryFee: 0, minOrder: 0 }), "turning a customer's number into a seller", /başqa hesabda/);

  await denied(setUserStatus(buyer.sb, pendingId, 'BLOCKED'), 'buyer blocking a user');
  await denied(setUserStatus(admin.sb, admin.uid, 'BLOCKED'), 'blocking the admin', /Admin/);
  await deniedQ(buyer.sb.from('promo_codes').insert({ code: 'FREE', percent_off: 100 }).select(), 'buyer creating a promo code');
  await deniedQ(buyer.sb.from('promo_codes').select('*'), 'buyer listing promo codes');
  await deniedQ(buyer.sb.from('notifications').insert({ user_id: seller.uid, title: 'x', body: 'x' }).select(), 'random notification to someone');
  await deniedQ(buyer.sb.from('notifications').select('*').eq('user_id', seller.uid), "reading someone else's notifications");
  await deniedQ(buyer.sb.from('profiles').select('*').eq('id', seller.uid), "reading someone else's profile");
  await denied(buyer.sb.rpc('service_set_role', { p_user: buyer.uid, p_role: 'ADMIN' }).then((r) => { if (r.error) throw new Error(r.error.message); }), 'calling a server-only function');
  await deniedQ(anon.from('orders').select('*'), 'guest reading orders');

  // blocked users can no longer do anything
  await setUserStatus(admin.sb, su.data.user!.id, 'BLOCKED');
  await denied(placeOrder(hacker, { storeId: kabab.id, items: [{ productId: lule.id, quantity: 2 }], address: home }), 'blocked user placing an order', /bloklanıb/);

  // ---------------------------------------------------------------- photos (Supabase Storage)
  const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64'));
  const up = await seller.sb.storage.from('store-images').upload(`stores/${kabab.id}/test.png`, png, { contentType: 'image/png' });
  if (up.error) fail(`seller upload: ${up.error.message}`);
  const pub = await fetch(seller.sb.storage.from('store-images').getPublicUrl(`stores/${kabab.id}/test.png`).data.publicUrl);
  if (!pub.ok) fail(`public photo not readable: ${pub.status}`);
  ok('seller uploads a photo for own store; it is public');
  const bad = await seller.sb.storage.from('store-images').upload(`stores/${burger.id}/x.png`, png, { contentType: 'image/png' });
  if (!bad.error) fail("NOT blocked: upload into another store's folder");
  ok("blocked: upload into another store's folder");
  const bad2 = await buyer.sb.storage.from('store-images').upload(`stores/${kabab.id}/y.png`, png, { contentType: 'image/png' });
  if (!bad2.error) fail('NOT blocked: buyer uploading photos');
  ok('blocked: buyer uploading photos');

  console.log('\nAll checks passed.');
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error('\nFAILED:', e.message);
    process.exit(1);
  });

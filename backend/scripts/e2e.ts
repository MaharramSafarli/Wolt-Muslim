/**
 * End-to-end check of the full order flow against a running API with seed data:
 *   npm run db:seed && npm run dev   (in another terminal)
 *   npm run e2e
 */
import { io, type Socket } from 'socket.io-client';

const API = process.env.API_URL ?? 'http://localhost:4000';

async function call<T = any>(method: string, path: string, token?: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
  return json as T;
}

const login = (phone: string, password: string) => call<{ token: string; user: any }>('POST', '/auth/login', undefined, { phone, password });
const sock = (token: string) => io(API, { auth: { token }, transports: ['websocket'] });
const waitFor = <T = any>(s: Socket, event: string, pred: (d: any) => boolean = () => true, ms = 15000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error(`timeout waiting for ${event}`)), ms);
    const h = (d: any) => {
      if (pred(d)) {
        clearTimeout(t);
        s.off(event, h);
        resolve(d);
      }
    };
    s.on(event, h);
  });
const ok = (msg: string) => console.log(`  ✓ ${msg}`);

async function main() {
  const buyer = await login('0501111111', 'buyer123');
  const courier = await login('+994502222222', 'courier123');
  const seller = await login('+994553333330', 'seller123'); // Nəfis Kabab
  ok('logged in buyer, courier, seller');

  const bS = sock(buyer.token), cS = sock(courier.token), sS = sock(seller.token);
  await Promise.all([bS, cS, sS].map((s) => new Promise((r) => s.on('connect', r))));
  ok('sockets connected');

  // Courier goes online near the store
  await call('POST', '/courier/online', courier.token, { isOnline: true, lat: 40.38, lng: 49.852 });

  const store = (await call<any[]>('GET', '/stores')).find((s) => s.name === 'Nəfis Kabab');
  const detail = await call('GET', `/stores/${store.id}`);
  const products = detail.categories.flatMap((c: any) => c.products);
  const [addr] = await call<any[]>('GET', '/addresses', buyer.token);

  const promo = await call('POST', '/promo/validate', undefined, { code: 'xosgeldin', subtotal: 2550 });
  if (!promo.valid) throw new Error('promo should be valid');
  ok(`promo XOSGELDIN gives ${promo.discount} qəpik off`);

  const sellerNotif = waitFor(sS, 'notification', (n) => n.title.startsWith('Yeni sifariş'));
  const order = await call('POST', '/orders', buyer.token, {
    storeId: store.id,
    items: [{ productId: products[0].id, quantity: 3 }],
    address: { street: addr.street, details: addr.details, lat: addr.lat, lng: addr.lng },
    promoCode: 'XOSGELDIN',
  });
  ok(`order #${order.code} placed, total ${order.total}, ETA ${order.estimatedDeliveryAt}`);
  await sellerNotif;
  ok('seller got "new order" notification');

  bS.emit('order:subscribe', order.id);
  const buyerAccepted = waitFor(bS, 'notification', (n) => n.title === 'Sifarişiniz qəbul edildi');
  const offer = waitFor(cS, 'courier:offer', (d) => d.order.id === order.id);
  await call('POST', `/seller/orders/${order.id}/accept`, seller.token, { prepMinutes: 15 });
  await buyerAccepted;
  ok('seller accepted, buyer notified');

  await offer;
  ok('courier received dispatch offer');
  const assigned = waitFor(bS, 'notification', (n) => n.title === 'Kuryer təyin edildi');
  await call('POST', `/courier/offers/${order.id}/accept`, courier.token);
  await assigned;
  ok('courier accepted, buyer notified');

  const loc = waitFor(bS, 'courier:location', (d) => d.orderId === order.id);
  cS.emit('courier:location', { lat: 40.379, lng: 49.85 });
  const l = await loc;
  ok(`buyer sees live courier location ${l.lat},${l.lng} ETA ${l.estimatedDeliveryAt}`);

  await call('POST', `/seller/orders/${order.id}/ready`, seller.token);
  const onTheWay = waitFor(bS, 'notification', (n) => n.title === 'Kuryer yoldadır');
  await call('POST', `/courier/orders/${order.id}/picked-up`, courier.token);
  await onTheWay;
  ok('picked up, buyer notified');

  const arriving = waitFor(bS, 'notification', (n) => n.title === 'Kuryer yaxınlaşır');
  cS.emit('courier:location', { lat: addr.lat + 0.001, lng: addr.lng });
  await arriving;
  ok('"courier arriving" notification when close');

  const delivered = waitFor(bS, 'order:updated', (o) => o.id === order.id && o.status === 'DELIVERED');
  await call('POST', `/courier/orders/${order.id}/delivered`, courier.token);
  await delivered;
  ok('delivered');

  await call('POST', `/orders/${order.id}/rate`, buyer.token, { storeRating: 5, courierRating: 5, comment: 'Əla!' });
  ok('rated');

  const notifs = await call('GET', '/notifications', buyer.token);
  ok(`buyer has ${notifs.unread} unread notifications`);

  await call('POST', '/courier/online', courier.token, { isOnline: false });
  [bS, cS, sS].forEach((s) => s.close());
  console.log('\nAll checks passed.');
}

main().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});

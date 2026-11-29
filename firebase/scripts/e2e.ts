/**
 * Full order flow against the Auth + Firestore emulators, using the exact code the apps use
 * (packages/shared/src/ops.ts), so the security rules are tested too.   npm test
 */
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, createUserWithEmailAndPassword, getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import {
  Timestamp, collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, query, serverTimestamp, setDoc, updateDoc, where, type Firestore,
} from 'firebase/firestore';
import { checkPromo, createSellerStore, orderAction, placeOrder, pushCourierLocation, rateOrder, setUserStatus } from '../../packages/shared/src/ops';
import { createLoginForOther } from '../../packages/shared/src/adminAccount';
import type { Order, User } from '../../packages/shared/src/types';

const projectId = process.env.GCLOUD_PROJECT ?? 'demo-halalgo';
const options = { apiKey: 'demo', projectId, authDomain: `${projectId}.firebaseapp.com` };
let n = 0;
function client() {
  const app = initializeApp(options, `c${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  return { app, auth, db };
}
const email = (p: string) => `${p.replace('+', '')}@phone.halalgo.app`;
const ok = (m: string) => console.log(`  ✓ ${m}`);
async function denied(p: Promise<unknown>, what: string) {
  try {
    await p;
  } catch {
    return ok(`blocked: ${what}`);
  }
  throw new Error(`NOT blocked: ${what}`);
}
async function notified(db: Firestore, uid: string, title: string) {
  const s = await getDocs(query(collection(db, `users/${uid}/notifications`), where('title', '==', title)));
  if (s.empty) throw new Error(`missing notification "${title}"`);
  ok(`notification "${title}"`);
}
const getOrder = async (db: Firestore, id: string) => ({ id, ...((await getDoc(doc(db, 'orders', id))).data() as Order) });

async function main() {
  const buyer = client(), seller = client(), seller2 = client(), courier = client(), admin = client(), anon = client();
  const b = (await signInWithEmailAndPassword(buyer.auth, email('+994501111111'), 'buyer123')).user.uid;
  const s = (await signInWithEmailAndPassword(seller.auth, email('+994553333330'), 'seller123')).user.uid;
  await signInWithEmailAndPassword(seller2.auth, email('+994553333331'), 'seller123');
  const c = (await signInWithEmailAndPassword(courier.auth, email('+994502222222'), 'courier123')).user.uid;
  await signInWithEmailAndPassword(admin.auth, email('+994500000000'), 'admin123');
  ok('signed in: buyer, sellers, courier, admin');
  const buyerInfo = { id: b, name: 'Aysel Məmmədova', phone: '+994501111111' };

  // ---- registration rules
  const nu = await createUserWithEmailAndPassword(anon.auth, email('+994509999999'), 'secret123');
  await denied(setDoc(doc(anon.db, `users/${nu.user.uid}`), { name: 'Hack', phone: '+994509999999', role: 'SELLER', status: 'ACTIVE' }), 'self sign-up as seller');
  await denied(setDoc(doc(anon.db, `users/${nu.user.uid}`), { name: 'Hack', phone: '+994509999999', role: 'COURIER', status: 'ACTIVE' }), 'courier approving themselves');
  await setDoc(doc(anon.db, `users/${nu.user.uid}`), { name: 'Yeni Kuryer', phone: '+994509999999', role: 'COURIER', status: 'PENDING', createdAt: serverTimestamp() });
  await setDoc(doc(anon.db, `couriers/${nu.user.uid}`), { name: 'Yeni Kuryer', phone: '+994509999999', vehicle: 'BICYCLE', isOnline: false });
  await denied(updateDoc(doc(anon.db, `couriers/${nu.user.uid}`), { isOnline: true }), 'pending courier going online');
  await denied(updateDoc(doc(buyer.db, `users/${b}`), { role: 'ADMIN' }), 'buyer making themselves admin');
  ok('courier sign-up waits for approval');

  // ---- partner form (no login)
  const guest = client();
  await setDoc(doc(guest.db, 'partnerApplications/x1'), { businessName: 'Test Kafe', contactName: 'Anar', phone: '+994551112233', email: null, address: 'Bakı', category: 'Kafe', message: 'Salam', status: 'NEW', createdAt: serverTimestamp() });
  await denied(getDoc(doc(guest.db, 'partnerApplications/x1')), 'guest reading applications');
  ok('partner application sent without login');

  // ---- store / menu rules
  await denied(updateDoc(doc(seller.db, 'stores/demo-1'), { name: 'Hacked' }), 'seller editing another store');
  await denied(updateDoc(doc(buyer.db, 'stores/demo-0/products/c0p0'), { price: 1 }), 'buyer changing a price');
  await updateDoc(doc(seller.db, 'stores/demo-0'), { isOpen: true });
  ok('seller can edit own store');

  // ---- cheating on orders
  const counter = (await getDoc(doc(buyer.db, 'counters/orders'))).get('next') ?? 1001;
  const fake = { status: 'PLACED', buyerId: b, sellerId: s, storeId: 'demo-0', courierId: null, courier: null, courierLocation: null, items: [{ productId: 'c0p0', name: 'x', price: 1, quantity: 1, note: null }], subtotal: 900, deliveryFee: 0, discount: 0, total: 1, paymentMethod: 'CASH', storeRating: null, acceptedAt: null, deliveredAt: null, placedAt: serverTimestamp(), code: counter };
  await denied(setDoc(doc(buyer.db, 'orders/fake1'), fake), 'order with a wrong total');
  await denied(setDoc(doc(buyer.db, 'orders/fake2'), { ...fake, total: 900, status: 'DELIVERED' }), 'order created as delivered');
  await denied(setDoc(doc(buyer.db, 'orders/fake3'), { ...fake, total: 900, sellerId: c }), 'order sent to a fake seller');

  // ---- real order
  await updateDoc(doc(courier.db, `couriers/${c}`), { isOnline: true, lat: 40.38, lng: 49.852, lastSeenAt: serverTimestamp() });
  const promo = await checkPromo(buyer.db, 'xosgeldin', 2550);
  if (!promo.valid) throw new Error('promo should be valid');
  ok(`promo XOSGELDIN gives ${promo.discount} qəpik off`);
  const placed = await placeOrder(buyer.db, buyerInfo, {
    storeId: 'demo-0',
    items: [{ productId: 'c0p0', quantity: 3 }],
    address: { street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14', lat: 40.383, lng: 49.871 },
    promoCode: 'XOSGELDIN',
  });
  let o = await getOrder(buyer.db, placed.id);
  ok(`order #${placed.code} placed: total ${o.total}, ETA ${o.estimatedDeliveryAt?.toDate().toISOString()}`);
  await notified(seller.db, s, `Yeni sifariş #${placed.code}`);

  await denied(updateDoc(doc(buyer.db, 'orders', placed.id), { status: 'DELIVERED' }), 'buyer marking own order delivered');
  await denied(orderAction(seller2.db, placed.id, { action: 'accept', prepMinutes: 10 }), "another restaurant accepting the order");
  await denied(getDoc(doc(courier.db, 'orders', placed.id)), 'courier seeing order before restaurant accepts');

  await orderAction(seller.db, placed.id, { action: 'accept', prepMinutes: 15 });
  await notified(buyer.db, b, 'Sifarişiniz qəbul edildi');

  const pool = await getDocs(query(collection(courier.db, 'orders'), where('courierId', '==', null), where('status', 'in', ['PREPARING', 'READY'])));
  if (!pool.docs.some((d) => d.id === placed.id)) throw new Error('not in courier pool');
  ok('order visible to online couriers');
  await denied(orderAction(anon.db, placed.id, { action: 'claim', courier: { id: nu.user.uid, name: 'x', phone: 'x', vehicle: 'FOOT' } }), 'unapproved courier taking the order');

  await orderAction(courier.db, placed.id, { action: 'claim', courier: { id: c, name: 'Rəşad Əliyev', phone: '+994502222222', vehicle: 'SCOOTER', lat: 40.38, lng: 49.852 } });
  await notified(buyer.db, b, 'Kuryer təyin edildi');

  o = await getOrder(courier.db, placed.id);
  await pushCourierLocation(courier.db, c, { lat: 40.379, lng: 49.85 }, [o]);
  o = await getOrder(buyer.db, placed.id);
  if (o.courierLocation?.lat !== 40.379) throw new Error('location not on order');
  ok(`buyer sees courier at ${o.courierLocation.lat},${o.courierLocation.lng}`);

  await orderAction(seller.db, placed.id, { action: 'ready' });
  await notified(courier.db, c, `Sifariş #${placed.code} hazırdır`);
  await orderAction(courier.db, placed.id, { action: 'pickedUp' });
  await notified(buyer.db, b, 'Kuryer yoldadır');

  o = await getOrder(courier.db, placed.id);
  await pushCourierLocation(courier.db, c, { lat: 40.384, lng: 49.871 }, [o]);
  await notified(buyer.db, b, 'Kuryer yaxınlaşır');

  await orderAction(courier.db, placed.id, { action: 'delivered' });
  await notified(buyer.db, b, 'Sifariş çatdırıldı');
  await rateOrder(buyer.db, placed.id, { storeRating: 5, courierRating: 5, comment: 'Əla!' });
  await denied(rateOrder(buyer.db, placed.id, { storeRating: 1 }), 'rating the same order twice');
  ok('delivered and rated');

  // ---- buyer cancel
  const second = await placeOrder(buyer.db, buyerInfo, { storeId: 'demo-0', items: [{ productId: 'c0p1', quantity: 1 }], address: { street: 'Xətai pr. 20', lat: 40.383, lng: 49.871 } });
  await orderAction(buyer.db, second.id, { action: 'cancel', by: 'BUYER' });
  await notified(seller.db, s, `Sifariş #${second.code} ləğv edildi`);

  // ---- admin
  const created = await createLoginForOther(options, '+994551112233', 'temp1234', '127.0.0.1');
  if (!('uid' in created)) throw new Error('seller login not created');
  await createSellerStore(admin.db, created.uid, 'Anar', { applicationId: 'x1', storeName: 'Test Kafe', type: 'RESTAURANT', tags: [], address: 'Bakı', lat: 40.4, lng: 49.86, phone: '+994551112233', deliveryFee: 199, minOrder: 500 }, true);
  const fresh = client();
  await signInWithEmailAndPassword(fresh.auth, email('+994551112233'), 'temp1234');
  const myStore = await getDocs(query(collection(fresh.db, 'stores'), where('ownerId', '==', created.uid)));
  if (myStore.empty) throw new Error('new seller has no store');
  ok('admin created a seller account + store; seller can log in');
  if (admin.auth.currentUser?.email !== email('+994500000000')) throw new Error('admin session lost');
  ok('admin stayed logged in');

  const pending = (await getDoc(doc(admin.db, 'users', nu.user.uid))).data() as User;
  await setUserStatus(admin.db, nu.user.uid, 'ACTIVE', pending);
  await notified(anon.db, nu.user.uid, 'Hesabınız təsdiqləndi');
  await denied(setUserStatus(buyer.db, nu.user.uid, 'BLOCKED', pending), 'buyer blocking a user');
  await denied(setDoc(doc(buyer.db, 'promoCodes/FREE'), { percentOff: 100, minSubtotal: 0, isActive: true }), 'buyer creating a promo code');
  await denied(setDoc(doc(buyer.db, `users/${s}/notifications/spam`), { title: 'x', body: 'x', orderId: null, read: false, createdAt: serverTimestamp() }), 'random notification to someone');

  void Timestamp;
  for (const x of [buyer, seller, seller2, courier, admin, anon, guest, fresh]) await deleteApp(x.app as FirebaseApp);
  console.log('\nAll checks passed.');
  process.exit(0);
}

main().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});

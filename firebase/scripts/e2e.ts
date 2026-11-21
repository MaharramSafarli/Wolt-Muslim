/**
 * Full order flow against the emulators, using the same client SDK as the apps,
 * so security rules are tested too:  npm test
 */
import { initializeApp, deleteApp, type FirebaseApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, onSnapshot, serverTimestamp, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, httpsCallable } from 'firebase/functions';

const projectId = process.env.GCLOUD_PROJECT ?? 'demo-halalgo';
let n = 0;
function client(name: string) {
  const app = initializeApp({ apiKey: 'demo', projectId, authDomain: `${projectId}.firebaseapp.com` }, `${name}-${n++}`);
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  const db = getFirestore(app);
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
  const fns = getFunctions(app, 'europe-west1');
  connectFunctionsEmulator(fns, '127.0.0.1', 5001);
  const call = <T = any>(fn: string, data?: unknown) => httpsCallable(fns, fn)(data).then((r) => r.data as T);
  return { app, auth, db, call };
}
const email = (p: string) => `${p.replace('+', '')}@phone.halalgo.app`;
const ok = (m: string) => console.log(`  ✓ ${m}`);
async function expectDenied(p: Promise<unknown>, what: string) {
  try {
    await p;
  } catch (e) {
    ok(`denied: ${what}`);
    return;
  }
  throw new Error(`expected denial: ${what}`);
}
const waitFor = <T>(db: Firestore, path: string, pred: (d: any) => boolean, ms = 20000) =>
  new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => (unsub(), reject(new Error(`timeout waiting on ${path}`))), ms);
    const unsub = onSnapshot(doc(db, path), (s) => {
      if (s.exists() && pred(s.data())) {
        clearTimeout(t);
        unsub();
        resolve(s.data() as T);
      }
    });
  });
const notified = async (db: Firestore, uid: string, title: string) => {
  for (let i = 0; i < 40; i++) {
    const s = await getDocs(query(collection(db, `users/${uid}/notifications`), where('title', '==', title)));
    if (!s.empty) return ok(`notification "${title}"`);
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`missing notification "${title}"`);
};

async function main() {
  const buyer = client('buyer');
  const seller = client('seller');
  const courier = client('courier');
  const admin = client('admin');
  const anon = client('anon');
  const b = (await signInWithEmailAndPassword(buyer.auth, email('+994501111111'), 'buyer123')).user.uid;
  const s = (await signInWithEmailAndPassword(seller.auth, email('+994553333330'), 'seller123')).user.uid;
  const c = (await signInWithEmailAndPassword(courier.auth, email('+994502222222'), 'courier123')).user.uid;
  await signInWithEmailAndPassword(admin.auth, email('+994500000000'), 'admin123');
  ok('signed in: buyer, seller, courier, admin');

  // ---- security rules
  await expectDenied(setDoc(doc(buyer.db, 'orders/fake'), { buyerId: b }), 'buyer writing an order directly');
  await expectDenied(updateDoc(doc(buyer.db, `users/${b}`), { role: 'ADMIN' }), 'buyer making themselves admin');
  await expectDenied(updateDoc(doc(seller.db, 'stores/demo-1'), { name: 'Hacked' }), 'seller editing another store');
  await expectDenied(getDoc(doc(buyer.db, 'promoCodes/XOSGELDIN')), 'buyer reading promo codes');
  await updateDoc(doc(seller.db, 'stores/demo-0'), { isOpen: true });
  ok('seller can update own store');

  // ---- registration
  const newUser = await createUserWithEmailAndPassword(anon.auth, email('+994509999999'), 'secret123');
  await expectDenied(setDoc(doc(anon.db, `users/${newUser.user.uid}`), { name: 'Hack', phone: '+994509999999', role: 'SELLER', status: 'ACTIVE' }), 'self sign-up as seller');
  await setDoc(doc(anon.db, `users/${newUser.user.uid}`), { name: 'Yeni Kuryer', phone: '+994509999999', role: 'COURIER', status: 'PENDING', createdAt: serverTimestamp() });
  await setDoc(doc(anon.db, `couriers/${newUser.user.uid}`), { name: 'Yeni Kuryer', phone: '+994509999999', vehicle: 'BICYCLE', isOnline: false });
  await expectDenied(updateDoc(doc(anon.db, `couriers/${newUser.user.uid}`), { isOnline: true }), 'pending courier going online');
  ok('courier self sign-up (pending)');

  await setDoc(doc(anon.db, 'partnerApplications/x1'), { businessName: 'Test Kafe', contactName: 'Anar', phone: '+994551112233', email: null, address: 'Bakı', category: 'Kafe', message: 'Salam', status: 'NEW', createdAt: serverTimestamp() });
  ok('partner application submitted');

  // ---- courier online
  await updateDoc(doc(courier.db, `couriers/${c}`), { isOnline: true, lat: 40.38, lng: 49.852, lastSeenAt: serverTimestamp() });

  // ---- order
  const promo = await buyer.call('validatePromo', { code: 'xosgeldin', subtotal: 2550 });
  if (!promo.valid) throw new Error('promo invalid');
  ok(`promo gives ${promo.discount} qəpik off`);
  const placed = await buyer.call<{ id: string; code: number }>('placeOrder', {
    storeId: 'demo-0',
    items: [{ productId: 'c0p0', quantity: 3 }],
    address: { street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14', lat: 40.383, lng: 49.871 },
    promoCode: 'XOSGELDIN',
  });
  const orderPath = `orders/${placed.id}`;
  const o1 = (await getDoc(doc(buyer.db, orderPath))).data()!;
  ok(`order #${placed.code} placed, total ${o1.total}, ETA ${o1.estimatedDeliveryAt.toDate().toISOString()}`);
  await notified(seller.db, s, `Yeni sifariş #${placed.code}`);
  await expectDenied(getDoc(doc(courier.db, orderPath)), 'courier reading order before seller accepts');
  await expectDenied(seller.call('orderAction', { action: 'claim', orderId: placed.id }), 'seller claiming as courier');

  await seller.call('orderAction', { action: 'accept', orderId: placed.id, prepMinutes: 15 });
  await notified(buyer.db, b, 'Sifarişiniz qəbul edildi');
  await notified(courier.db, c, 'Yeni çatdırılma');

  const pool = await getDocs(query(collection(courier.db, 'orders'), where('courierId', '==', null), where('status', 'in', ['PREPARING', 'READY'])));
  if (!pool.docs.some((d) => d.id === placed.id)) throw new Error('order not in courier pool');
  ok('order visible in courier pool');

  await courier.call('orderAction', { action: 'claim', orderId: placed.id });
  await notified(buyer.db, b, 'Kuryer təyin edildi');

  await updateDoc(doc(courier.db, `couriers/${c}`), { lat: 40.379, lng: 49.85, lastSeenAt: serverTimestamp() });
  const live = await waitFor<any>(buyer.db, orderPath, (o) => o.courierLocation?.lat === 40.379);
  ok(`buyer sees courier at ${live.courierLocation.lat},${live.courierLocation.lng}`);

  await seller.call('orderAction', { action: 'ready', orderId: placed.id });
  await courier.call('orderAction', { action: 'pickedUp', orderId: placed.id });
  await notified(buyer.db, b, 'Kuryer yoldadır');

  await updateDoc(doc(courier.db, `couriers/${c}`), { lat: 40.384, lng: 49.871, lastSeenAt: serverTimestamp() });
  await notified(buyer.db, b, 'Kuryer yaxınlaşır');

  await courier.call('orderAction', { action: 'delivered', orderId: placed.id });
  await waitFor(buyer.db, orderPath, (o) => o.status === 'DELIVERED');
  await notified(buyer.db, b, 'Sifariş çatdırıldı');
  await buyer.call('rateOrder', { orderId: placed.id, storeRating: 5, courierRating: 5, comment: 'Əla!' });
  ok('delivered and rated');

  // ---- admin
  const created = await admin.call<{ storeId: string; tempPassword: string }>('createSeller', {
    applicationId: 'x1', ownerName: 'Anar', phone: '+994551112233', storeName: 'Test Kafe', address: 'Bakı', lat: 40.4, lng: 49.86,
  });
  const fresh = client('newseller');
  await signInWithEmailAndPassword(fresh.auth, email('+994551112233'), created.tempPassword);
  ok(`admin created seller; seller logs in with temp password`);
  await admin.call('setUserStatus', { uid: newUser.user.uid, status: 'ACTIVE' });
  await notified(anon.db, newUser.user.uid, 'Hesabınız təsdiqləndi');
  await expectDenied(buyer.call('createSeller', { ownerName: 'x', phone: '+994551112299', storeName: 'x', address: 'xxx', lat: 1, lng: 1 }), 'buyer calling admin function');

  await updateDoc(doc(courier.db, `couriers/${c}`), { isOnline: false });
  for (const x of [buyer, seller, courier, admin, anon, fresh]) await deleteApp(x.app as FirebaseApp);
  console.log('\nAll checks passed.');
  process.exit(0);
}

main().catch((e) => {
  console.error('\nFAILED:', e.message);
  process.exit(1);
});

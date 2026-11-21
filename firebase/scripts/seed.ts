/**
 * Creates the admin account and (optionally) demo data.
 *
 * Emulator:   npm test               (seeds automatically)
 * Real project:
 *   GOOGLE_APPLICATION_CREDENTIALS=service-account.json \
 *   ADMIN_PHONE=+994501234567 ADMIN_PASSWORD='strong-password' \
 *   npx tsx scripts/seed.ts [--demo]
 */
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';

const emulator = !!process.env.FIRESTORE_EMULATOR_HOST;
const demo = emulator || process.argv.includes('--demo');
initializeApp(emulator ? { projectId: process.env.GCLOUD_PROJECT ?? 'demo-halalgo' } : undefined);
const db = getFirestore();
const auth = getAuth();

const normalizePhone = (s: string) => {
  const t = s.replace(/[\s\-()]/g, '');
  return t.startsWith('+') ? t : t.startsWith('994') ? `+${t}` : t.startsWith('0') ? `+994${t.slice(1)}` : `+994${t}`;
};
const phoneToEmail = (p: string) => `${normalizePhone(p).slice(1)}@phone.halalgo.app`;

async function user(rawPhone: string, password: string, name: string, role: string, status = 'ACTIVE') {
  const phone = normalizePhone(rawPhone);
  const email = phoneToEmail(phone);
  let uid: string;
  try {
    uid = (await auth.getUserByEmail(email)).uid;
  } catch {
    uid = (await auth.createUser({ email, password, displayName: name })).uid;
  }
  await db.doc(`users/${uid}`).set({ name, phone, role, status, createdAt: FieldValue.serverTimestamp() }, { merge: true });
  return uid;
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
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'admin123';
  if (!emulator && !process.env.ADMIN_PASSWORD) throw new Error('Set ADMIN_PASSWORD for a real project');
  await user(adminPhone, adminPassword, 'Admin', 'ADMIN');
  console.log('Admin:', adminPhone);
  if (!demo) return;

  const buyer = await user('+994501111111', 'buyer123', 'Aysel Məmmədova', 'BUYER');
  await db.doc(`users/${buyer}/addresses/home`).set({ label: 'Ev', street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14, 3-cü mərtəbə', lat: 40.383, lng: 49.871, createdAt: FieldValue.serverTimestamp() });
  const courier = await user('+994502222222', 'courier123', 'Rəşad Əliyev', 'COURIER');
  await db.doc(`couriers/${courier}`).set({ name: 'Rəşad Əliyev', phone: '+994502222222', vehicle: 'SCOOTER', isOnline: false, lat: 40.38, lng: 49.852, heading: null, lastSeenAt: null });
  const pending = await user('+994502222223', 'courier123', 'Elvin Quliyev', 'COURIER', 'PENDING');
  await db.doc(`couriers/${pending}`).set({ name: 'Elvin Quliyev', phone: '+994502222223', vehicle: 'BICYCLE', isOnline: false });

  for (const [i, s] of stores.entries()) {
    const phone = `+99455333333${i}`;
    const owner = await user(phone, 'seller123', `${s.name} sahibi`, 'SELLER');
    const { menu, ...data } = s;
    const storeRef = db.doc(`stores/demo-${i}`);
    await storeRef.set({ ...data, ownerId: owner, phone, logoUrl: null, coverUrl: null, deliveryRadiusKm: 8, opensAt: '00:00', closesAt: '00:00', isOpen: true, isActive: true, createdAt: FieldValue.serverTimestamp() });
    let c = 0;
    for (const [catName, products] of Object.entries(menu)) {
      const catRef = storeRef.collection('categories').doc(`c${c}`);
      await catRef.set({ name: catName, sort: c });
      for (const [p, [name, price, description]] of products.entries()) {
        await storeRef.collection('products').doc(`c${c}p${p}`).set({ categoryId: catRef.id, name, price, description: description ?? '', imageUrl: null, isAvailable: true, sort: p });
      }
      c++;
    }
  }
  await db.doc('promoCodes/XOSGELDIN').set({ percentOff: 20, minSubtotal: 1000, isActive: true, createdAt: FieldValue.serverTimestamp() });
  await db.collection('partnerApplications').add({ businessName: 'Dadlı Döner', contactName: 'Kamran Hüseynov', phone: '+994507777777', email: null, address: 'Neftçilər pr. 100, Bakı', category: 'Restoran', message: 'Salam, döner restoranımızı əlavə etmək istəyirik.', status: 'NEW', createdAt: FieldValue.serverTimestamp() });
  console.log('Demo data created.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});

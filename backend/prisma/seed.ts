/* Demo data: one account per role + several Baku restaurants and stores. */
import { PrismaClient, type StoreType } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

type SeedStore = {
  name: string;
  description: string;
  type: StoreType;
  tags: string[];
  address: string;
  lat: number;
  lng: number;
  deliveryFee: number;
  minOrder: number;
  avgPrepMinutes: number;
  rating: number;
  ratingCount: number;
  menu: Record<string, [name: string, price: number, description?: string][]>;
};

const stores: SeedStore[] = [
  {
    name: 'Nəfis Kabab',
    description: 'Manqalda bişmiş kabablar və Azərbaycan mətbəxi',
    type: 'RESTAURANT',
    tags: ['Kabab', 'Azərbaycan mətbəxi'],
    address: 'Nizami küç. 45, Bakı',
    lat: 40.3777,
    lng: 49.8485,
    deliveryFee: 199,
    minOrder: 800,
    avgPrepMinutes: 20,
    rating: 9.2,
    ratingCount: 412,
    menu: {
      Kabablar: [
        ['Lülə kabab', 850, 'Quzu ətindən, lavaş, soğan və sumaq ilə'],
        ['Tikə kabab', 1200, 'Marinadlı quzu əti'],
        ['Toyuq kababı', 750, 'Toyuq filesi, göyərti ilə'],
        ['Tava kabab', 900],
      ],
      'İsti yeməklər': [
        ['Şah plov', 1800, 'Qazmaqlı, quru meyvəli plov'],
        ['Yarpaq dolması', 1000, 'Qatıqla'],
        ['Piti', 1100],
      ],
      İçkilər: [
        ['Ayran', 200],
        ['Şirə (nar)', 350],
        ['Armudu stəkanda çay', 150],
      ],
    },
  },
  {
    name: 'Burger Evi',
    description: 'Halal mal ətindən şirəli burgerlər',
    type: 'RESTAURANT',
    tags: ['Burger', 'Fast food'],
    address: '28 May küç. 12, Bakı',
    lat: 40.3795,
    lng: 49.8494,
    deliveryFee: 149,
    minOrder: 600,
    avgPrepMinutes: 15,
    rating: 8.9,
    ratingCount: 268,
    menu: {
      Burgerlər: [
        ['Klassik burger', 790, 'Mal əti, cheddar, xiyar turşusu'],
        ['Dubl burger', 1190, 'İki kotlet, iki pendir'],
        ['Toyuq burger', 690, 'Xırtıldayan toyuq'],
      ],
      Qəlyanaltılar: [
        ['Kartof fri', 350],
        ['Soğan halqaları', 420],
      ],
      İçkilər: [
        ['Limonad', 300],
        ['Su 0.5 L', 100],
      ],
    },
  },
  {
    name: 'Pizza Halal',
    description: 'Odun sobasında italyan pizzası',
    type: 'RESTAURANT',
    tags: ['Pizza', 'İtalyan'],
    address: 'Füzuli küç. 60, Bakı',
    lat: 40.3842,
    lng: 49.8587,
    deliveryFee: 199,
    minOrder: 1000,
    avgPrepMinutes: 18,
    rating: 9.0,
    ratingCount: 190,
    menu: {
      Pizzalar: [
        ['Marqarita', 1100, 'Pomidor sousu, motsarella, reyhan'],
        ['Sucuqlu pizza', 1400, 'Halal mal əti sucuğu'],
        ['Toyuqlu BBQ', 1450],
        ['Tərəvəzli', 1200],
      ],
      Salatlar: [['Sezar toyuqla', 900]],
      Desertlər: [['Tiramisu (spirtsiz)', 650]],
    },
  },
  {
    name: 'Qutab House',
    description: 'Ənənəvi qutablar və şirniyyatlar',
    type: 'RESTAURANT',
    tags: ['Azərbaycan mətbəxi', 'Səhər yeməyi'],
    address: 'Bülbül pr. 18, Bakı',
    lat: 40.3762,
    lng: 49.8565,
    deliveryFee: 99,
    minOrder: 500,
    avgPrepMinutes: 12,
    rating: 9.4,
    ratingCount: 533,
    menu: {
      Qutablar: [
        ['Ətli qutab', 180],
        ['Göyərtili qutab', 150],
        ['Balqabaqlı qutab', 160],
      ],
      Şirniyyat: [
        ['Paxlava (4 ədəd)', 600],
        ['Şəkərbura (4 ədəd)', 500],
      ],
    },
  },
  {
    name: 'Təzə Market',
    description: 'Gündəlik ərzaq, meyvə-tərəvəz, halal ət',
    type: 'STORE',
    tags: ['Market', 'Ərzaq'],
    address: 'Azadlıq pr. 95, Bakı',
    lat: 40.3955,
    lng: 49.8456,
    deliveryFee: 249,
    minOrder: 1000,
    avgPrepMinutes: 10,
    rating: 8.7,
    ratingCount: 120,
    menu: {
      'Meyvə və tərəvəz': [
        ['Pomidor 1 kq', 250],
        ['Xiyar 1 kq', 200],
        ['Alma (Quba) 1 kq', 220],
      ],
      'Süd məhsulları': [
        ['Süd 1 L', 180],
        ['Qatıq 500 q', 150],
        ['Pendir (motal) 300 q', 550],
      ],
      Çörək: [
        ['Təndir çörəyi', 70],
        ['Lavaş', 50],
      ],
    },
  },
  {
    name: 'Şirin Çörək',
    description: 'Təzə çörək, tortlar və pirojnalar',
    type: 'STORE',
    tags: ['Çörəkxana', 'Desert'],
    address: 'Səməd Vurğun küç. 34, Bakı',
    lat: 40.3818,
    lng: 49.8424,
    deliveryFee: 149,
    minOrder: 500,
    avgPrepMinutes: 8,
    rating: 9.1,
    ratingCount: 88,
    menu: {
      Tortlar: [
        ['Napoleon (dilim)', 450],
        ['Şokoladlı tort (dilim)', 500],
      ],
      Çörək: [
        ['Baget', 120],
        ['Kruassan', 180],
      ],
    },
  },
];

async function main() {
  const hash = (p: string) => bcrypt.hash(p, 10);

  await prisma.notification.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.product.deleteMany();
  await prisma.menuCategory.deleteMany();
  await prisma.store.deleteMany();
  await prisma.address.deleteMany();
  await prisma.courierProfile.deleteMany();
  await prisma.sellerApplication.deleteMany();
  await prisma.promoCode.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.create({ data: { name: 'Admin', phone: '+994500000000', role: 'ADMIN', passwordHash: await hash('admin123') } });
  const buyer = await prisma.user.create({
    data: { name: 'Aysel Məmmədova', phone: '+994501111111', role: 'BUYER', passwordHash: await hash('buyer123') },
  });
  await prisma.address.create({
    data: { userId: buyer.id, label: 'Ev', street: 'Xətai pr. 20, Bakı', details: 'Mənzil 14, 3-cü mərtəbə', lat: 40.3830, lng: 49.8710 },
  });
  await prisma.user.create({
    data: {
      name: 'Rəşad Əliyev',
      phone: '+994502222222',
      role: 'COURIER',
      passwordHash: await hash('courier123'),
      courier: { create: { vehicle: 'SCOOTER', lat: 40.3800, lng: 49.8520 } },
    },
  });
  await prisma.user.create({
    data: {
      name: 'Elvin Quliyev',
      phone: '+994502222223',
      role: 'COURIER',
      status: 'PENDING',
      passwordHash: await hash('courier123'),
      courier: { create: { vehicle: 'BICYCLE' } },
    },
  });

  for (const [i, s] of stores.entries()) {
    const owner = await prisma.user.create({
      data: {
        name: `${s.name} sahibi`,
        phone: `+99455333333${i}`,
        role: 'SELLER',
        passwordHash: await hash('seller123'),
      },
    });
    const { menu, ...storeData } = s;
    const store = await prisma.store.create({
      data: { ...storeData, ownerId: owner.id, phone: owner.phone, opensAt: '00:00', closesAt: '00:00' },
    });
    let catSort = 0;
    for (const [catName, products] of Object.entries(menu)) {
      const cat = await prisma.menuCategory.create({ data: { storeId: store.id, name: catName, sort: catSort++ } });
      await prisma.product.createMany({
        data: products.map(([name, price, description], idx) => ({
          storeId: store.id,
          categoryId: cat.id,
          name,
          price,
          description: description ?? '',
          sort: idx,
        })),
      });
    }
  }

  await prisma.sellerApplication.create({
    data: {
      businessName: 'Dadlı Döner',
      contactName: 'Kamran Hüseynov',
      phone: '+994507777777',
      address: 'Neftçilər pr. 100, Bakı',
      category: 'Restoran',
      message: 'Salam, döner restoranımızı platformaya əlavə etmək istəyirik.',
    },
  });

  await prisma.promoCode.create({ data: { code: 'XOSGELDIN', percentOff: 20, minSubtotal: 1000 } });

  console.log('Seed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

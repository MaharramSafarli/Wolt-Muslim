export type Role = 'BUYER' | 'COURIER' | 'SELLER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'BLOCKED';
export type OrderStatus = 'PLACED' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED' | 'REJECTED';
export type Vehicle = 'BICYCLE' | 'SCOOTER' | 'CAR' | 'FOOT';

export interface User {
  id: string;
  name: string;
  phone: string;
  email?: string | null;
  role: Role;
  status: UserStatus;
  createdAt: string;
}

export interface StoreCard {
  id: string;
  name: string;
  description: string;
  type: 'RESTAURANT' | 'STORE';
  tags: string[];
  logoUrl: string | null;
  coverUrl: string | null;
  address: string;
  lat: number;
  lng: number;
  phone: string | null;
  rating: number;
  ratingCount: number;
  minOrder: number;
  opensAt: string;
  closesAt: string;
  distanceKm: number;
  deliveryFee: number;
  etaRange: [number, number];
  isOpenNow: boolean;
  delivers: boolean;
}

export interface Product {
  id: string;
  storeId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sort: number;
}

export interface MenuCategory {
  id: string;
  name: string;
  sort: number;
  products: Product[];
}

export interface StoreDetail extends StoreCard {
  categories: MenuCategory[];
}

export interface SellerStore {
  id: string;
  name: string;
  description: string;
  type: 'RESTAURANT' | 'STORE';
  tags: string[];
  logoUrl: string | null;
  coverUrl: string | null;
  phone: string | null;
  address: string;
  lat: number;
  lng: number;
  deliveryFee: number;
  minOrder: number;
  avgPrepMinutes: number;
  opensAt: string;
  closesAt: string;
  isOpen: boolean;
  isActive: boolean;
  rating: number;
  ratingCount: number;
}

export interface Address {
  id: string;
  label: string;
  street: string;
  details?: string | null;
  lat: number;
  lng: number;
}

export interface OrderItem {
  id: string;
  productId: string | null;
  name: string;
  price: number;
  quantity: number;
  note?: string | null;
}

export interface Order {
  id: string;
  code: number;
  status: OrderStatus;
  buyerId: string;
  storeId: string;
  courierId: string | null;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  courierEarning: number;
  promoCode: string | null;
  paymentMethod: 'CASH';
  addressText: string;
  addressDetails: string | null;
  lat: number;
  lng: number;
  note: string | null;
  distanceKm: number;
  prepMinutes: number | null;
  estimatedDeliveryAt: string | null;
  offeredCourierId: string | null;
  placedAt: string;
  acceptedAt: string | null;
  readyAt: string | null;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  storeRating: number | null;
  courierRating: number | null;
  store: { id: string; name: string; logoUrl: string | null; address: string; lat: number; lng: number; phone: string | null; ownerId: string };
  buyer: { id: string; name: string; phone: string };
  courier: {
    id: string;
    name: string;
    phone: string;
    courier: { lat: number | null; lng: number | null; heading: number | null; vehicle: Vehicle; lastSeenAt: string | null } | null;
  } | null;
}

export interface AppNotification {
  id: string;
  title: string;
  body: string;
  orderId: string | null;
  read: boolean;
  createdAt: string;
}

export interface CourierProfile {
  userId: string;
  vehicle: Vehicle;
  isOnline: boolean;
  lat: number | null;
  lng: number | null;
}

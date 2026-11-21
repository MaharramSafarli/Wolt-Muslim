import type { Timestamp } from 'firebase-admin/firestore';

export type Role = 'BUYER' | 'COURIER' | 'SELLER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'BLOCKED';
export type OrderStatus = 'PLACED' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED' | 'REJECTED';
export type Vehicle = 'BICYCLE' | 'SCOOTER' | 'CAR' | 'FOOT';

export interface UserDoc {
  name: string;
  phone: string;
  role: Role;
  status: UserStatus;
  pushToken?: string | null;
  createdAt: Timestamp;
}

export interface CourierDoc {
  name: string;
  phone: string;
  vehicle: Vehicle;
  isOnline: boolean;
  lat?: number | null;
  lng?: number | null;
  heading?: number | null;
  lastSeenAt?: Timestamp | null;
}

export interface StoreDoc {
  ownerId: string;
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
  deliveryRadiusKm: number;
  opensAt: string;
  closesAt: string;
  isOpen: boolean;
  isActive: boolean;
  rating: number;
  ratingCount: number;
}

export interface ProductDoc {
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sort: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  note: string | null;
}

export interface LatLng {
  lat: number;
  lng: number;
}

export interface OrderDoc {
  code: number;
  status: OrderStatus;
  buyerId: string;
  buyer: { name: string; phone: string };
  storeId: string;
  sellerId: string;
  store: { name: string; address: string; lat: number; lng: number; phone: string | null; logoUrl: string | null };
  courierId: string | null;
  courier: { name: string; phone: string; vehicle: Vehicle } | null;
  courierLocation: (LatLng & { heading: number | null; at: Timestamp }) | null;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  courierEarning: number;
  promoCode: string | null;
  paymentMethod: 'CASH';
  address: { street: string; details: string | null; lat: number; lng: number };
  note: string | null;
  distanceKm: number;
  travelMinutes: number; // store -> buyer by road
  route: string | null; // encoded polyline store -> buyer
  prepMinutes: number | null;
  estimatedDeliveryAt: Timestamp | null;
  arrivingNotified: boolean;
  placedAt: Timestamp;
  acceptedAt: Timestamp | null;
  readyAt: Timestamp | null;
  assignedAt: Timestamp | null;
  pickedUpAt: Timestamp | null;
  deliveredAt: Timestamp | null;
  cancelledAt: Timestamp | null;
  cancelReason: string | null;
  storeRating: number | null;
  courierRating: number | null;
  reviewComment: string | null;
}

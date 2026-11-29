import type { Timestamp } from 'firebase/firestore';

export type Role = 'BUYER' | 'COURIER' | 'SELLER' | 'ADMIN';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'BLOCKED';
export type OrderStatus = 'PLACED' | 'PREPARING' | 'READY' | 'PICKED_UP' | 'DELIVERED' | 'CANCELLED' | 'REJECTED';
export type Vehicle = 'BICYCLE' | 'SCOOTER' | 'CAR' | 'FOOT';
export type WithId<T> = T & { id: string };

export interface User {
  name: string;
  phone: string;
  role: Role;
  status: UserStatus;
  pushToken?: string | null;
  createdAt?: Timestamp;
}

export interface Courier {
  name: string;
  phone: string;
  vehicle: Vehicle;
  isOnline: boolean;
  lat?: number | null;
  lng?: number | null;
  heading?: number | null;
  lastSeenAt?: Timestamp | null;
}

export interface Store {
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
  deliveryFee: number; // qəpik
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

export interface MenuCategory {
  name: string;
  sort: number;
}

export interface Product {
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string | null;
  isAvailable: boolean;
  sort: number;
}

export interface Address {
  label: string;
  street: string;
  details?: string | null;
  lat: number;
  lng: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  note: string | null;
}

export interface Order {
  code: number;
  status: OrderStatus;
  buyerId: string;
  buyer: { name: string; phone: string };
  storeId: string;
  sellerId: string;
  store: { name: string; address: string; lat: number; lng: number; phone: string | null; logoUrl: string | null };
  courierId: string | null;
  courier: { name: string; phone: string; vehicle: Vehicle } | null;
  courierLocation: { lat: number; lng: number; heading: number | null; at: Timestamp } | null;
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
  travelMinutes: number;
  route: string | null;
  prepMinutes: number | null;
  arrivingNotified?: boolean;
  reviewComment?: string | null;
  estimatedDeliveryAt: Timestamp | null;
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
}

export interface AppNotification {
  title: string;
  body: string;
  orderId: string | null;
  read: boolean;
  createdAt: Timestamp | null;
}

export interface PartnerApplication {
  businessName: string;
  contactName: string;
  phone: string;
  email: string | null;
  address: string;
  category: string;
  message: string | null;
  status: 'NEW' | 'CONTACTED' | 'APPROVED' | 'REJECTED';
  createdAt: Timestamp | null;
}

export interface PromoCode {
  percentOff?: number | null;
  amountOff?: number | null;
  minSubtotal: number;
  isActive: boolean;
}

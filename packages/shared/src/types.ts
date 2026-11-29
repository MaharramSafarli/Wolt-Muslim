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
  createdAt?: Date;
}

export interface Courier {
  name: string;
  phone: string;
  vehicle: Vehicle;
  isOnline: boolean;
  lat?: number | null;
  lng?: number | null;
  heading?: number | null;
  lastSeenAt?: Date | null;
}

export interface Store {
  createdAt?: Date;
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
  storeId: string;
  name: string;
  sort: number;
}

export interface Product {
  storeId: string;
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
  courierLocation: { lat: number; lng: number; heading: number | null; at: Date } | null;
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
  estimatedDeliveryAt: Date | null;
  placedAt: Date;
  acceptedAt: Date | null;
  readyAt: Date | null;
  assignedAt: Date | null;
  pickedUpAt: Date | null;
  deliveredAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  storeRating: number | null;
  courierRating: number | null;
}

export interface AppNotification {
  title: string;
  body: string;
  orderId: string | null;
  read: boolean;
  createdAt: Date | null;
}

export interface PartnerApplication {
  businessName: string;
  contactName: string;
  phone: string;
  email: string | null;
  address: string;
  category: string;
  message: string | null;
  adminNote?: string | null;
  storeId?: string | null;
  status: 'NEW' | 'CONTACTED' | 'APPROVED' | 'REJECTED';
  createdAt: Date | null;
}

export interface PromoCode {
  code: string;
  percentOff?: number | null;
  amountOff?: number | null;
  minSubtotal: number;
  isActive: boolean;
  expiresAt?: Date | null;
}

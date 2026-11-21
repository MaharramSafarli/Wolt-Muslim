import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface DeliveryLocation {
  addressId?: string;
  label?: string;
  street: string;
  details?: string | null;
  lat: number;
  lng: number;
}

/** The address the buyer is ordering to (top of the home screen). */
export const useDelivery = create<{ location: DeliveryLocation | null; setLocation: (l: DeliveryLocation | null) => void }>()(
  persist((set) => ({ location: null, setLocation: (location) => set({ location }) }), {
    name: 'delivery-location',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

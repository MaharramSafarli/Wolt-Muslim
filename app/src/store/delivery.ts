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

interface DeliveryState {
  location: DeliveryLocation | null;
  setLocation: (l: DeliveryLocation | null) => void;
}

/** The address the buyer is currently ordering to (shown at the top of the home screen). */
export const useDelivery = create<DeliveryState>()(
  persist((set) => ({ location: null, setLocation: (location) => set({ location }) }), {
    name: 'delivery-location',
    storage: createJSONStorage(() => AsyncStorage),
  }),
);

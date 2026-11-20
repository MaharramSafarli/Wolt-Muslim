import { useQuery } from '@tanstack/react-query';
import { ProfileScreen } from '@/components/ProfileScreen';
import { api } from '@/lib/api';
import { vehicleEmoji, vehicleLabel } from '@/lib/format';
import type { CourierProfile } from '@/lib/types';

export default function CourierProfileScreen() {
  const { data } = useQuery({ queryKey: ['courier', 'profile'], queryFn: () => api.get<CourierProfile>('/courier/profile') });
  return <ProfileScreen subtitle={data ? `${vehicleEmoji[data.vehicle]} ${vehicleLabel[data.vehicle]}` : 'Kuryer'} />;
}

import { ProfileScreen, setCourierOnline, supabase, useAuth, useRow, vehicleEmoji, vehicleLabel, type Courier } from '@halalgo/shared';
import { stopTracking } from '../../location';

export default function CourierProfile() {
  const uid = useAuth((s) => s.user?.id);
  const { data } = useRow<Courier>('couriers', uid);
  return (
    <ProfileScreen
      subtitle={data ? `${vehicleEmoji[data.vehicle]} ${vehicleLabel[data.vehicle]}` : 'Kuryer'}
      onLogout={async () => {
        await stopTracking();
        if (uid) await setCourierOnline(supabase, false).catch(() => {});
      }}
    />
  );
}

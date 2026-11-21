import { doc, updateDoc } from 'firebase/firestore';
import { ProfileScreen, db, useAuth, useDoc, vehicleEmoji, vehicleLabel, type Courier } from '@halalgo/shared';
import { stopTracking } from '../../location';

export default function CourierProfile() {
  const uid = useAuth((s) => s.user?.id);
  const { data } = useDoc<Courier>(uid ? `couriers/${uid}` : null);
  return (
    <ProfileScreen
      subtitle={data ? `${vehicleEmoji[data.vehicle]} ${vehicleLabel[data.vehicle]}` : 'Kuryer'}
      onLogout={async () => {
        await stopTracking();
        if (uid) await updateDoc(doc(db, 'couriers', uid), { isOnline: false });
      }}
    />
  );
}

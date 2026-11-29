import { collection, doc, query, updateDoc, where } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { AppState, Text, View } from 'react-native';
import {
  AppMap, Button, Card, CourierOrderActions, Empty, ErrorText, NotificationBell, OrderCard, Row, Screen, Toggle, azn, colors, db, distanceKm,
  errorMessage, font, hasActiveDelivery, radius, showPhoneNotification, space, useAuth, useDoc, useNotifications, useOrderAction, useQueryDocs,
  type Courier, type MapMarker, type Order, type WithId,
} from '@halalgo/shared';
import { startTracking, stopTracking } from '../../location';

const POOL_RADIUS_KM = 15;

export default function CourierHome() {
  const user = useAuth((s) => s.user);
  const uid = user?.id;
  const approved = user?.status === 'ACTIVE';
  const { data: me } = useDoc<Courier>(uid ? `couriers/${uid}` : null);
  const online = !!me?.isOnline;
  const [busy, setBusy] = useState(false);
  const [gpsNote, setGpsNote] = useState<string | null>(null);

  const { data: active } = useQueryDocs<Order>(
    uid && approved ? query(collection(db, 'orders'), where('courierId', '==', uid), where('status', 'in', ['PREPARING', 'READY', 'PICKED_UP'])) : null,
    `active-${uid}-${approved}`,
  );
  // Orders accepted by restaurants that no courier has taken yet
  const { data: pool } = useQueryDocs<Order>(
    approved && online ? query(collection(db, 'orders'), where('courierId', '==', null), where('status', 'in', ['PREPARING', 'READY'])) : null,
    `pool-${approved}-${online}`,
  );

  const setOnline = async (v: boolean) => {
    if (!uid) return;
    setBusy(true);
    try {
      if (v) {
        await updateDoc(doc(db, 'couriers', uid), { isOnline: true });
        setGpsNote(await startTracking());
      } else {
        await stopTracking();
        await updateDoc(doc(db, 'couriers', uid), { isOnline: false });
        setGpsNote(null);
      }
    } catch (e) {
      setGpsNote(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  if (user && !approved)
    return (
      <Screen title="Çatdırılma">
        <Empty icon="hourglass-outline" title="Hesabınız yoxlanılır" text="Admin hesabınızı təsdiqlədikdən sonra sifariş qəbul edə biləcəksiniz. Bildiriş göndərəcəyik." />
      </Screen>
    );

  const pos = me?.lat != null && me?.lng != null ? { lat: me.lat, lng: me.lng } : null;
  usePoolAlerts(pool.filter((o) => !pos || distanceKm(pos, o.store) <= POOL_RADIUS_KM));
  const nearby = pool
    .map((o) => ({ o, km: pos ? distanceKm(pos, o.store) : null }))
    .filter((x) => x.km == null || x.km <= POOL_RADIUS_KM)
    .sort((a, b) => (a.km ?? 0) - (b.km ?? 0));

  const first = active[0];
  const markers: MapMarker[] = [];
  if (pos) markers.push({ id: 'courier', ...pos, kind: 'courier' });
  if (first) {
    markers.push({ id: 'store', lat: first.store.lat, lng: first.store.lng, kind: 'store', label: first.store.name });
    markers.push({ id: 'home', lat: first.address.lat, lng: first.address.lng, kind: 'home', label: first.buyer.name });
  }

  return (
    <Screen title="Çatdırılma" right={<NotificationBell />}>
      <Card style={{ marginBottom: space.lg, backgroundColor: online ? colors.successSoft : colors.bgSoft, borderWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{online ? '🟢 Onlaynsınız' : '⚪️ Oflaynsınız'}</Text>
            <Text style={font.small}>{online ? 'Yaxınlıqdakı sifarişlər aşağıda görünür' : 'Sifariş almaq üçün onlayn olun'}</Text>
          </View>
          <Toggle value={online} onChange={(v) => !busy && setOnline(v)} />
        </Row>
        {gpsNote ? <Text style={{ color: colors.warning, marginTop: 6 }}>{gpsNote}</Text> : null}
      </Card>

      {markers.length > 0 && (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', marginBottom: space.lg }}>
          <AppMap markers={markers} polyline={first?.status === 'PICKED_UP' ? first.route : undefined} route={first ? (first.status === 'PICKED_UP' ? ['courier', 'home'] : ['courier', 'store']) : undefined} height={240} />
        </View>
      )}

      {active.length > 0 && (
        <>
          <Text style={[font.h2, { marginBottom: space.md }]}>Aktiv çatdırılma</Text>
          {active.map((o) => (
            <OrderCard key={o.id} order={o} showStore actions={<CourierOrderActions order={o} />} />
          ))}
        </>
      )}

      {online && active.length === 0 && (
        <>
          <Text style={[font.h2, { marginBottom: space.md }]}>Mövcud sifarişlər</Text>
          {nearby.length === 0 ? (
            <Empty icon="radio-outline" title="Sifariş gözlənilir…" text="Yeni sifariş olanda bildiriş alacaqsınız." />
          ) : (
            nearby.map(({ o, km }) => <PoolCard key={o.id} order={o} km={km} me={me} />)
          )}
        </>
      )}
    </Screen>
  );
}

/** Alerts the courier about orders that just appeared nearby (banner, or phone notification in the background). */
function usePoolAlerts(orders: WithId<Order>[]) {
  const seen = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!seen.current) {
      seen.current = new Set(orders.map((o) => o.id)); // don't alert for what was already there
      return;
    }
    for (const o of orders) {
      if (seen.current.has(o.id)) continue;
      seen.current.add(o.id);
      const title = 'Yeni çatdırılma';
      const body = `${o.store.name} → ${o.distanceKm} km · ${azn(o.courierEarning)}`;
      if (AppState.currentState === 'active') useNotifications.setState({ banner: { id: o.id, title, body, orderId: null, read: false, createdAt: null } });
      else showPhoneNotification(title, body);
    }
  }, [orders.map((o) => o.id).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
}

function PoolCard({ order, km, me }: { order: WithId<Order>; km: number | null; me: (Courier & { id: string }) | null }) {
  const a = useOrderAction();
  const user = useAuth((s) => s.user);
  const [busyErr, setBusyErr] = useState<string | null>(null);
  const claim = async () => {
    if (!user || !me) return;
    setBusyErr(null);
    if (await hasActiveDelivery(db, user.id)) return setBusyErr('Əvvəlcə aktiv çatdırılmanı tamamlayın');
    await a.run(order.id, { action: 'claim', courier: { id: user.id, name: user.name, phone: user.phone, vehicle: me.vehicle, lat: me.lat, lng: me.lng } });
  };
  return (
    <Card style={{ marginBottom: space.md, borderColor: colors.primary, borderWidth: 2 }}>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={font.h3}>🏪 {order.store.name}</Text>
        <Text style={[font.h3, { color: colors.success }]}>{azn(order.courierEarning)}</Text>
      </Row>
      <Text style={[font.small, { marginTop: 4 }]}>{order.store.address}{km != null ? ` · ${km.toFixed(1)} km uzaqda` : ''}</Text>
      <Text style={[font.body, { marginTop: 6 }]}>🏠 {order.address.street}</Text>
      <Text style={font.small}>
        Marşrut {order.distanceKm} km · Nağd {azn(order.total)} · {order.status === 'READY' ? 'Hazırdır' : 'Hazırlanır'}
      </Text>
      <Button title="Sifarişi götür" size="md" style={{ marginTop: space.md }} loading={a.pending} onPress={claim} />
      {busyErr ? <Text style={{ color: colors.danger, marginTop: 6 }}>{busyErr}</Text> : null}
      <ErrorText error={a.error} />
    </Card>
  );
}

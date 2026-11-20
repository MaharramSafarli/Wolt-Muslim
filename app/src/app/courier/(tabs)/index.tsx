import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { AppMap, type MapMarker } from '@/components/map';
import { NotificationBell } from '@/components/NotificationBell';
import { CourierOrderActions } from '@/components/OrderActions';
import { OrderCard } from '@/components/OrderCard';
import { Screen } from '@/components/Screen';
import { Button, Card, Empty, ErrorText, Row, Toggle } from '@/components/ui';
import { useCourierTracking } from '@/hooks/useCourierTracking';
import { api } from '@/lib/api';
import { getDeviceLocation } from '@/lib/geo';
import { azn } from '@/lib/format';
import type { CourierProfile, Order } from '@/lib/types';
import { useAuth } from '@/store/auth';
import { colors, font, radius, space } from '@/theme';

interface Current {
  profile: CourierProfile;
  offer: { order: Order; expiresInSec: number } | null;
  active: Order[];
}

export default function CourierHome() {
  const qc = useQueryClient();
  const { user, refreshUser } = useAuth();
  const { data, refetch, isRefetching } = useQuery({
    queryKey: ['courier', 'current'],
    queryFn: () => api.get<Current>('/courier/current'),
    refetchInterval: 15_000,
    enabled: user?.status === 'ACTIVE',
  });
  const online = !!data?.profile?.isOnline;
  const { pos, error: gpsError } = useCourierTracking(online);

  const setOnline = useMutation({
    mutationFn: async (isOnline: boolean) => {
      const p = isOnline ? await getDeviceLocation() : null;
      return api.post('/courier/online', { isOnline, ...(p ?? {}) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['courier'] }),
  });

  if (user?.status === 'PENDING')
    return (
      <Screen title="Çatdırılma" onRefresh={refreshUser}>
        <Empty icon="hourglass-outline" title="Hesabınız yoxlanılır" text="Admin hesabınızı təsdiqlədikdən sonra sifariş qəbul edə biləcəksiniz. Bildiriş göndərəcəyik." action={<Button title="Yenilə" size="md" variant="secondary" onPress={refreshUser} />} />
      </Screen>
    );

  const first = data?.active[0];
  const markers: MapMarker[] = [];
  const me = pos ?? (data?.profile.lat != null ? { lat: data.profile.lat, lng: data.profile.lng! } : null);
  if (me) markers.push({ id: 'courier', lat: me.lat, lng: me.lng, kind: 'courier' });
  if (first) {
    markers.push({ id: 'store', lat: first.store.lat, lng: first.store.lng, kind: 'store', label: first.store.name });
    markers.push({ id: 'home', lat: first.lat, lng: first.lng, kind: 'home', label: first.buyer.name });
  }

  return (
    <Screen title="Çatdırılma" right={<NotificationBell />} onRefresh={refetch} refreshing={isRefetching}>
      <Card style={{ marginBottom: space.lg, backgroundColor: online ? colors.successSoft : colors.bgSoft, borderWidth: 0 }}>
        <Row style={{ justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={font.h3}>{online ? '🟢 Onlaynsınız' : '⚪️ Oflaynsınız'}</Text>
            <Text style={font.small}>{online ? 'Yaxınlıqdakı sifarişlər sizə təklif olunacaq' : 'Sifariş almaq üçün onlayn olun'}</Text>
          </View>
          <Toggle value={online} onChange={(v) => setOnline.mutate(v)} />
        </Row>
        <ErrorText error={setOnline.error} />
        {gpsError ? <Text style={{ color: colors.danger, marginTop: 6 }}>{gpsError}</Text> : null}
      </Card>

      {data?.offer && <OfferCard offer={data.offer} />}

      {markers.length > 0 && (
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', marginBottom: space.lg }}>
          <AppMap markers={markers} route={first ? (first.status === 'PICKED_UP' ? ['courier', 'home'] : ['courier', 'store', 'home']) : undefined} height={240} />
        </View>
      )}

      {data?.active.length ? (
        <>
          <Text style={[font.h2, { marginBottom: space.md }]}>Aktiv çatdırılmalar</Text>
          {data.active.map((o) => (
            <OrderCard key={o.id} order={o} showStore actions={<CourierOrderActions order={o} />} />
          ))}
        </>
      ) : online && !data?.offer ? (
        <Empty icon="radio-outline" title="Sifariş gözlənilir…" text="Yeni təklif gələndə bildiriş alacaqsınız." />
      ) : null}
    </Screen>
  );
}

function OfferCard({ offer }: { offer: { order: Order; expiresInSec: number } }) {
  const qc = useQueryClient();
  const [left, setLeft] = useState(offer.expiresInSec);
  useEffect(() => {
    setLeft(offer.expiresInSec);
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [offer.order.id, offer.expiresInSec]);
  useEffect(() => {
    if (left === 0) qc.invalidateQueries({ queryKey: ['courier'] });
  }, [left, qc]);

  const act = useMutation({
    mutationFn: (a: 'accept' | 'decline') => api.post(`/courier/offers/${offer.order.id}/${a}`),
    onSettled: () => qc.invalidateQueries({ queryKey: ['courier'] }),
  });
  const o = offer.order;

  return (
    <Card style={{ marginBottom: space.lg, borderColor: colors.primary, borderWidth: 2 }}>
      <Row style={{ justifyContent: 'space-between', marginBottom: space.sm }}>
        <Text style={font.h2}>Yeni təklif 🔔</Text>
        <View style={{ backgroundColor: colors.primary, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4 }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>{left}s</Text>
        </View>
      </Row>
      <Text style={font.body}>🏪 {o.store.name}</Text>
      <Text style={[font.small, { marginBottom: 4 }]}>{o.store.address}</Text>
      <Text style={font.body}>🏠 {o.addressText}</Text>
      <Row gap={space.lg} style={{ marginVertical: space.md }}>
        <Text style={font.h3}>{o.distanceKm} km</Text>
        <Text style={[font.h3, { color: colors.success }]}>{azn(o.courierEarning)}</Text>
        <Text style={font.small}>Nağd: {azn(o.total)}</Text>
      </Row>
      <Row gap={space.sm}>
        <Button title="İmtina" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => act.mutate('decline')} />
        <Button title="Qəbul et" size="md" style={{ flex: 2 }} loading={act.isPending} onPress={() => act.mutate('accept')} />
      </Row>
      <ErrorText error={act.error} />
    </Card>
  );
}

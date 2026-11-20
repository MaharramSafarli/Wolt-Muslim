import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Alert, Linking, Platform, Text, View } from 'react-native';
import { api } from '@/lib/api';
import type { Order } from '@/lib/types';
import { colors, font, space } from '@/theme';
import { Button, Chip, ErrorText, Input, Row } from './ui';

function useOrderAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown }) => api.post<Order>(path, body),
    onSuccess: (order) => {
      if (order?.id) qc.setQueryData(['order', order.id], order);
      qc.invalidateQueries();
    },
  });
}

const confirm = (title: string, msg: string, onYes: () => void) => {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${msg}`)) onYes();
    return;
  }
  Alert.alert(title, msg, [
    { text: 'Xeyr', style: 'cancel' },
    { text: 'Bəli', style: 'destructive', onPress: onYes },
  ]);
};

const PREP_OPTIONS = [10, 15, 20, 30, 45];

/** Accept (with prep time) / reject / mark ready. */
export function SellerOrderActions({ order }: { order: Order }) {
  const m = useOrderAction();
  const [prep, setPrep] = useState(15);
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');

  if (order.status === 'PLACED') {
    if (rejecting)
      return (
        <View>
          <Input placeholder="Səbəb (məs. məhsul bitib)" value={reason} onChangeText={setReason} />
          <Row gap={space.sm}>
            <Button title="Geri" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => setRejecting(false)} />
            <Button title="Rədd et" variant="danger" size="md" style={{ flex: 1 }} loading={m.isPending} disabled={reason.length < 2} onPress={() => m.mutate({ path: `/seller/orders/${order.id}/reject`, body: { reason } })} />
          </Row>
          <ErrorText error={m.error} />
        </View>
      );
    return (
      <View>
        <Text style={[font.small, { marginBottom: space.sm }]}>Hazırlanma vaxtı</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.md }}>
          {PREP_OPTIONS.map((p) => (
            <Chip key={p} label={`${p} dəq`} active={prep === p} onPress={() => setPrep(p)} />
          ))}
        </Row>
        <Row gap={space.sm}>
          <Button title="Rədd et" variant="danger" size="md" style={{ flex: 1 }} onPress={() => setRejecting(true)} />
          <Button title="Qəbul et" size="md" style={{ flex: 2 }} loading={m.isPending} onPress={() => m.mutate({ path: `/seller/orders/${order.id}/accept`, body: { prepMinutes: prep } })} />
        </Row>
        <ErrorText error={m.error} />
      </View>
    );
  }
  if (order.status === 'PREPARING')
    return (
      <View>
        <Button title="Sifariş hazırdır" variant="success" size="md" icon="checkmark" loading={m.isPending} onPress={() => m.mutate({ path: `/seller/orders/${order.id}/ready` })} />
        <ErrorText error={m.error} />
      </View>
    );
  if (order.status === 'READY')
    return <Text style={[font.small, { color: colors.primary }]}>{order.courier ? `Kuryer ${order.courier.name} gəlir` : 'Kuryer axtarılır…'}</Text>;
  return null;
}

/** Courier: picked up / delivered + navigation & call shortcuts. */
export function CourierOrderActions({ order }: { order: Order }) {
  const m = useOrderAction();
  const toStore = order.status !== 'PICKED_UP';
  const target = toStore ? order.store : { lat: order.lat, lng: order.lng };
  const navigate = () =>
    Linking.openURL(
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?daddr=${target.lat},${target.lng}`
        : `https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`,
    );
  const phone = toStore ? order.store.phone : order.buyer.phone;

  return (
    <View style={{ gap: space.sm }}>
      <Row gap={space.sm}>
        <Button title={toStore ? 'Məkana get' : 'Müştəriyə get'} icon="navigate" variant="secondary" size="md" style={{ flex: 1 }} onPress={navigate} />
        {phone ? <Button title="Zəng" icon="call" variant="secondary" size="md" onPress={() => Linking.openURL(`tel:${phone}`)} /> : null}
      </Row>
      {(order.status === 'READY' || order.status === 'PREPARING') && (
        <Button
          title={order.status === 'READY' ? 'Sifarişi götürdüm' : 'Hazırlanır… (götürdüm)'}
          variant={order.status === 'READY' ? 'primary' : 'secondary'}
          size="md"
          loading={m.isPending}
          onPress={() => m.mutate({ path: `/courier/orders/${order.id}/picked-up` })}
        />
      )}
      {order.status === 'PICKED_UP' && (
        <Button
          title="Çatdırıldı"
          variant="success"
          icon="checkmark-done"
          size="md"
          loading={m.isPending}
          onPress={() => confirm('Çatdırıldı?', `Müştəridən ${(order.total / 100).toFixed(2)} ₼ nağd aldınız?`, () => m.mutate({ path: `/courier/orders/${order.id}/delivered` }))}
        />
      )}
      <ErrorText error={m.error} />
    </View>
  );
}

export function CancelOrderButton({ order, admin }: { order: Order; admin?: boolean }) {
  const m = useOrderAction();
  return (
    <View>
      <Button
        title="Sifarişi ləğv et"
        variant="danger"
        size="md"
        loading={m.isPending}
        onPress={() =>
          confirm('Sifarişi ləğv et?', 'Bu əməliyyatı geri qaytarmaq olmur.', () =>
            m.mutate({ path: admin ? `/admin/orders/${order.id}/cancel` : `/orders/${order.id}/cancel`, body: {} }),
          )
        }
      />
      <ErrorText error={m.error} />
    </View>
  );
}

export function RateOrder({ order }: { order: Order }) {
  const m = useOrderAction();
  const [store, setStore] = useState(0);
  const [courier, setCourier] = useState(0);
  const [comment, setComment] = useState('');
  if (order.storeRating) return <Text style={font.small}>Qiymətləndirməniz üçün təşəkkürlər! ⭐ {order.storeRating}/5</Text>;
  const stars = (v: number, set: (n: number) => void) => (
    <Row gap={6}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Text key={n} onPress={() => set(n)} style={{ fontSize: 30, opacity: n <= v ? 1 : 0.25 }}>
          ⭐
        </Text>
      ))}
    </Row>
  );
  return (
    <View>
      <Text style={[font.h3, { marginBottom: space.sm }]}>{order.store.name} necə idi?</Text>
      {stars(store, setStore)}
      {order.courier && (
        <>
          <Text style={[font.h3, { marginVertical: space.sm }]}>Kuryer {order.courier.name}</Text>
          {stars(courier, setCourier)}
        </>
      )}
      <View style={{ height: space.md }} />
      <Input placeholder="Şərh (istəyə bağlı)" value={comment} onChangeText={setComment} />
      <Button
        title="Göndər"
        size="md"
        disabled={!store}
        loading={m.isPending}
        onPress={() => m.mutate({ path: `/orders/${order.id}/rate`, body: { storeRating: store, courierRating: courier || undefined, comment: comment || undefined } })}
      />
      <ErrorText error={m.error} />
    </View>
  );
}

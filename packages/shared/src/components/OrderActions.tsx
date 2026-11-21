import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { call } from '../firebase';
import { azn } from '../format';
import { colors, font, space } from '../theme';
import type { Order, WithId } from '../types';
import { Button, Chip, ErrorText, Input, Row } from './ui';

/** Runs an order action on the server (status changes are only done by Cloud Functions). */
export function useOrderAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async (data: Record<string, unknown>) => {
    setPending(true);
    setError(null);
    try {
      await call('orderAction', data);
      return true;
    } catch (e) {
      setError(e as Error);
      return false;
    } finally {
      setPending(false);
    }
  };
  return { run, pending, error };
}

export const confirmAsk = (title: string, msg: string, onYes: () => void) =>
  Alert.alert(title, msg, [
    { text: 'Xeyr', style: 'cancel' },
    { text: 'Bəli', style: 'destructive', onPress: onYes },
  ]);

const PREP_OPTIONS = [10, 15, 20, 30, 45];

export function SellerOrderActions({ order }: { order: WithId<Order> }) {
  const a = useOrderAction();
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
            <Button title="Rədd et" variant="danger" size="md" style={{ flex: 1 }} loading={a.pending} disabled={reason.trim().length < 2} onPress={() => a.run({ action: 'reject', orderId: order.id, reason })} />
          </Row>
          <ErrorText error={a.error} />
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
          <Button title="Qəbul et" size="md" style={{ flex: 2 }} loading={a.pending} onPress={() => a.run({ action: 'accept', orderId: order.id, prepMinutes: prep })} />
        </Row>
        <ErrorText error={a.error} />
      </View>
    );
  }
  if (order.status === 'PREPARING')
    return (
      <View>
        <Button title="Sifariş hazırdır" variant="success" size="md" icon="checkmark" loading={a.pending} onPress={() => a.run({ action: 'ready', orderId: order.id })} />
        <ErrorText error={a.error} />
      </View>
    );
  if (order.status === 'READY') return <Text style={[font.small, { color: colors.primary }]}>{order.courier ? `Kuryer ${order.courier.name} gəlir` : 'Kuryer axtarılır…'}</Text>;
  return null;
}

export function CourierOrderActions({ order }: { order: WithId<Order> }) {
  const a = useOrderAction();
  const toStore = order.status !== 'PICKED_UP';
  const target = toStore ? order.store : order.address;
  const phone = toStore ? order.store.phone : order.buyer.phone;
  // Opens Google Maps turn-by-turn navigation
  const navigate = () => Linking.openURL(`google.navigation:q=${target.lat},${target.lng}&mode=d`).catch(() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${target.lat},${target.lng}`));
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
          loading={a.pending}
          onPress={() => a.run({ action: 'pickedUp', orderId: order.id })}
        />
      )}
      {order.status === 'PICKED_UP' && (
        <Button
          title="Çatdırıldı"
          variant="success"
          icon="checkmark-done"
          size="md"
          loading={a.pending}
          onPress={() => confirmAsk('Çatdırıldı?', `Müştəridən ${azn(order.total)} nağd aldınız?`, () => a.run({ action: 'delivered', orderId: order.id }))}
        />
      )}
      <ErrorText error={a.error} />
    </View>
  );
}

export function CancelOrderButton({ order }: { order: WithId<Order> }) {
  const a = useOrderAction();
  return (
    <View>
      <Button title="Sifarişi ləğv et" variant="danger" size="md" loading={a.pending} onPress={() => confirmAsk('Sifarişi ləğv et?', 'Bu əməliyyatı geri qaytarmaq olmur.', () => a.run({ action: 'cancel', orderId: order.id }))} />
      <ErrorText error={a.error} />
    </View>
  );
}

export function RateOrder({ order }: { order: WithId<Order> }) {
  const [store, setStore] = useState(0);
  const [courier, setCourier] = useState(0);
  const [comment, setComment] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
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
  const send = async () => {
    setPending(true);
    setError(null);
    try {
      await call('rateOrder', { orderId: order.id, storeRating: store, courierRating: courier || undefined, comment: comment || undefined });
    } catch (e) {
      setError(e as Error);
    } finally {
      setPending(false);
    }
  };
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
      <Button title="Göndər" size="md" disabled={!store} loading={pending} onPress={send} />
      <ErrorText error={error} />
    </View>
  );
}

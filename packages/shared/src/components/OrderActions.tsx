import { collection, query } from 'firebase/firestore';
import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useAuth } from '../auth';
import { db, errorMessage } from '../firebase';
import { azn } from '../format';
import { useQueryDocs } from '../hooks';
import { orderAction, rateOrder, type OrderAction } from '../ops';
import type { Product } from '../types';
import { colors, font, space } from '../theme';
import type { Order, WithId } from '../types';
import { Button, Chip, ErrorText, Input, Row } from './ui';

/** Runs an order status change (checked by the Firestore security rules). */
export function useOrderAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const run = async (orderId: string, a: OrderAction) => {
    setPending(true);
    setError(null);
    try {
      await orderAction(db, orderId, a);
      return true;
    } catch (e) {
      setError(new Error(errorMessage(e)));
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

/**
 * Without a server, prices are copied into the order by the customer's app.
 * The restaurant app compares them with its current menu and warns about any difference.
 */
function usePriceCheck(order: WithId<Order>) {
  const { data: products, loading } = useQueryDocs<Product>(order.status === 'PLACED' ? query(collection(db, `stores/${order.storeId}/products`)) : null, `price-check-${order.storeId}-${order.status}`);
  if (loading || order.status !== 'PLACED') return null;
  const problems = order.items.filter((i) => products.find((p) => p.id === i.productId)?.price !== i.price);
  const subtotal = order.items.reduce((s, i) => s + i.price * i.quantity, 0);
  if (subtotal !== order.subtotal || order.total !== order.subtotal + order.deliveryFee - order.discount) problems.push(order.items[0]);
  return problems.length ? problems : null;
}

export function SellerOrderActions({ order }: { order: WithId<Order> }) {
  const a = useOrderAction();
  const priceProblems = usePriceCheck(order);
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
            <Button title="Rədd et" variant="danger" size="md" style={{ flex: 1 }} loading={a.pending} disabled={reason.trim().length < 2} onPress={() => a.run(order.id, { action: 'reject', reason })} />
          </Row>
          <ErrorText error={a.error} />
        </View>
      );
    return (
      <View>
        {priceProblems && (
          <Text style={{ color: colors.danger, fontWeight: '700', marginBottom: space.sm }}>
            ⚠️ Qiymətlər menyunuzla uyğun gəlmir ({priceProblems.map((i) => i.name).join(', ')}). Yoxlamadan qəbul etməyin.
          </Text>
        )}
        <Text style={[font.small, { marginBottom: space.sm }]}>Hazırlanma vaxtı</Text>
        <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.md }}>
          {PREP_OPTIONS.map((p) => (
            <Chip key={p} label={`${p} dəq`} active={prep === p} onPress={() => setPrep(p)} />
          ))}
        </Row>
        <Row gap={space.sm}>
          <Button title="Rədd et" variant="danger" size="md" style={{ flex: 1 }} onPress={() => setRejecting(true)} />
          <Button title="Qəbul et" size="md" style={{ flex: 2 }} loading={a.pending} onPress={() => a.run(order.id, { action: 'accept', prepMinutes: prep })} />
        </Row>
        <ErrorText error={a.error} />
      </View>
    );
  }
  if (order.status === 'PREPARING')
    return (
      <View>
        <Button title="Sifariş hazırdır" variant="success" size="md" icon="checkmark" loading={a.pending} onPress={() => a.run(order.id, { action: 'ready' })} />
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
          onPress={() => a.run(order.id, { action: 'pickedUp' })}
        />
      )}
      {order.status === 'PICKED_UP' && (
        <Button
          title="Çatdırıldı"
          variant="success"
          icon="checkmark-done"
          size="md"
          loading={a.pending}
          onPress={() => confirmAsk('Çatdırıldı?', `Müştəridən ${azn(order.total)} nağd aldınız?`, () => a.run(order.id, { action: 'delivered' }))}
        />
      )}
      <ErrorText error={a.error} />
    </View>
  );
}

export function CancelOrderButton({ order }: { order: WithId<Order> }) {
  const a = useOrderAction();
  const by = useAuth((s) => (s.user?.role === 'ADMIN' ? 'ADMIN' : 'BUYER'));
  return (
    <View>
      <Button title="Sifarişi ləğv et" variant="danger" size="md" loading={a.pending} onPress={() => confirmAsk('Sifarişi ləğv et?', 'Bu əməliyyatı geri qaytarmaq olmur.', () => a.run(order.id, { action: 'cancel', by }))} />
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
      await rateOrder(db, order.id, { storeRating: store, courierRating: courier || undefined, comment: comment || undefined });
    } catch (e) {
      setError(new Error(errorMessage(e)));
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

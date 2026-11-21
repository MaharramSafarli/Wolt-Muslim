import { Text, View } from 'react-native';
import { azn } from '../format';
import { colors, font, space } from '../theme';
import type { Order } from '../types';
import { Divider, SummaryLine } from './ui';

export function OrderItems({ order, showTotals = true }: { order: Order; showTotals?: boolean }) {
  return (
    <View>
      {order.items.map((i, idx) => (
        <View key={`${i.productId}-${idx}`} style={{ flexDirection: 'row', marginBottom: space.sm, gap: space.sm }}>
          <Text style={[font.body, { fontWeight: '700', color: colors.primary, minWidth: 28 }]}>{i.quantity}×</Text>
          <View style={{ flex: 1 }}>
            <Text style={font.body}>{i.name}</Text>
            {i.note ? <Text style={font.small}>“{i.note}”</Text> : null}
          </View>
          <Text style={font.body}>{azn(i.price * i.quantity)}</Text>
        </View>
      ))}
      {showTotals && (
        <>
          <Divider />
          <SummaryLine label="Məhsullar" value={azn(order.subtotal)} />
          <SummaryLine label="Çatdırılma" value={azn(order.deliveryFee)} />
          {order.discount > 0 && <SummaryLine label={`Endirim (${order.promoCode})`} value={`−${azn(order.discount)}`} style={{ color: colors.success }} />}
          <SummaryLine label="Cəmi · Nağd" value={azn(order.total)} bold />
        </>
      )}
    </View>
  );
}

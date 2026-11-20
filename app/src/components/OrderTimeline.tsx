import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { time } from '@/lib/format';
import type { Order } from '@/lib/types';
import { colors, font, space } from '@/theme';

const STEPS: { key: keyof Order; label: string; icon: 'receipt-outline' | 'restaurant-outline' | 'bicycle-outline' | 'bag-check-outline' | 'navigate-outline' | 'home-outline' }[] = [
  { key: 'placedAt', label: 'Sifariş göndərildi', icon: 'receipt-outline' },
  { key: 'acceptedAt', label: 'Məkan qəbul etdi, hazırlanır', icon: 'restaurant-outline' },
  { key: 'assignedAt', label: 'Kuryer təyin edildi', icon: 'bicycle-outline' },
  { key: 'readyAt', label: 'Sifariş hazırdır', icon: 'bag-check-outline' },
  { key: 'pickedUpAt', label: 'Kuryer yoldadır', icon: 'navigate-outline' },
  { key: 'deliveredAt', label: 'Çatdırıldı', icon: 'home-outline' },
];

export function OrderTimeline({ order }: { order: Order }) {
  return (
    <View>
      {STEPS.map((s, i) => {
        const at = order[s.key] as string | null;
        const done = !!at;
        const last = i === STEPS.length - 1;
        return (
          <View key={s.key} style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ alignItems: 'center' }}>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: done ? colors.primary : colors.bgSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name={s.icon} size={16} color={done ? '#fff' : colors.textMuted} />
              </View>
              {!last && <View style={{ width: 2, flex: 1, minHeight: 18, backgroundColor: done ? colors.primary : colors.border }} />}
            </View>
            <View style={{ flex: 1, paddingTop: 6, paddingBottom: last ? 0 : space.md, flexDirection: 'row' }}>
              <Text style={[font.body, { flex: 1, color: done ? colors.text : colors.textMuted, fontWeight: done ? '600' : '400' }]}>{s.label}</Text>
              {at && <Text style={font.small}>{time(at)}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

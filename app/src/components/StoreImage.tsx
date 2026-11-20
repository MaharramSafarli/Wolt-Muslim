import { Image, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { placeholderColor, tagEmoji } from '@/lib/format';

/** Store / product photo with a colourful emoji placeholder when no image was uploaded. */
export function StoreImage({
  uri,
  seed,
  tag,
  style,
  emojiSize = 48,
}: {
  uri?: string | null;
  seed: string;
  tag?: string;
  style?: StyleProp<ViewStyle>;
  emojiSize?: number;
}) {
  if (uri) {
    return (
      <View style={[{ overflow: 'hidden', backgroundColor: '#eee' }, style]}>
        <Image source={{ uri }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
      </View>
    );
  }
  return (
    <View style={[{ backgroundColor: placeholderColor(seed), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
      <Text style={{ fontSize: emojiSize }}>{tagEmoji(tag)}</Text>
    </View>
  );
}

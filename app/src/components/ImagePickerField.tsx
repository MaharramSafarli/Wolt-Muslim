import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { uploadImage } from '@/lib/api';
import { colors, font, radius, space } from '@/theme';
import { StoreImage } from './StoreImage';
import { ErrorText } from './ui';

export function ImagePickerField({ label, value, onChange, aspect = [4, 3], height = 160 }: { label: string; value: string | null; onChange: (url: string | null) => void; aspect?: [number, number]; height?: number }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const pick = async () => {
    setError(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.8 });
    if (r.canceled || !r.assets[0]) return;
    setUploading(true);
    try {
      onChange(await uploadImage(r.assets[0]));
    } catch (e) {
      setError(e);
    } finally {
      setUploading(false);
    }
  };

  return (
    <View style={{ marginBottom: space.md }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary, marginBottom: 6 }}>{label}</Text>
      <Pressable onPress={pick} style={{ borderRadius: radius.md, overflow: 'hidden', borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.border }}>
        {value ? (
          <StoreImage uri={value} seed="x" style={{ width: '100%', height }} />
        ) : (
          <View style={{ height, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bgSoft }}>
            <Text style={{ fontSize: 28 }}>📷</Text>
            <Text style={font.small}>{uploading ? 'Yüklənir…' : 'Şəkil seçin'}</Text>
          </View>
        )}
      </Pressable>
      {value ? (
        <Text onPress={() => onChange(null)} style={{ color: colors.danger, marginTop: 6, fontSize: 13 }}>
          Şəkli sil
        </Text>
      ) : null}
      <ErrorText error={error} />
    </View>
  );
}

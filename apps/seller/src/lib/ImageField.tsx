import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { CLOUDINARY, ErrorText, StoreImage, colors, font, radius, space } from '@halalgo/shared';
import { pickAndUpload } from './upload';

export function ImageField({ label, value, onChange, storeId, aspect = [4, 3], height = 160 }: { label: string; value: string | null; onChange: (url: string | null) => void; storeId: string; aspect?: [number, number]; height?: number }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  if (!CLOUDINARY) return null; // photo uploads not set up (see README) — placeholders are shown
  const pick = async () => {
    setError(null);
    setUploading(true);
    try {
      const url = await pickAndUpload(storeId, aspect);
      if (url) onChange(url);
    } catch (e) {
      setError(new Error('Şəkli yükləmək mümkün olmadı: ' + (e as Error).message));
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

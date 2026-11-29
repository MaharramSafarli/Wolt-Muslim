import * as ImagePicker from 'expo-image-picker';
import { uploadPhoto } from '@halalgo/shared';

/** Lets the seller pick a photo and uploads it to Supabase Storage (bucket store-images). */
export async function pickAndUpload(storeId: string, aspect: [number, number]): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.6, base64: true });
  if (r.canceled || !r.assets[0]?.base64) return null;
  const asset = r.assets[0];
  return uploadPhoto(asset.base64!, storeId, asset.mimeType ?? 'image/jpeg');
}

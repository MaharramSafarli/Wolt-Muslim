import * as ImagePicker from 'expo-image-picker';
import { uploadPhoto } from '@halalgo/shared';

/** Lets the seller pick a photo and uploads it to the free Cloudinary account. */
export async function pickAndUpload(storeId: string, aspect: [number, number]): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
  if (r.canceled || !r.assets[0]) return null;
  const asset = r.assets[0];
  return uploadPhoto(asset.uri, asset.mimeType ?? 'image/jpeg', `halalgo/${storeId}`);
}

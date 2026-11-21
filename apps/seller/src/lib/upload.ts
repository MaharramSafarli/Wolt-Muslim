import * as ImagePicker from 'expo-image-picker';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { storage } from '@halalgo/shared';

/** Lets the seller pick a photo and uploads it to Firebase Storage under the store's folder. */
export async function pickAndUpload(storeId: string, aspect: [number, number]): Promise<string | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
  if (r.canceled || !r.assets[0]) return null;
  const asset = r.assets[0];
  const blob = await (await fetch(asset.uri)).blob();
  const ext = asset.mimeType?.split('/')[1] ?? 'jpg';
  const fileRef = ref(storage, `stores/${storeId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`);
  await uploadBytes(fileRef, blob, { contentType: asset.mimeType ?? 'image/jpeg' });
  return getDownloadURL(fileRef);
}

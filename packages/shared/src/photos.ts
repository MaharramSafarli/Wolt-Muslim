import { CLOUDINARY } from './config';

/**
 * Uploads a photo to a free Cloudinary account (unsigned upload preset) and returns its URL.
 * Returns null when photo uploads are not configured.
 */
export async function uploadPhoto(uri: string, mimeType = 'image/jpeg', folder = 'halalgo'): Promise<string | null> {
  if (!CLOUDINARY) return null;
  const form = new FormData();
  form.append('file', { uri, name: `photo.${mimeType.split('/')[1] ?? 'jpg'}`, type: mimeType } as unknown as Blob);
  form.append('upload_preset', CLOUDINARY.uploadPreset);
  form.append('folder', folder);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY.cloudName}/image/upload`, { method: 'POST', body: form });
  const d = (await r.json()) as { secure_url?: string; error?: { message: string } };
  if (!d.secure_url) throw new Error(d.error?.message ?? 'Yükləmə alınmadı');
  // Serve a resized, compressed version
  return d.secure_url.replace('/upload/', '/upload/c_limit,w_1200,q_auto,f_auto/');
}

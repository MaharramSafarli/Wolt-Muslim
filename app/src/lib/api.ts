import { Platform } from 'react-native';
import type { ImagePickerAsset } from 'expo-image-picker';
import { API_URL } from '@/config';

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export const setApiToken = (t: string | null) => {
  authToken = t;
};
export const setOnUnauthorized = (fn: () => void) => {
  onUnauthorized = fn;
};

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      method,
      headers: {
        ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      },
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'Serverə qoşulmaq mümkün olmadı. İnternet bağlantınızı yoxlayın.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && authToken) onUnauthorized?.();
    throw new ApiError(res.status, (data as { error?: string }).error ?? 'Xəta baş verdi');
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body?: unknown) => request<T>('PATCH', path, body ?? {}),
  del: <T>(path: string) => request<T>('DELETE', path),
};

/** Uploads a picked image and returns its public URL. */
export async function uploadImage(asset: ImagePickerAsset): Promise<string> {
  const form = new FormData();
  if (Platform.OS === 'web' && asset.file) {
    form.append('file', asset.file);
  } else {
    const name = asset.fileName ?? `photo.${asset.mimeType?.split('/')[1] ?? 'jpg'}`;
    // React Native's FormData accepts { uri, name, type }
    form.append('file', { uri: asset.uri, name, type: asset.mimeType ?? 'image/jpeg' } as unknown as Blob);
  }
  const { url } = await request<{ url: string }>('POST', '/uploads', form);
  return url;
}

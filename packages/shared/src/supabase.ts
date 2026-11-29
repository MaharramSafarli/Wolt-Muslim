import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';
import { extra } from './config';

/**
 * The one Supabase connection of the app. The URL and the public "anon" key are put into the
 * build from environment variables (see app-config.js). The anon key is public by design:
 * Row Level Security and the database functions decide what each user may do.
 */
export const supabase = createClient(extra.supabase?.url || 'http://localhost:54321', extra.supabase?.anonKey || 'not-configured', {
  auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  realtime: { params: { eventsPerSecond: 5 } },
});

// Refresh the login token only while the app is in the foreground (recommended for React Native).
AppState.addEventListener('change', (s) => {
  if (s === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

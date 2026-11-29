import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CONFIG } from './config';

export const supabase: SupabaseClient | null =
  CONFIG.supabaseUrl && CONFIG.supabaseAnonKey
    ? createClient(CONFIG.supabaseUrl, CONFIG.supabaseAnonKey, {
        auth: { storage: AsyncStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
      })
    : null;

export interface Profile { id: string; pseudo: string | null; approved: boolean; is_admin: boolean }

export async function getProfile(): Promise<Profile | null> {
  if (!supabase) return null;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', u.user.id).maybeSingle();
  return (data as Profile) ?? null;
}

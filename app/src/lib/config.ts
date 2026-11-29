import Constants from 'expo-constants';

type Extra = { forecastUrl?: string; isobathsUrl?: string; supabaseUrl?: string; supabaseAnonKey?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const CONFIG = {
  forecastUrl: extra.forecastUrl ?? '',
  isobathsUrl: extra.isobathsUrl ?? '',
  supabaseUrl: extra.supabaseUrl ?? '',
  supabaseAnonKey: extra.supabaseAnonKey ?? '',
  tz: 'Indian/Reunion',
};

export const isConfigured = (u: string) => !!u && !u.includes('VOTRE-COMPTE');

import { createClient } from '@supabase/supabase-js';

// These are public browser credentials (publishable key), not service-role secrets.
// Environment variables override the fallback when the hosting platform provides them.
const supabaseUrl =
  import.meta.env.VITE_SUPABASE_URL || 'https://cofzxxiqtdbgxewvytiy.supabase.co';
const supabaseAnonKey =
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_mWBDP2QtLqJ2pzCHiy7QtQ_onwMpncB';

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;

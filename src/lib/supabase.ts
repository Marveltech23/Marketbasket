import { createClient } from '@supabase/supabase-js';

const cleanEnv = (val?: string) => (val || '').trim().replace(/^['"]|['"]$/g, '').trim();

const supabaseUrl = cleanEnv(import.meta.env.VITE_SUPABASE_URL)
  .replace(/\/rest\/v1\/?$/i, '')
  .replace(/\/+$/, '');
const supabaseAnonKey = cleanEnv(import.meta.env.VITE_SUPABASE_ANON_KEY);

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes('your-project-ref') &&
  !supabaseUrl.includes('your-project-id')
);

// Fallback client for when env variables are not yet provided
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

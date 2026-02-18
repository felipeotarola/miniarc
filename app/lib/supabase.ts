import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const hasSupabaseEnv = Boolean(supabaseUrl && supabaseAnonKey);

// Keep build/prerender from crashing when env vars are missing.
// Runtime requests will only work when real env vars are provided.
const safeSupabaseUrl = supabaseUrl ?? 'https://placeholder.supabase.co';
const safeSupabaseAnonKey =
  supabaseAnonKey ??
  'placeholder-anon-key-placeholder-anon-key-placeholder-anon-key';

if (!hasSupabaseEnv && process.env.NODE_ENV !== 'production') {
  console.warn(
    'Supabase env vars are missing (NEXT_PUBLIC_SUPABASE_URL/NEXT_PUBLIC_SUPABASE_ANON_KEY). Using placeholder client.'
  );
}

export const supabase = createClient(safeSupabaseUrl, safeSupabaseAnonKey);

export type Workspace = {
  id: string;
  name: string;
  nodes: unknown[];
  edges: unknown[];
  viewport: { x: number; y: number; zoom: number };
  created_at: string;
  updated_at: string;
};

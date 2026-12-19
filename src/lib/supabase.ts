import { createClient } from '@supabase/supabase-js'

// Each Cloudflare Worker must provide its own build-time Supabase project URL
// and public anon/publishable key. TEST and Production must never share values.
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

if (!supabaseUrl || !anonKey) {
  throw new Error('LUXCHINA configuration is incomplete: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are required.')
}

let parsedUrl: URL
try {
  parsedUrl = new URL(supabaseUrl)
} catch {
  throw new Error('LUXCHINA configuration error: VITE_SUPABASE_URL must be a valid HTTPS URL.')
}

if (parsedUrl.protocol !== 'https:' || !parsedUrl.hostname.endsWith('.supabase.co')) {
  throw new Error('LUXCHINA configuration error: VITE_SUPABASE_URL must use an HTTPS Supabase project URL.')
}

export const isSupabaseConfigured = true
export const supabase = createClient(parsedUrl.origin, anonKey)

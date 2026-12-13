import { createClient } from '@supabase/supabase-js'

// This branch is isolated to the LUXCHINA TEST Supabase project.
// Never fall back to Production credentials in a TEST build.
const testUrl = 'https://vieywnwltygfvjliaqdc.supabase.co'
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!anonKey) {
  throw new Error('LUXCHINA TEST configuration is incomplete: VITE_SUPABASE_ANON_KEY is missing.')
}

export const isSupabaseConfigured = true
export const supabase = createClient(testUrl, anonKey)

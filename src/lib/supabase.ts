import { createClient } from '@supabase/supabase-js'

// Production build variables take precedence. The public TEST project values below
// allow Cloudflare branch previews to work when preview build variables are absent.
const testPreviewUrl = 'https://vieywnwltygfvjliaqdc.supabase.co'
const testPreviewAnonKey = 'sb_publishable_zVBk1z5OzV-pjfNSTzaJOA_9f0weuFz'

const url = import.meta.env.VITE_SUPABASE_URL || testPreviewUrl
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || testPreviewAnonKey

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = createClient(url, anonKey)

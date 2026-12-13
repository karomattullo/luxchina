import { createClient } from '@supabase/supabase-js'

// The Cloudflare PR Preview must use the TEST project even when Cloudflare
// exposes Production build variables to Preview builds.
const testPreviewUrl = 'https://vieywnwltygfvjliaqdc.supabase.co'
const testPreviewAnonKey = 'sb_publishable_zVBk1z5OzV-pjfNSTzaJOA_9f0weuFz'
const isTestPreview = typeof window !== 'undefined'
  && window.location.hostname === 'fix-supabase-v2-integration-luxchina.amir-abos-2202.workers.dev'

const url = isTestPreview
  ? testPreviewUrl
  : (import.meta.env.VITE_SUPABASE_URL || testPreviewUrl)
const anonKey = isTestPreview
  ? testPreviewAnonKey
  : (import.meta.env.VITE_SUPABASE_ANON_KEY || testPreviewAnonKey)

export const isSupabaseConfigured = Boolean(url && anonKey)

export const supabase = createClient(url, anonKey)

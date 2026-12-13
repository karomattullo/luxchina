import { createClient } from '@supabase/supabase-js'

// This Preview is intentionally connected to the LUXCHINA Production project.
// Checkout and admin actions will affect live Production data.
const productionUrl = 'https://fbhoiffvepelmqcbexpc.supabase.co'
const productionAnonKey = 'sb_publishable_CzeyRYwbjqxlJBsQOzLZ5g_N35V99vz'

const url = import.meta.env.VITE_SUPABASE_URL || productionUrl
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || productionAnonKey

export const isSupabaseConfigured = Boolean(url && anonKey)
export const supabase = createClient(url, anonKey)

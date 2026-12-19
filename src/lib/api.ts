import { supabase } from './supabase'
import type { AdminStats, CreateOrderInput, CreateOrderResult, TrackedOrder } from '../types/database'

// v2 creates customer orders for an authenticated session. Anonymous Auth keeps checkout
// code-free while giving the database the user_id required by create_order_v2.
async function ensureCheckoutSession(): Promise<void> {
  const { data: current, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw new Error(sessionError.message)
  if (current.session) return
  const { error } = await supabase.auth.signInAnonymously()
  if (error) throw new Error(`anonymous_sign_in_disabled: ${error.message}`)
}

export async function createOrder(input: CreateOrderInput): Promise<CreateOrderResult> {
  await ensureCheckoutSession()
  const { data, error } = await supabase.rpc('create_order_v2', {
    p_customer: input.customer,
    p_items: input.items,
    p_idempotency_key: input.idempotencyKey,
  })
  if (error) throw new Error(error.message)
  return data as CreateOrderResult
}

export async function getAdminStats(): Promise<AdminStats> {
  const { data, error } = await supabase.rpc('admin_stats')
  if (error) throw new Error(error.message)
  return data as AdminStats
}

export async function trackOrder(orderNumber: string, phone: string): Promise<TrackedOrder | null> {
  const { data, error } = await supabase.rpc('track_order_v2', {
    p_order_number: orderNumber.trim(),
    p_phone: phone.trim(),
  })
  if (error) throw new Error(error.message)
  if (data && typeof data === 'object' && 'error' in data) {
    throw new Error(String((data as { error: string }).error))
  }
  return data as TrackedOrder | null
}

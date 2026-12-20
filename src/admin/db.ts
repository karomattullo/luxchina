import { supabase } from '../lib/supabase'
import type { Order, OrderItem, Product, TrackingStatus } from '../types/database'

export const BUCKET = 'product-images'
const fail = (e: { message: string } | null) => { if (e) throw new Error(e.message) }

export async function adminProducts(): Promise<Product[]> {
  const { data, error } = await supabase.from('products').select('*').order('created_at', { ascending: false })
  fail(error); return data as Product[]
}
export async function adminOrders(): Promise<Order[]> {
  const { data, error } = await supabase.from('orders')
    .select('*, tracking_history(created_at, seq, status:tracking_statuses(code,name_tj,name_ru))')
    .order('created_at', { ascending: false }).limit(500)
  fail(error)
  return (data ?? []) as unknown as Order[]
}
export async function adminOrder(id: string): Promise<{ order: Order; items: OrderItem[] } | null> {
  const { data: order, error } = await supabase.from('orders')
    .select('*, tracking_history(created_at, seq, status:tracking_statuses(code,name_tj,name_ru))')
    .eq('id', id).maybeSingle()
  fail(error); if (!order) return null
  const { data: items, error: e2 } = await supabase.from('order_items').select('*').eq('order_id', id)
  fail(e2)
  return { order: order as unknown as Order, items: (items ?? []) as OrderItem[] }
}
export async function adminTrackingStatuses(): Promise<TrackingStatus[]> {
  const { data, error } = await supabase.from('tracking_statuses')
    .select('id,code,name_tj,name_ru,sort_order,is_active').eq('is_active', true).order('sort_order')
  fail(error); return (data ?? []) as TrackingStatus[]
}
export async function setAdminTrackingStatus(orderId: string, statusId: string) {
  const { data, error } = await supabase.rpc('admin_set_tracking_status', {
    p_order_id: orderId, p_status_id: statusId, p_public_note: null, p_is_correction: false,
  })
  fail(error); return data
}
export async function setAdminOrderWeight(orderId: string, weightKg: number) {
  const { data, error } = await supabase.rpc('admin_set_order_weight', { p_order_id: orderId, p_weight_kg: weightKg })
  fail(error); return data
}
export async function setAdminDeliveryFee(orderId: string, fee: number) {
  const { data, error } = await supabase.rpc('admin_set_delivery_fee', { p_order_id: orderId, p_fee: fee })
  fail(error); return data
}
export async function uploadImage(file: File): Promise<string> {
  if (file.size > 5 * 1024 * 1024) throw new Error('Max 5 MB')
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, cacheControl: '31536000' })
  fail(error)
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}
export async function removeImages(urls: string[]) {
  const paths = urls.map((u) => u.split(`/${BUCKET}/`)[1]).filter(Boolean)
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths)
}

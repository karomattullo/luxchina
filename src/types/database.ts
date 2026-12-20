// Types for the original catalog tables and the LUXCHINA v2 migrations.
export type ProductType = 'in_stock' | 'by_order'
export type PaymentStatus = 'pending' | 'paid'
export type OrderStatus = 'new' | 'confirmed' | 'ordered_from_china' | 'in_transit' | 'arrived' | 'delivered' | 'cancelled'
export const ORDER_STATUSES: OrderStatus[] = ['new', 'confirmed', 'ordered_from_china', 'in_transit', 'arrived', 'delivered', 'cancelled']

export interface Profile { id: string; role: 'customer' | 'admin'; created_at: string }
export interface Banner {
  id: string; title_tj: string; title_ru: string; subtitle_tj: string; subtitle_ru: string
  image_url: string; link_url: string; sort_order: number; is_active: boolean; created_at: string; updated_at: string
}
export interface Category { id: string; slug: string; name_tj: string; name_ru: string; sort_order: number; created_at: string }
export interface Product {
  id: string; category_id: string | null; name_tj: string; name_ru: string
  description_tj: string; description_ru: string; price: number; discount_price: number | null
  product_type: ProductType; stock_quantity: number; sizes: string[]; colors: string[]
  images: string[]; is_new: boolean; is_featured: boolean; is_published: boolean
  created_at: string; updated_at: string
}
export interface Order {
  id: string; order_number: string; customer_name: string; phone: string
  city: string; address: string; comment: string; status: OrderStatus; payment_status: PaymentStatus
  total: number; created_at: string; updated_at: string
  user_id: string | null; delivery_method: 'pickup' | 'address' | null
  delivery_details: Record<string, string> | null
  delivery_fee: number | null; international_shipping_fee: number | null
  delivery_fee_pending: boolean; international_fee_pending: boolean
  cargo_weight_kg: number | null; cargo_rate_per_kg: number | null; cargo_weight_is_actual: boolean
  tracking_history?: { created_at: string; seq: number; status: { code: string; name_tj: string; name_ru: string } | null }[]
}
export interface OrderItem {
  id: string; order_id: string; product_id: string | null; product_name: string
  size: string | null; color: string | null; quantity: number; unit_price: number
}
export interface CheckoutCustomer {
  name: string; phone: string; delivery_method: 'pickup' | 'address'
  city?: string; district?: string; street?: string; house?: string
  recipient_phone?: string; instructions?: string; comment?: string
}
export interface CreateOrderInput {
  customer: CheckoutCustomer
  items: { product_id: string; quantity: number; size?: string | null; color?: string | null }[]
  idempotencyKey: string
}
export interface OrderLine { name_tj: string; name_ru: string; size: string | null; color: string | null; quantity: number; unit_price: number }
export interface CreateOrderResult {
  order_number: string; total: number; international_shipping_fee: number | null; delivery_fee: number | null
  international_fee_pending: boolean; delivery_fee_pending: boolean; grand_total: number | null
  fees_final: boolean; cargo_weight_kg: number | null; cargo_rate_per_kg: number | null
  items?: OrderLine[]; replayed?: boolean
}
export interface AdminStats {
  total_products: number; total_orders: number; new_orders: number; completed_orders: number; total_sales: number
}
export interface TrackingStep {
  code: string; name_tj: string; name_ru: string; sort_order: number; reached: boolean; current: boolean
}
export interface TrackingHistoryItem {
  code: string; name_tj: string; name_ru: string; at: string; note: string | null; is_correction: boolean
}
export interface TrackedOrder {
  order_number: string; status: OrderStatus; created_at: string; delivery_method: 'pickup' | 'address'
  total: number; international_shipping_fee: number | null; delivery_fee: number | null
  international_fee_pending: boolean; delivery_fee_pending: boolean; international_fee_status: 'pending' | 'final' | 'estimated' | 'none'
  cargo_weight_kg: number | null; cargo_rate_per_kg: number | null; grand_total: number | null; fees_final: boolean
  tracking_current_code: string | null; items: { name: string; size: string | null; color: string | null; quantity: number; unit_price: number }[]
  steps: TrackingStep[]; history: TrackingHistoryItem[]
}
export interface TrackingStatus {
  id: string; code: string; name_tj: string; name_ru: string; sort_order: number; is_active: boolean
}

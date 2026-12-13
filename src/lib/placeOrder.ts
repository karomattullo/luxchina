import type { CartLine } from '../store/shop'
import type { CreateOrderInput, CreateOrderResult } from '../types/database'
import { createOrder } from './api'
import { buildWhatsAppUrl, type WaLine } from './whatsapp'

export interface CheckoutForm {
  name: string; phone: string; delivery_method: 'pickup' | 'address'
  city: string; district: string; street: string; house: string
  recipient_phone: string; instructions: string; comment: string
}

/** Persist through the database first; WhatsApp opens only after a confirmed save. */
export async function placeOrder(
  form: CheckoutForm,
  cart: CartLine[],
  idempotencyKey: string,
  create: (i: CreateOrderInput) => Promise<CreateOrderResult> = createOrder,
): Promise<{ orderNumber: string; total: number; waUrl: string; result: CreateOrderResult }> {
  const input: CreateOrderInput = {
    customer: {
      name: form.name.trim(), phone: form.phone.trim(), delivery_method: form.delivery_method,
      ...(form.delivery_method === 'address' ? {
        city: form.city.trim(), district: form.district.trim(), street: form.street.trim(),
        house: form.house.trim(), recipient_phone: form.recipient_phone.trim(),
        instructions: form.instructions.trim(),
      } : {}),
      comment: form.comment.trim(),
    },
    items: cart.map((l) => ({ product_id: l.product_id, quantity: l.quantity, size: l.size, color: l.color })),
    idempotencyKey,
  }
  const r = await create(input)
  const lines: WaLine[] = r.items?.length
    ? r.items.map((i) => ({ name: i.name_tj || i.name_ru, size: i.size, color: i.color, quantity: i.quantity, unit_price: i.unit_price }))
    : cart.map((l) => ({ name: l.name_tj, size: l.size, color: l.color, quantity: l.quantity, unit_price: l.unit_price }))
  const waUrl = buildWhatsAppUrl({
    orderNumber: r.order_number, name: form.name.trim(), phone: form.phone.trim(), lines, total: r.total,
  })
  return { orderNumber: r.order_number, total: r.total, waUrl, result: r }
}

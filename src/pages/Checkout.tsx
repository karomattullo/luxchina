import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { placeOrder, type CheckoutForm } from '../lib/placeOrder'
import { money } from '../lib/products'
import { useShop } from '../store/shop'
import { btn, Empty, input } from '../components/ui'

function normalizePhone(value: string): string {
  const digits = value.replace(/\D/g, '')
  if (digits.length === 9) return `+992${digits}`
  if (digits.length === 12 && digits.startsWith('992')) return `+${digits}`
  return value.trim()
}

const initialForm: CheckoutForm = {
  name: '', phone: '', delivery_method: 'pickup', city: 'Исфара',
  district: '', street: '', house: '', recipient_phone: '', instructions: '', comment: '',
}

export default function Checkout() {
  const { t, pick } = useLang()
  const nav = useNavigate()
  const { cart, total, clear } = useShop()
  const [f, setF] = useState<CheckoutForm>(initialForm)
  const [idempotencyKey] = useState(() => crypto.randomUUID())
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  if (!cart.length) return <Empty text={t('cart.empty')} to="/catalog" cta={t('nav.catalog')} />

  const field = (k: keyof CheckoutForm, label: DictKey, required = true) => (
    <label className="block text-sm">
      <span className="mb-1 block font-medium">{t(label)}</span>
      <input className={input} required={required} maxLength={k === 'comment' || k === 'instructions' ? 300 : 150}
        value={String(f[k] ?? '')} onChange={(e) => setF({ ...f, [k]: e.target.value })}
        type={k === 'phone' || k === 'recipient_phone' ? 'tel' : 'text'} />
    </label>
  )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    const phone = normalizePhone(f.phone)
    const recipientPhone = normalizePhone(f.recipient_phone || f.phone)
    if (!/^\+992\d{9}$/.test(phone)) { setErr(t('err.phone')); return }
    if (f.delivery_method === 'address' && !/^\+992\d{9}$/.test(recipientPhone)) { setErr(t('err.phone')); return }
    setBusy(true); setErr('')
    try {
      const r = await placeOrder({ ...f, phone, recipient_phone: recipientPhone }, cart, idempotencyKey)
      clear()
      nav(`/order/${r.orderNumber}`, { state: { fresh: true, wa: r.waUrl }, replace: true })
    } catch (ex) {
      const m = (ex as Error).message
      setErr(m.includes('out_of_stock') || m.includes('product_unavailable') ? t('err.stock')
        : m.includes('invalid_phone') || m.includes('invalid_recipient_phone') ? t('err.phone')
        : m.includes('anonymous_sign_in_disabled') ? t('err.authSetup')
        : t('err.generic'))
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-lg animate-fade-up space-y-4 rounded-[2rem] border border-[#e4ecf7] bg-white p-5 shadow-[0_14px_40px_rgba(29,64,116,.075)] md:p-8">
      <h1 className="text-2xl font-black tracking-tight text-[#14294b] md:text-3xl">{t('checkout.title')}</h1>
      {field('name', 'checkout.name')}
      {field('phone', 'checkout.phone')}
      <label className="block text-sm">
        <span className="mb-1 block font-medium">{t('checkout.deliveryMethod')}</span>
        <select className={input} value={f.delivery_method} onChange={(e) => setF({ ...f, delivery_method: e.target.value as 'pickup' | 'address' })}>
          <option value="pickup">{t('checkout.pickup')}</option>
          <option value="address">{t('checkout.addressDelivery')}</option>
        </select>
      </label>
      {f.delivery_method === 'address' && (
        <div className="space-y-3 rounded-[1.4rem] border border-[#e3ebf8] bg-[#f2f6ff] p-4">
          <p className="text-sm font-semibold">{t('checkout.addressDelivery')}</p>
          {field('city', 'checkout.city')}
          {field('district', 'checkout.district')}
          {field('street', 'checkout.street')}
          {field('house', 'checkout.house')}
          {field('recipient_phone', 'checkout.recipientPhone', false)}
          {field('instructions', 'checkout.instructions', false)}
        </div>
      )}
      {field('comment', 'checkout.comment', false)}
      <section className="rounded-[1.4rem] border border-white bg-[#edf4ff] p-4">
        <h2 className="mb-2 font-bold">{t('checkout.review')}</h2>
        <ul className="divide-y divide-neutral-200 text-sm">
          {cart.map((l) => (
            <li key={l.key} className="flex justify-between gap-3 py-2">
              <span>{pick(l, 'name')}{[l.size, l.color].filter(Boolean).length > 0 && <span className="text-neutral-500"> · {[l.size, l.color].filter(Boolean).join(' · ')}</span>}
                <span className="block text-xs text-neutral-500">{l.quantity} × {money(l.unit_price)} ({t('checkout.each')})</span></span>
              <span className="font-semibold">{money(l.quantity * l.unit_price)}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 flex justify-between text-lg font-extrabold"><span>{t('cart.total')}</span><span>{money(total)}</span></p>
        <p className="mt-2 text-xs text-neutral-500">{t('checkout.shippingPending')}</p>
      </section>
      <p className="text-xs text-neutral-500">{t('checkout.waNote')}</p>
      {err && <p className="rounded-xl bg-red-50 p-3 text-sm text-brand-red">{err}</p>}
      <button disabled={busy} className={`${btn} w-full`}>{busy ? t('checkout.sending') : t('checkout.confirm')}</button>
    </form>
  )
}

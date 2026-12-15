import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorBox, input, Loading, btn } from '../components/ui'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { money } from '../lib/products'
import { supabase } from '../lib/supabase'
import { useLoad } from '../lib/useLoad'
import type { Order, TrackingStatus, PaymentStatus } from '../types/database'
import {
  adminOrder, adminOrders, adminTrackingStatuses, setAdminDeliveryFee,
  setAdminOrderWeight, setAdminTrackingStatus,
} from './db'

const TRACKING_CODES = ['accepted','packed','to_china_warehouse','at_china_warehouse','departed','border_crossed','in_isfara','ready_for_delivery','completed','delivered']
const COLORS: Record<string, string> = {
  accepted: 'bg-red-100 text-brand-red', packed: 'bg-blue-100 text-blue-800',
  to_china_warehouse: 'bg-purple-100 text-purple-800', at_china_warehouse: 'bg-indigo-100 text-indigo-800',
  departed: 'bg-amber-100 text-amber-800', border_crossed: 'bg-teal-100 text-teal-800',
  in_isfara: 'bg-cyan-100 text-cyan-800', ready_for_delivery: 'bg-green-100 text-green-800',
  completed: 'bg-green-100 text-green-800',
  new: 'bg-red-100 text-brand-red', confirmed: 'bg-blue-100 text-blue-800',
  ordered_from_china: 'bg-purple-100 text-purple-800', in_transit: 'bg-amber-100 text-amber-800',
  arrived: 'bg-teal-100 text-teal-800', delivered: 'bg-green-100 text-green-800',
  cancelled: 'bg-neutral-200 text-neutral-600',
}
function currentCode(o: Order): string {
  if (o.status === 'cancelled') return 'cancelled'
  const history = [...(o.tracking_history ?? [])].sort((a,b) =>
    new Date(a.created_at).getTime() - new Date(b.created_at).getTime() || a.seq - b.seq)
  return history[history.length - 1]?.status?.code ?? o.status
}
export function StatusBadge({ s }: { s: string }) {
  const { t } = useLang()
  const key = `status.${s}` as DictKey
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLORS[s] ?? 'bg-neutral-100 text-neutral-700'}`}>{t(key)}</span>
}
export function PayBadge({ p }: { p: PaymentStatus }) {
  const { t } = useLang()
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${p === 'paid' ? 'bg-green-100 text-green-800' : 'bg-amber-100 text-amber-800'}`}>{p === 'paid' ? t('a.payPaid') : t('a.payPending')}</span>
}

export function Orders() {
  const { t } = useLang()
  const { data, loading, error } = useLoad(adminOrders)
  const [q, setQ] = useState(''); const [st, setSt] = useState('')
  const n = q.trim().toLowerCase()
  const items = (data ?? []).filter((o) => (!st || currentCode(o) === st) &&
    (!n || `${o.order_number} ${o.customer_name} ${o.phone}`.toLowerCase().includes(n)))
  return (
    <div>
      <div className="mb-4 grid gap-2 md:grid-cols-[1fr_220px]">
        <input className={input} placeholder={t('a.searchOrders')} value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={input} value={st} onChange={(e) => setSt(e.target.value)}>
          <option value="">{t('a.all')}</option>
          {TRACKING_CODES.map((s) => <option key={s} value={s}>{t(`status.${s}` as DictKey)}</option>)}
          <option value="cancelled">{t('status.cancelled')}</option>
        </select>
      </div>
      {loading && <Loading />}{error && <ErrorBox msg={error} />}
      {!loading && !items.length && <p className="py-10 text-center text-neutral-500">{t('a.noOrders')}</p>}
      <ul className="divide-y rounded-[1.5rem] border border-white bg-white/90 shadow-[0_10px_30px_rgba(36,83,150,.08)]">
        {items.map((o) => (
          <li key={o.id}><Link to={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm hover:bg-brand-gray">
            <span><b>{o.order_number}</b> · {o.customer_name}<br /><span className="text-neutral-500">{[o.phone, o.city].filter(Boolean).join(' · ')} · {new Date(o.created_at).toLocaleDateString('ru-RU')}</span></span>
            <span className="flex items-center gap-3 font-medium">{money(o.total)}<PayBadge p={o.payment_status} /><StatusBadge s={currentCode(o)} /></span>
          </Link></li>
        ))}
      </ul>
    </div>
  )
}

export function OrderDetail() {
  const { id } = useParams(); const { t, lang } = useLang()
  const [tick, setTick] = useState(0); const [msg, setMsg] = useState(''); const [err, setErr] = useState('')
  const [statuses, setStatuses] = useState<TrackingStatus[]>([])
  const [weight, setWeight] = useState('')
  const [deliveryFee, setDeliveryFee] = useState('')
  const [saving, setSaving] = useState(false)
  const { data, loading, error } = useLoad(() => adminOrder(id ?? ''), [id, tick])
  useEffect(() => { adminTrackingStatuses().then(setStatuses).catch((e) => setErr(e.message)) }, [])
  if (loading) return <Loading />
  if (error) return <ErrorBox msg={error} />
  if (!data) return <p className="py-10 text-center">{t('common.notFound')}</p>
  const { order: o, items } = data
  const status = currentCode(o)
  const locked = status === 'cancelled'
  const currentSort = statuses.find((s) => s.code === status)?.sort_order ?? 0
  const nextStatuses = statuses.filter((s) => s.sort_order > currentSort).slice(0,1)
  const fmt = (v: number | null, pending: boolean) => pending || v === null ? t('track.pending') : money(v)
  const run = async (fn: () => Promise<unknown>) => {
    setErr(''); setMsg(''); setSaving(true)
    try { await fn(); setMsg(t('a.saved')); setTick((x) => x + 1) }
    catch (e) { setErr((e as Error).message) }
    finally { setSaving(false) }
  }
  const change = async (code: string) => {
    if (code === status) return
    if (code === 'cancelled') {
      if (status === 'completed' || o.status === 'delivered') return
      if (!window.confirm(t('a.confirmCancel'))) return
      await run(async () => {
        const { error: e } = await supabase.from('orders').update({ status: 'cancelled' }).eq('id', o.id)
        if (e) throw e
      })
      return
    }
    const target = statuses.find((s) => s.code === code)
    if (!target) return
    await run(() => setAdminTrackingStatus(o.id, target.id))
  }
  const changePay = async (p: PaymentStatus) => {
    if (p === o.payment_status) return
    await run(async () => {
      const { error: e } = await supabase.from('orders').update({ payment_status: p }).eq('id', o.id)
      if (e) throw e
    })
  }
  const name = (s: TrackingStatus) => lang === 'tj' ? s.name_tj : s.name_ru
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <Link to="/admin/orders" className="text-sm text-neutral-500">← {t('a.back')}</Link>
      <div className="rounded-[1.5rem] border border-white bg-gradient-to-br from-white to-[#f5f8ff] p-5 shadow-[0_10px_30px_rgba(36,83,150,.08)]">
        <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-extrabold">{o.order_number}</h1><StatusBadge s={status} /></div>
        <p className="mt-1 text-xs text-neutral-500">{new Date(o.created_at).toLocaleString('ru-RU')}</p>
        <dl className="mt-4 space-y-1 text-sm">
          <div><dt className="inline font-medium">{t('a.customer')}: </dt><dd className="inline">{o.customer_name}</dd></div>
          <div><dt className="inline font-medium">{t('checkout.phone')}: </dt><dd className="inline"><a className="text-brand-red underline" href={`tel:${o.phone}`}>{o.phone}</a></dd></div>
          {o.city && <div><dt className="inline font-medium">{t('checkout.city')}: </dt><dd className="inline">{o.city}</dd></div>}
          {o.address && <div><dt className="inline font-medium">{t('checkout.address')}: </dt><dd className="inline">{o.address}</dd></div>}
          {o.delivery_details && <div><dt className="inline font-medium">{t('checkout.district')}: </dt><dd className="inline">{[o.delivery_details.district,o.delivery_details.street,o.delivery_details.house].filter(Boolean).join(', ')}</dd></div>}
          {o.comment && <div><dt className="inline font-medium">{t('checkout.comment')}: </dt><dd className="inline">{o.comment}</dd></div>}
        </dl>
      </div>
      <div className="rounded-[1.5rem] border border-white bg-gradient-to-br from-white to-[#f5f8ff] p-5 shadow-[0_10px_30px_rgba(36,83,150,.08)]">
        <h2 className="mb-2 font-bold">{t('a.items')}</h2>
        <ul className="divide-y text-sm">{items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2"><span>{i.product_name} {[i.size, i.color].filter(Boolean).join(' · ')} × {i.quantity}</span><span>{money(i.unit_price * i.quantity)}</span></li>))}</ul>
        <p className="mt-3 flex justify-between text-lg font-extrabold"><span>{t('track.productsTotal')}</span><span>{money(o.total)}</span></p>
        <dl className="mt-3 space-y-1 border-t pt-3 text-sm">
          <div className="flex justify-between gap-3"><dt>{t('track.cargo')}</dt><dd>{fmt(o.international_shipping_fee, o.international_fee_pending)}</dd></div>
          <div className="flex justify-between gap-3"><dt>{t('track.localDelivery')}</dt><dd>{fmt(o.delivery_fee, o.delivery_fee_pending)}</dd></div>
          {o.cargo_weight_kg !== null && <div className="flex justify-between gap-3"><dt>{t('track.weight')}</dt><dd>{o.cargo_weight_kg} кг {o.cargo_weight_is_actual ? t('track.final') : t('track.estimated')}</dd></div>}
        </dl>
      </div>
      <div className="rounded-2xl bg-white p-5 shadow-card">
        <label className="mb-2 block text-sm font-medium">{t('track.status')}</label>
        <select className={input} value={status} disabled={locked || saving} onChange={(e) => change(e.target.value)}>
          {!statuses.some((s) => s.code === status) && <option value={status}>{status}</option>}{statuses.filter((s) => s.code === status || (nextStatuses.length > 0 && s.sort_order === nextStatuses[0].sort_order)).map((s) => <option key={s.id} value={s.code}>{name(s)}</option>)}
          {locked && <option value="cancelled">{t('status.cancelled')}</option>}
          {!locked && status !== 'completed' && o.status !== 'delivered' && <option value="cancelled">{t('status.cancelled')}</option>}
        </select>
        {!locked && nextStatuses.length > 0 && <p className="mt-2 text-xs text-neutral-500">{t('a.nextStatus')}: {name(nextStatuses[0])}</p>}
        {locked && <p className="mt-2 text-xs text-neutral-500">{t('a.cancelLocked')}</p>}
      </div>
      {!locked && (
        <div className="rounded-2xl bg-white p-5 shadow-card">
          <label className="mb-2 block text-sm font-medium">{t('a.actualWeightKg')}</label>
          <div className="flex gap-2"><input className={input} type="number" min="0.001" step="0.001" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder={o.cargo_weight_kg === null ? '' : String(o.cargo_weight_kg)} />
            <button type="button" disabled={saving || !weight || Number(weight) <= 0} className={btn} onClick={() => run(() => setAdminOrderWeight(o.id, Number(weight)))}>{t('a.save')}</button></div>
        </div>
      )}
      {o.delivery_method === 'address' && !locked && (
        <div className="rounded-2xl bg-white p-5 shadow-card">
          <label className="mb-2 block text-sm font-medium">{t('a.deliveryFeeTjs')}</label>
          <div className="flex gap-2"><input className={input} type="number" min="0" step="0.01" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} placeholder={o.delivery_fee === null ? '' : String(o.delivery_fee)} />
            <button type="button" disabled={saving || deliveryFee === '' || Number(deliveryFee) < 0} className={btn} onClick={() => run(() => setAdminDeliveryFee(o.id, Number(deliveryFee)))}>{t('a.save')}</button></div>
        </div>
      )}
      <div className="rounded-2xl bg-white p-5 shadow-card">
        <label className="mb-2 block text-sm font-medium">{t('a.payment')}</label>
        <select className={input} value={o.payment_status} disabled={locked || saving} onChange={(e) => changePay(e.target.value as PaymentStatus)}>
          <option value="pending">{t('a.payPending')}</option><option value="paid">{t('a.payPaid')}</option></select>
        {msg && <p className="mt-2 text-sm text-green-700">{msg}</p>}{err && <p className="mt-2 text-sm text-brand-red">{err}</p>}
      </div>
    </div>
  )
}

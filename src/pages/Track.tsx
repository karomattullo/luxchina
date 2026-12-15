import { useEffect, useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useLang } from '../i18n'
import { trackOrder } from '../lib/api'
import { money } from '../lib/products'
import { btn, input } from '../components/ui'
import type { TrackedOrder } from '../types/database'

export default function Track() {
  const { orderNumber } = useParams()
  const st = useLocation().state as { fresh?: boolean; wa?: string } | null
  const fresh = st?.fresh
  const wa = st?.wa
  const { t, lang } = useLang()
  const [num, setNum] = useState(orderNumber ?? '')
  const [phone, setPhone] = useState('')
  const [res, setRes] = useState<TrackedOrder | null>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!fresh || !wa || !orderNumber) return
    const k = `luxchina.wa.${orderNumber}`
    try { if (sessionStorage.getItem(k)) return } catch { /* ignore */ }
    const id = window.setTimeout(() => {
      try { sessionStorage.setItem(k, '1') } catch { /* ignore */ }
      window.location.href = wa
    }, 1200)
    return () => window.clearTimeout(id)
  }, [fresh, wa, orderNumber])

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setMsg(''); setRes(null)
    try {
      const r = await trackOrder(num, phone)
      if (r) setRes(r)
      else setMsg(t('track.notFound'))
    } catch (error) {
      setMsg((error as Error).message.includes('rate_limited') ? t('err.rateLimited') : t('err.generic'))
    }
  }
  const name = (s: { name_tj: string; name_ru: string }) => lang === 'tj' ? s.name_tj : s.name_ru
  const fee = (value: number | null, pending: boolean) => pending || value === null ? t('track.pending') : money(value)

  return (
    <div className="mx-auto max-w-lg animate-fade-up">
      {fresh && orderNumber && (
        <div className="mb-6 rounded-[1.8rem] border border-[#dfe9f8] bg-gradient-to-br from-[#eaf2ff] to-white p-6 text-center shadow-[0_14px_36px_rgba(29,64,116,.08)]">
          <p className="text-sm text-neutral-600">{t('order.number')}</p>
          <p className="text-3xl font-black tracking-tight text-[#1769ff]">{orderNumber}</p>
          <p className="mt-2 text-sm">{t('order.thanks')}</p>
          <p className="mt-2 text-sm">{t('order.payNote')}</p>
          {wa && <a href={wa} className={`${btn} mt-4`}>{t('order.openWa')}</a>}
        </div>
      )}
      <h1 className="text-2xl font-black tracking-tight text-[#14294b] md:text-3xl">{t('track.title')}</h1>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <input className={input} required value={num} onChange={(e) => setNum(e.target.value)} placeholder={t('order.number')} />
        <input className={input} required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('checkout.phone')} />
        <button className={`${btn} w-full`}>{t('track.find')}</button>
      </form>
      {msg && <p className="mt-4 text-sm text-[#1769ff]">{msg}</p>}
      {res && (
        <div className="mt-6 space-y-4 rounded-[1.8rem] border border-[#e4ecf7] bg-white p-5 text-sm shadow-[0_12px_34px_rgba(29,64,116,.07)]">
          <div>
            <p className="font-bold">{res.order_number}</p>
            <p className="mt-1 font-semibold text-brand-red">{res.history.length ? name({ name_tj: res.history[res.history.length - 1].name_tj, name_ru: res.history[res.history.length - 1].name_ru }) : t('track.status')}</p>
          </div>
          <section>
            <h2 className="mb-2 font-bold">{t('track.timeline')}</h2>
            <ol className="space-y-2">
              {res.steps.map((s) => (
                <li key={s.code} className="flex items-start gap-2">
                  <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${s.current ? 'bg-[#1769ff]' : s.reached ? 'bg-green-600' : 'bg-neutral-300'}`} />
                  <span className={s.current ? 'font-bold' : s.reached ? 'text-neutral-700' : 'text-neutral-400'}>{name(s)}</span>
                </li>
              ))}
            </ol>
          </section>
          <section>
            <h2 className="mb-2 font-bold">{t('track.history')}</h2>
            <ol className="space-y-3 border-l border-neutral-200 pl-3">
              {res.history.map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  <p className="font-medium">{name(h)} {h.is_correction && <span className="text-xs text-amber-700">({t('track.corrected')})</span>}</p>
                  <p className="text-xs text-neutral-500">{new Date(h.at).toLocaleString(lang === 'tj' ? 'tg-TJ' : 'ru-RU')}</p>
                  {h.note && <p className="mt-1 text-neutral-600">{t('track.note')}: {h.note}</p>}
                </li>
              ))}
            </ol>
          </section>
          <ul className="divide-y">
            {res.items.map((i, k) => (
              <li key={k} className="flex justify-between py-2"><span>{i.name} {[i.size, i.color].filter(Boolean).join(' · ')} × {i.quantity}</span><span>{money(i.unit_price * i.quantity)}</span></li>
            ))}
          </ul>
          <dl className="space-y-2 border-t pt-3">
            <div className="flex justify-between gap-3"><dt>{t('track.productsTotal')}</dt><dd className="font-semibold">{money(res.total)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{t('track.cargo')}</dt><dd className="text-right">{fee(res.international_shipping_fee, res.international_fee_pending)}</dd></div>
            <div className="flex justify-between gap-3"><dt>{t('track.localDelivery')}</dt><dd className="text-right">{fee(res.delivery_fee, res.delivery_fee_pending)}</dd></div>
            {res.cargo_weight_kg !== null && <div className="flex justify-between gap-3"><dt>{t('track.weight')} ({res.international_fee_status === 'final' ? t('track.final') : t('track.estimated')})</dt><dd>{res.cargo_weight_kg} кг</dd></div>}
            <div className="flex justify-between gap-3 border-t pt-2 font-extrabold"><dt>{t('track.grandTotal')}</dt><dd>{res.grand_total === null ? t('track.pending') : money(res.grand_total)}</dd></div>
          </dl>
        </div>
      )}
    </div>
  )
}

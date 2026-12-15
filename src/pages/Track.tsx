import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useLocation, useParams } from 'react-router-dom'
import { useLang } from '../i18n'
import { trackOrder } from '../lib/api'
import { money } from '../lib/products'
import { btn, input } from '../components/ui'
import type { TrackedOrder, TrackingHistoryItem, TrackingStep } from '../types/database'

function formatDate(value: string, lang: 'tj' | 'ru') {
  return new Date(value).toLocaleString(lang === 'tj' ? 'tg-TJ' : 'ru-RU', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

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
  const [busy, setBusy] = useState(false)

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
    e.preventDefault(); setMsg(''); setRes(null); setBusy(true)
    try {
      const r = await trackOrder(num, phone)
      if (r) setRes(r)
      else setMsg(t('track.notFound'))
    } catch (error) {
      setMsg((error as Error).message.includes('rate_limited') ? t('err.rateLimited') : t('err.generic'))
    } finally { setBusy(false) }
  }
  const name = (s: { name_tj: string; name_ru: string }) => lang === 'tj' ? s.name_tj : s.name_ru
  const fee = (value: number | null, pending: boolean) => pending || value === null ? t('track.pending') : money(value)
  const latestByCode = useMemo(() => {
    const map = new Map<string, TrackingHistoryItem>()
    for (const item of (res?.history ?? [])) map.set(item.code, item)
    return map
  }, [res])
  const progress = useMemo(() => {
    if (!res?.steps.length) return 0
    const reached = res.steps.filter(s => s.reached).length
    return Math.min(100, Math.round((reached / res.steps.length) * 100))
  }, [res])
  const currentStep = res?.steps.find(s => s.current)
  const cancelled = res?.status === 'cancelled'

  return (
    <div className="mx-auto max-w-2xl animate-fade-up">
      {fresh && orderNumber && (
        <div className="mb-6 rounded-[1.8rem] border border-[#dfe9f8] bg-gradient-to-br from-[#eaf2ff] to-white p-6 text-center shadow-[0_14px_36px_rgba(29,64,116,.08)]">
          <p className="text-sm text-neutral-600">{t('order.number')}</p>
          <p className="text-3xl font-black tracking-tight text-[#1769ff]">{orderNumber}</p>
          <p className="mt-2 text-sm">{t('order.thanks')}</p>
          <p className="mt-2 text-sm">{t('order.payNote')}</p>
          {wa && <a href={wa} className={`${btn} mt-4`}>{t('order.openWa')}</a>}
        </div>
      )}
      <div className="mb-5">
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#1769ff]">LUXCHINA TRACKING</p>
        <h1 className="mt-1 text-2xl font-black tracking-tight text-[#14294b] md:text-3xl">{t('track.title')}</h1>
        <p className="mt-2 text-sm text-slate-500">{t('track.subtitle')}</p>
      </div>
      <form onSubmit={submit} className="grid gap-3 rounded-2xl border border-[#e4ecf7] bg-white p-4 shadow-[0_10px_28px_rgba(29,64,116,.06)] sm:grid-cols-[1fr_1fr_auto]">
        <input className={input} required value={num} onChange={(e) => setNum(e.target.value)} placeholder={t('order.number')} />
        <input className={input} required type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('checkout.phone')} />
        <button disabled={busy} className={`${btn} min-w-28`}>{busy ? t('common.loading') : t('track.find')}</button>
      </form>
      {msg && <p role="alert" className="mt-4 rounded-xl bg-blue-50 p-3 text-sm text-[#1769ff]">{msg}</p>}
      {res && (
        <div className="mt-6 space-y-4">
          <section className="overflow-hidden rounded-[1.8rem] border border-[#e2eaf6] bg-white shadow-[0_14px_38px_rgba(29,64,116,.07)]">
            <div className="bg-gradient-to-r from-[#102344] to-[#174b91] p-5 text-white sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-semibold uppercase tracking-wider text-blue-200">{t('order.number')}</p><p className="mt-1 text-2xl font-black tracking-wide">{res.order_number}</p></div>
                <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${cancelled ? 'bg-red-100 text-red-700' : 'bg-white/15 text-white'}`}>{cancelled ? t('status.cancelled') : currentStep ? name(currentStep) : t('track.status')}</span>
              </div>
              <div className="mt-5 flex items-center justify-between text-xs text-blue-100"><span>{t('track.progress')}</span><b>{progress}%</b></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[#69b1ff] transition-all" style={{ width: `${progress}%` }} /></div>
              {currentStep && <p className="mt-3 text-sm text-blue-100">{t('track.currentStage')}: <strong className="text-white">{name(currentStep)}</strong></p>}
              {cancelled && <p className="mt-3 text-sm text-red-100">{t('track.cancelledInfo')}</p>}
            </div>
            <div className="p-5 sm:p-6">
              <div className="mb-5 flex items-center justify-between gap-2"><h2 className="font-extrabold text-[#14294b]">{t('track.timeline')}</h2><span className="text-xs text-slate-400">{t('track.updated')}: {res.history.length ? formatDate(res.history[res.history.length - 1].at, lang) : formatDate(res.created_at, lang)}</span></div>
              <ol className="space-y-0">
                {res.steps.map((s: TrackingStep, index) => {
                  const event = latestByCode.get(s.code)
                  const isLast = index === res.steps.length - 1
                  return (
                    <li key={s.code} className="relative flex gap-4 pb-6 last:pb-0">
                      {!isLast && <span className={`absolute left-[15px] top-8 h-[calc(100%-1.5rem)] w-px ${s.reached ? 'bg-[#78aaf4]' : 'bg-slate-200'}`} />}
                      <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-black ${s.current ? 'border-[#1769ff] bg-[#1769ff] text-white shadow-[0_0_0_4px_rgba(23,105,255,.12)]' : s.reached ? 'border-[#1769ff] bg-[#edf4ff] text-[#1769ff]' : 'border-slate-200 bg-white text-slate-300'}`}>{s.reached ? '✓' : index + 1}</span>
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="flex flex-wrap items-center gap-2"><p className={`text-sm ${s.current ? 'font-extrabold text-[#14294b]' : s.reached ? 'font-semibold text-slate-700' : 'font-medium text-slate-400'}`}>{name(s)}</p>{s.current && !cancelled && <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#1769ff]">{t('track.current')}</span>}</div>
                        {event ? <p className="mt-1 text-xs text-slate-500">{formatDate(event.at, lang)}</p> : <p className="mt-1 text-xs text-slate-400">{s.reached ? t('track.dateUnavailable') : t('track.waiting')}</p>}
                        {event?.note && <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-600">{t('track.note')}: {event.note}</p>}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </div>
          </section>
          {res.history.length > 0 && (
            <details className="rounded-2xl border border-[#e4ecf7] bg-white p-4 shadow-[0_8px_24px_rgba(29,64,116,.04)]">
              <summary className="cursor-pointer list-none font-bold text-[#14294b]">{t('track.history')} <span className="ml-1 text-xs font-medium text-slate-400">({res.history.length})</span></summary>
              <ol className="mt-4 space-y-3 border-l border-slate-200 pl-4">
                {[...res.history].reverse().map((h, i) => (
                  <li key={`${h.at}-${i}`}>
                    <p className="text-sm font-semibold text-slate-700">{name(h)} {h.is_correction && <span className="text-xs text-amber-700">({t('track.corrected')})</span>}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatDate(h.at, lang)}</p>
                    {h.note && <p className="mt-1 text-xs text-slate-600">{t('track.note')}: {h.note}</p>}
                  </li>
                ))}
              </ol>
            </details>
          )}
          <section className="rounded-2xl border border-[#e4ecf7] bg-white p-5 shadow-[0_8px_24px_rgba(29,64,116,.04)]">
            <h2 className="mb-3 font-extrabold text-[#14294b]">{t('track.orderDetails')}</h2>
            <ul className="divide-y text-sm">{res.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-3 py-2"><span>{i.name} {[i.size, i.color].filter(Boolean).join(' · ')} × {i.quantity}</span><span className="shrink-0 font-semibold">{money(i.unit_price * i.quantity)}</span></li>
            ))}</ul>
            <dl className="mt-3 space-y-2 border-t pt-3 text-sm">
              <div className="flex justify-between gap-3"><dt>{t('track.productsTotal')}</dt><dd className="font-semibold">{money(res.total)}</dd></div>
              <div className="flex justify-between gap-3"><dt>{t('track.cargo')}</dt><dd className="text-right">{fee(res.international_shipping_fee, res.international_fee_pending)}</dd></div>
              <div className="flex justify-between gap-3"><dt>{t('track.localDelivery')}</dt><dd className="text-right">{fee(res.delivery_fee, res.delivery_fee_pending)}</dd></div>
              {res.cargo_weight_kg !== null && <div className="flex justify-between gap-3"><dt>{t('track.weight')} ({res.international_fee_status === 'final' ? t('track.final') : t('track.estimated')})</dt><dd>{res.cargo_weight_kg} кг</dd></div>}
              <div className="flex justify-between gap-3 border-t pt-2 text-base font-extrabold"><dt>{t('track.grandTotal')}</dt><dd>{res.grand_total === null ? t('track.pending') : money(res.grand_total)}</dd></div>
            </dl>
          </section>
        </div>
      )}
    </div>
  )
}

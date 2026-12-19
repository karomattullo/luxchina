import { useCallback, useEffect, useState } from 'react'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'

type RequestRow = {
  id: string; customer_name: string; phone: string; product_url: string | null
  image_path: string | null; details: string | null; status: 'new' | 'contacted' | 'closed'; created_at: string
}

export default function CustomerRequestsAdmin() {
  const { lang } = useLang()
  const ru = lang === 'ru'
  const [rows, setRows] = useState<RequestRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [preview, setPreview] = useState<Record<string, string>>({})
  const [busyId, setBusyId] = useState('')

  const load = useCallback(async () => {
    setLoading(true); setError('')
    const { data, error: e } = await supabase.from('customer_product_requests').select('*').order('created_at', { ascending: false }).limit(300)
    if (e) setError(e.message)
    else setRows((data ?? []) as RequestRow[])
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const openImage = async (row: RequestRow) => {
    if (!row.image_path) return
    setBusyId(row.id)
    const { data, error: e } = await supabase.storage.from('customer-product-requests').createSignedUrl(row.image_path, 300)
    if (e) setError(e.message)
    else if (data?.signedUrl) setPreview((p) => ({ ...p, [row.id]: data.signedUrl }))
    setBusyId('')
  }

  const setStatus = async (id: string, status: RequestRow['status']) => {
    setBusyId(id)
    const { error: e } = await supabase.from('customer_product_requests').update({ status }).eq('id', id)
    if (e) setError(e.message)
    else setRows((all) => all.map((r) => r.id === id ? { ...r, status } : r))
    setBusyId('')
  }

  const date = (value: string) => new Date(value).toLocaleString(ru ? 'ru-RU' : 'tg-TJ', { dateStyle: 'medium', timeStyle: 'short' })
  const statusLabel = (s: RequestRow['status']) => ru ? ({ new: 'Новая', contacted: 'Связались', closed: 'Закрыта' }[s]) : ({ new: 'Нав', contacted: 'Тамос шуд', closed: 'Пӯшида' }[s])

  return <div>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#7c91b2]">LUXCHINA</p><h1 className="mt-1 text-2xl font-black text-[#14294b]">{ru ? 'Заявки на товары' : 'Дархостҳои маҳсулот'}</h1><p className="mt-1 text-sm text-[#7185a4]">{ru ? 'Фото и ссылки, отправленные клиентами.' : 'Аксҳо ва ссылкаҳои фиристодаи муштариён.'}</p></div><button onClick={() => void load()} className="rounded-xl border border-[#dce7f7] bg-white px-4 py-2.5 text-sm font-bold text-[#1769ff]">{ru ? 'Обновить' : 'Навсозӣ'}</button></div>
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? <div className="rounded-2xl bg-white p-6 text-sm text-[#7185a4]">{ru ? 'Загрузка…' : 'Бор шуда истодааст…'}</div> :
      rows.length === 0 ? <div className="rounded-2xl border border-[#e1eafa] bg-white p-8 text-center text-sm text-[#7185a4]">{ru ? 'Заявок пока нет.' : 'Ҳоло дархост нест.'}</div> :
      <div className="space-y-3">{rows.map((r) => <article key={r.id} className="rounded-2xl border border-[#e1eafa] bg-white p-4 shadow-[0_6px_20px_rgba(29,64,116,.045)]">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-extrabold text-[#1b3152]">{r.customer_name}</h2><a className="mt-1 block text-sm font-bold text-[#1769ff]" href={`https://wa.me/${r.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noreferrer">{r.phone} ↗</a><p className="mt-1 text-[11px] text-[#91a1b8]">{date(r.created_at)}</p></div><select aria-label={ru ? 'Статус' : 'Ҳолат'} value={r.status} disabled={busyId === r.id} onChange={(e) => void setStatus(r.id, e.target.value as RequestRow['status'])} className="rounded-xl border border-[#dce7f7] bg-[#f8faff] px-3 py-2 text-xs font-bold text-[#304867]"><option value="new">{statusLabel('new')}</option><option value="contacted">{statusLabel('contacted')}</option><option value="closed">{statusLabel('closed')}</option></select></div>
        {r.product_url && <a href={r.product_url} target="_blank" rel="noreferrer" className="mt-3 inline-flex max-w-full break-all text-sm font-bold text-[#1769ff] underline">{ru ? 'Открыть ссылку на товар' : 'Кушодани ссылкаи маҳсулот'} ↗</a>}
        {r.image_path && <div className="mt-3">{preview[r.id] ? <a href={preview[r.id]} target="_blank" rel="noreferrer" className="inline-block"><img src={preview[r.id]} alt="" className="max-h-52 max-w-full rounded-xl border border-[#e1eafa] object-contain" /></a> : <button disabled={busyId === r.id} onClick={() => void openImage(r)} className="rounded-xl bg-[#edf3ff] px-3 py-2 text-xs font-bold text-[#1769ff]">{busyId === r.id ? (ru ? 'Загрузка…' : 'Бор мешавад…') : (ru ? 'Показать фото' : 'Намоиши акс')}</button>}</div>}
        {r.details && <p className="mt-3 whitespace-pre-wrap rounded-xl bg-[#f7faff] p-3 text-sm leading-6 text-[#526783]">{r.details}</p>}
      </article>)}</div>}
  </div>
}

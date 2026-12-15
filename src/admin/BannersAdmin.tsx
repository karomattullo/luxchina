import { useEffect, useState, type FormEvent } from 'react'
import { btn, ErrorBox, input, Loading } from '../components/ui'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'
import type { Banner } from '../types/database'
import { removeImages, uploadImage } from './db'

const blank = { title_tj: '', title_ru: '', subtitle_tj: '', subtitle_ru: '', link_url: '', sort_order: '0', is_active: true }

export default function BannersAdmin() {
  const { t, lang } = useLang()
  const [items, setItems] = useState<Banner[]>([])
  const [form, setForm] = useState(blank)
  const [file, setFile] = useState<File | null>(null)
  const [editing, setEditing] = useState<Banner | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [err, setErr] = useState('')

  const load = async () => {
    setLoading(true)
    const { data, error } = await supabase.from('banners').select('*').order('sort_order').order('created_at', { ascending: false })
    if (error) setErr(error.message)
    else setItems((data ?? []) as Banner[])
    setLoading(false)
  }
  useEffect(() => { void load() }, [])

  const change = (key: keyof typeof blank, value: string | boolean) => setForm((old) => ({ ...old, [key]: value }))
  const reset = () => { setForm(blank); setFile(null); setEditing(null) }
  const edit = (b: Banner) => {
    setEditing(b)
    setForm({ title_tj: b.title_tj, title_ru: b.title_ru, subtitle_tj: b.subtitle_tj, subtitle_ru: b.subtitle_ru, link_url: b.link_url, sort_order: String(b.sort_order), is_active: b.is_active })
    setFile(null)
    setErr('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    setErr('')
    if (!form.title_tj.trim() || !form.title_ru.trim() || (!file && !editing?.image_url)) { setErr(t('a.bannerImageRequired')); return }
    setBusy(true)
    let imageUrl = editing?.image_url ?? ''
    try {
      if (file) imageUrl = await uploadImage(file)
      const payload = {
        title_tj: form.title_tj.trim(), title_ru: form.title_ru.trim(),
        subtitle_tj: form.subtitle_tj.trim(), subtitle_ru: form.subtitle_ru.trim(),
        image_url: imageUrl, link_url: form.link_url.trim(),
        sort_order: Math.floor(Number(form.sort_order)) || 0, is_active: form.is_active,
      }
      const result = editing
        ? await supabase.from('banners').update(payload).eq('id', editing.id)
        : await supabase.from('banners').insert(payload)
      if (result.error) throw new Error(result.error.message)
      if (file && editing?.image_url) await removeImages([editing.image_url]).catch(() => undefined)
      reset()
      await load()
    } catch (ex) {
      if (file && imageUrl && imageUrl !== editing?.image_url) await removeImages([imageUrl]).catch(() => undefined)
      setErr((ex as Error).message)
    } finally { setBusy(false) }
  }

  const toggle = async (b: Banner) => {
    const { error } = await supabase.from('banners').update({ is_active: !b.is_active }).eq('id', b.id)
    if (error) setErr(error.message)
    else setItems((old) => old.map((x) => x.id === b.id ? { ...x, is_active: !x.is_active } : x))
  }

  const move = async (id: string, direction: -1 | 1) => {
    const ordered = [...items].sort((a, b) => a.sort_order - b.sort_order)
    const index = ordered.findIndex((b) => b.id === id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= ordered.length) return
    const [picked] = ordered.splice(index, 1)
    ordered.splice(target, 0, picked)
    const results = await Promise.all(ordered.map((b, i) => supabase.from('banners').update({ sort_order: (i + 1) * 10 }).eq('id', b.id)))
    const failed = results.find((r) => r.error)
    if (failed?.error) setErr(failed.error.message)
    else setItems(ordered.map((b, i) => ({ ...b, sort_order: (i + 1) * 10 })))
  }

  const del = async (b: Banner) => {
    if (!window.confirm(t('a.confirmDelete'))) return
    const { error } = await supabase.from('banners').delete().eq('id', b.id)
    if (error) { setErr(error.message); return }
    await removeImages([b.image_url]).catch(() => undefined)
    if (editing?.id === b.id) reset()
    await load()
  }

  return (
    <div className="space-y-5">
      <div><h1 className="text-xl font-black text-[#14294b]">{t('a.banners')}</h1><p className="mt-1 text-sm text-neutral-500">{lang === 'tj' ? 'Баннерҳои саҳифаи асосиро идора кунед.' : 'Управляйте баннерами главной страницы.'}</p></div>
      {err && <ErrorBox msg={err} />}
      <form onSubmit={save} className="space-y-4 rounded-[1.5rem] border border-white bg-white p-4 shadow-[0_10px_30px_rgba(36,83,150,.08)] md:p-6">
        <h2 className="font-extrabold">{editing ? t('a.edit') : t('a.add')}</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.nameTj')}</span><input className={input} required value={form.title_tj} onChange={(e) => change('title_tj', e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.nameRu')}</span><input className={input} required value={form.title_ru} onChange={(e) => change('title_ru', e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.bannerSubtitle')} · TJ</span><textarea className={input} rows={2} value={form.subtitle_tj} onChange={(e) => change('subtitle_tj', e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.bannerSubtitle')} · RU</span><textarea className={input} rows={2} value={form.subtitle_ru} onChange={(e) => change('subtitle_ru', e.target.value)} /></label>
          <label className="block text-sm md:col-span-2"><span className="mb-1 block font-medium">{t('a.bannerLink')}</span><input className={input} placeholder="/catalog ё https://..." value={form.link_url} onChange={(e) => change('link_url', e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.sort')}</span><input className={input} type="number" value={form.sort_order} onChange={(e) => change('sort_order', e.target.value)} /></label>
          <label className="block text-sm"><span className="mb-1 block font-medium">{t('a.bannerImage')}</span><input className="block w-full text-sm" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /><span className="mt-1 block text-xs text-neutral-500">JPG, PNG, WEBP · max 5 MB</span></label>
        </div>
        {editing && <div className="flex items-center gap-3"><img src={editing.image_url} alt="" className="h-16 w-28 rounded-lg object-cover" /><span className="text-xs text-neutral-500">{lang === 'tj' ? 'Расми ҳозира' : 'Текущее изображение'}</span></div>}
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => change('is_active', e.target.checked)} />{t('a.bannerActive')}</label>
        <div className="flex flex-wrap gap-2"><button disabled={busy} className={btn}>{busy ? t('a.saving') : t('a.save')}</button>{editing && <button type="button" className="rounded-xl border px-4 py-2 text-sm" onClick={reset}>{t('a.back')}</button>}</div>
      </form>
      {loading ? <Loading /> : items.length === 0 ? <p className="rounded-2xl bg-white p-8 text-center text-sm text-neutral-500">{t('a.bannerEmpty')}</p> :
        <div className="space-y-3">{items.map((b, i) => <article key={b.id} className="flex flex-col gap-3 rounded-2xl border border-[#e5edf8] bg-white p-3 shadow-sm sm:flex-row sm:items-center">
          <img src={b.image_url} alt="" className="h-28 w-full rounded-xl object-cover sm:h-20 sm:w-36" />
          <div className="min-w-0 flex-1"><p className="font-bold">{lang === 'tj' ? b.title_tj : b.title_ru}</p><p className="mt-1 text-xs text-neutral-500">{lang === 'tj' ? b.subtitle_tj : b.subtitle_ru}</p><span className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold ${b.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-neutral-100 text-neutral-500'}`}>{b.is_active ? t('a.bannerActive') : t('a.bannerInactive')}</span></div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><button type="button" disabled={i === 0} onClick={() => void move(b.id, -1)} className="rounded-lg border px-3 py-2 disabled:opacity-30" title={t('a.bannerMoveUp')}>↑</button><button type="button" disabled={i === items.length - 1} onClick={() => void move(b.id, 1)} className="rounded-lg border px-3 py-2 disabled:opacity-30" title={t('a.bannerMoveDown')}>↓</button><button type="button" onClick={() => void toggle(b)} className="rounded-lg border px-3 py-2">{b.is_active ? t('a.bannerInactive') : t('a.bannerActive')}</button><button type="button" onClick={() => edit(b)} className="rounded-lg border px-3 py-2">{t('a.edit')}</button><button type="button" onClick={() => void del(b)} className="rounded-lg px-3 py-2 text-brand-red">{t('a.delete')}</button></div>
        </article>)}</div>}
    </div>
  )
}

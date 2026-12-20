import { useState, type FormEvent } from 'react'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'

export default function CustomerProductRequest() {
  const { lang } = useLang()
  const ru = lang === 'ru'
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [url, setUrl] = useState('')
  const [details, setDetails] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (!url.trim() && !file) {
      setError(ru ? 'Добавьте фото или ссылку на товар.' : 'Акси маҳсулот ё ссылкаи онро илова кунед.')
      return
    }
    if (url.trim()) {
      try { const parsed = new URL(url.trim()); if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error() }
      catch { setError(ru ? 'Укажите корректную ссылку с https:// или http://.' : 'Ссылкаи дурустро бо https:// ё http:// нависед.'); return }
    }
    if (file && (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)) {
      setError(ru ? 'Фото: JPG, PNG или WEBP, не более 5 МБ.' : 'Акс бояд JPG, PNG ё WEBP бошад ва аз 5 МБ зиёд набошад.')
      return
    }
    setBusy(true)
    let uploadedPath: string | null = null
    try {
      if (file) {
        const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
        uploadedPath = `incoming/${crypto.randomUUID()}.${ext}`
        const { error: uploadError } = await supabase.storage.from('customer-product-requests').upload(uploadedPath, file, { contentType: file.type, upsert: false })
        if (uploadError) throw uploadError
      }
      const { error: insertError } = await supabase.from('customer_product_requests').insert({
        customer_name: name.trim(), phone: phone.trim(), product_url: url.trim() || null,
        image_path: uploadedPath, details: details.trim() || null,
      })
      if (insertError) throw insertError
      setSuccess(true)
      setName(''); setPhone(''); setUrl(''); setDetails(''); setFile(null)
    } catch (err) {
      if (uploadedPath) await supabase.storage.from('customer-product-requests').remove([uploadedPath])
      setError(err instanceof Error ? err.message : (ru ? 'Не удалось отправить заявку.' : 'Фиристодани дархост муваффақ нашуд.'))
    } finally { setBusy(false) }
  }

  return (
    <>
      <section className="mt-5 overflow-hidden rounded-[1.7rem] border border-[#dce8fb] bg-gradient-to-r from-[#102344] via-[#173b70] to-[#1769ff] p-5 text-white shadow-[0_14px_35px_rgba(23,73,145,.14)] sm:flex sm:items-center sm:justify-between sm:gap-5 sm:p-7">
        <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-blue-200">LUXCHINA · PERSONAL REQUEST</p>
          <h2 className="mt-2 text-xl font-black">{ru ? 'Не нашли нужный товар?' : 'Маҳсулоти лозимаро наёфтед?'}</h2>
          <p className="mt-1 text-sm leading-6 text-blue-100">{ru ? 'Отправьте фото или ссылку — мы уточним цену.' : 'Акс ё ссылка фиристед — мо нархашро муайян мекунем.'}</p>
        </div>
        <button type="button" onClick={() => { setOpen(true); setSuccess(false); setError('') }} className="mt-4 inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-extrabold text-[#1769ff] shadow-sm transition hover:bg-blue-50 sm:mt-0 sm:w-auto">
          <span className="text-lg">＋</span>{ru ? 'Добавить свой товар' : 'Маҳсулоти худро илова кунед'}
        </button>
      </section>

      {open && <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#07172e]/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false) }}>
        <div role="dialog" aria-modal="true" aria-labelledby="request-title" className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-[1.8rem] bg-white p-5 shadow-2xl sm:rounded-[1.8rem] sm:p-7">
          <div className="flex items-start justify-between gap-4"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[#1769ff]">LUXCHINA</p><h3 id="request-title" className="mt-1 text-xl font-black text-[#14294b]">{ru ? 'Заявка на товар' : 'Дархости маҳсулот'}</h3><p className="mt-1 text-xs leading-5 text-[#7486a2]">{ru ? 'Прикрепите фото и/или вставьте ссылку.' : 'Акс ва/ё ссылкаи маҳсулотро илова кунед.'}</p></div><button type="button" onClick={() => setOpen(false)} aria-label="Close" className="rounded-xl bg-[#f0f4fb] px-3 py-2 text-[#526783]">✕</button></div>
          {success ? <div className="mt-6 rounded-2xl bg-emerald-50 p-5 text-center"><div className="text-3xl">✓</div><p className="mt-2 font-extrabold text-emerald-800">{ru ? 'Заявка отправлена!' : 'Дархост фиристода шуд!'}</p><p className="mt-1 text-sm text-emerald-700">{ru ? 'Администратор свяжется с вами.' : 'Админ бо шумо тамос мегирад.'}</p><button type="button" onClick={() => setOpen(false)} className="mt-4 rounded-xl bg-[#1769ff] px-5 py-2.5 text-sm font-bold text-white">{ru ? 'Готово' : 'Тайёр'}</button></div> :
          <form onSubmit={submit} className="mt-5 space-y-3">
            <label className="block text-xs font-bold text-[#526783]">{ru ? 'Ваше имя' : 'Ному насаб'}<input required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} className="mt-1.5 w-full rounded-xl border border-[#dce6f5] px-3.5 py-3 text-sm text-[#14294b] outline-none focus:border-[#1769ff]" /></label>
            <label className="block text-xs font-bold text-[#526783]">{ru ? 'Номер телефона / WhatsApp' : 'Рақами телефон / WhatsApp'}<input required maxLength={40} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+992..." className="mt-1.5 w-full rounded-xl border border-[#dce6f5] px-3.5 py-3 text-sm text-[#14294b] outline-none focus:border-[#1769ff]" /></label>
            <label className="block text-xs font-bold text-[#526783]">{ru ? 'Ссылка на товар (необязательно)' : 'Ссылкаи маҳсулот (ихтиёрӣ)'}<input type="url" maxLength={2048} value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." className="mt-1.5 w-full rounded-xl border border-[#dce6f5] px-3.5 py-3 text-sm text-[#14294b] outline-none focus:border-[#1769ff]" /></label>
            <label className="block text-xs font-bold text-[#526783]">{ru ? 'Фото товара (до 5 МБ)' : 'Акси маҳсулот (то 5 МБ)'}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="mt-1.5 block w-full rounded-xl border border-dashed border-[#cbd9ee] bg-[#f7faff] p-3 text-xs text-[#526783]" />{file && <span className="mt-1 block text-[11px] text-[#1769ff]">{file.name}</span>}</label>
            <label className="block text-xs font-bold text-[#526783]">{ru ? 'Комментарий: размер, цвет, количество…' : 'Эзоҳ: андоза, ранг, миқдор…'}<textarea rows={3} maxLength={2000} value={details} onChange={(e) => setDetails(e.target.value)} className="mt-1.5 w-full resize-y rounded-xl border border-[#dce6f5] px-3.5 py-3 text-sm text-[#14294b] outline-none focus:border-[#1769ff]" /></label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-xs text-red-700">{error}</p>}
            <button disabled={busy} className="w-full rounded-xl bg-[#1769ff] px-5 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(23,105,255,.2)] disabled:opacity-60">{busy ? (ru ? 'Отправка…' : 'Фиристода мешавад…') : (ru ? 'Отправить заявку' : 'Фиристодани дархост')}</button>
          </form>}
        </div>
      </div>}
    </>
  )
}

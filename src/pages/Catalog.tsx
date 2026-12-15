import { useSearchParams } from 'react-router-dom'
import ProductCard from '../components/ProductCard'
import { Empty, ErrorBox, input, ProductSkeletons } from '../components/ui'
import { useLang } from '../i18n'
import { fetchCategories, fetchProducts, finalPrice } from '../lib/products'
import { useLoad } from '../lib/useLoad'
import { useShop } from '../store/shop'

const pill = (on: boolean, sale = false) => `rounded-full px-4 py-2.5 text-xs font-bold transition ${on ? (sale ? 'bg-[#e53945] text-white shadow-[0_7px_18px_rgba(229,57,69,.2)]' : 'bg-[#1769ff] text-white shadow-[0_7px_18px_rgba(23,105,255,.2)]') : 'border border-[#e4ebf6] bg-white text-[#526783] hover:border-blue-200 hover:bg-blue-50'}`

export default function Catalog() {
  const { t, pick } = useLang()
  const [sp, setSp] = useSearchParams()
  const q = (sp.get('q') ?? '').trim().toLowerCase()
  const cat = sp.get('cat') ?? ''
  const sort = sp.get('sort') ?? 'new'
  const sale = sp.get('sale') === '1'
  const stock = sp.get('stock') === '1'
  const prods = useLoad(fetchProducts)
  const cats = useLoad(fetchCategories)
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  const catId = cats.data?.find((c) => c.slug === cat)?.id
  const catName = cats.data?.find((c) => c.slug === cat)
  let items = (prods.data ?? []).filter((p) =>
    (!cat || (catId !== undefined && p.category_id === catId)) &&
    (!q || p.name_tj.toLowerCase().includes(q) || p.name_ru.toLowerCase().includes(q)) &&
    (!sale || p.discount_price !== null) &&
    (!stock || (p.product_type === 'in_stock' && p.stock_quantity > 0)))
  if (sort === 'asc') items = [...items].sort((a, b) => finalPrice(a) - finalPrice(b))
  if (sort === 'desc') items = [...items].sort((a, b) => finalPrice(b) - finalPrice(a))
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[1.8rem] border border-[#e4ecf8] bg-gradient-to-r from-[#eaf2ff] via-[#f5f8ff] to-[#e6efff] px-5 py-7 md:px-9 md:py-9">
        <span className="absolute -right-12 -top-20 h-56 w-56 rounded-full bg-white/60 blur-2xl" />
        <div className="relative">
          <p className="mb-2 text-[10px] font-black uppercase tracking-[.25em] text-[#6f8bb7]">LUXCHINA STORE</p>
          <h1 className="text-2xl font-black tracking-tight text-[#14294b] md:text-4xl">{catName ? pick(catName, 'name') : t('nav.catalog')}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-[#687d9c]">{t('brand.tagline')}</p>
        </div>
      </section>
      <section className="rounded-[1.5rem] border border-[#e7edf7] bg-white p-3 shadow-[0_5px_20px_rgba(29,64,116,.045)] md:p-4">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          <select className={`${input} !h-10 !w-auto min-w-[145px] shrink-0 !rounded-full !py-2 !text-xs !font-bold`} value={sort} onChange={(e) => set('sort', e.target.value)} aria-label="sort">
            <option value="new">{t('catalog.sortNew')}</option><option value="asc">{t('catalog.sortAsc')}</option><option value="desc">{t('catalog.sortDesc')}</option>
          </select>
          <button type="button" className={`${pill(sale, true)} shrink-0`} aria-pressed={sale} onClick={() => set('sale', sale ? '' : '1')}>{t('filter.sale')}</button>
          <button type="button" className={`${pill(stock)} shrink-0`} aria-pressed={stock} onClick={() => set('stock', stock ? '' : '1')}>{t('filter.stock')}</button>
          {!prods.loading && <span className="ml-auto shrink-0 px-2 text-xs font-bold text-[#8292aa]">{items.length} {t('catalog.found')}</span>}
        </div>
      </section>
      {prods.loading && <ProductSkeletons />}
      {prods.error && <ErrorBox msg={prods.error} />}
      {!prods.loading && !prods.error && items.length === 0 && <Empty text={t('catalog.empty')} />}
      {!prods.loading && !prods.error && items.length > 0 && <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div>}
    </div>
  )
}

export function Favorites() {
  const { t } = useLang()
  const { favs } = useShop()
  const prods = useLoad(fetchProducts)
  const items = (prods.data ?? []).filter((p) => favs.includes(p.id))
  if (prods.loading) return <ProductSkeletons n={4} />
  if (prods.error) return <ErrorBox msg={prods.error} />
  if (!items.length) return <Empty text={t('fav.empty')} to="/catalog" cta={t('nav.catalog')} />
  return <div className="space-y-5"><div><p className="mb-1 text-[10px] font-black uppercase tracking-[.22em] text-[#7990b4]">LUXCHINA SELECT</p><h1 className="text-2xl font-black text-[#14294b] md:text-3xl">{t('nav.favorites')}</h1></div><div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-4">{items.map((p) => <ProductCard key={p.id} p={p} />)}</div></div>
}

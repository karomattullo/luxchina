import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconBox, IconChat, IconTag, IconTruck } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import { btn, Empty, ErrorBox, ProductSkeletons } from '../components/ui'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { fetchCategories, fetchProducts } from '../lib/products'
import { useLoad } from '../lib/useLoad'
import type { Product } from '../types/database'

function Section({ title, items, to }: { title: string; items: Product[]; to: string }) {
  const { t } = useLang()
  if (!items.length) return null
  return (
    <section className="mt-14 md:mt-20">
      <div className="mb-5 flex items-end justify-between gap-3">
        <div><p className="mb-1 text-[11px] font-bold uppercase tracking-[.22em] text-brand-red">LUXCHINA SELECT</p><h2 className="text-xl font-extrabold tracking-tight md:text-2xl">{title}</h2></div>
        <Link to={to} className="shrink-0 text-sm font-bold text-brand-red hover:underline">{t('home.seeAll')} →</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{items.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
}

const BENEFITS: { icon: ReactNode; title: DictKey; text: DictKey }[] = [
  { icon: <IconTruck className="h-6 w-6" />, title: 'ben.delivery', text: 'ben.deliveryT' },
  { icon: <IconBox className="h-6 w-6" />, title: 'ben.track', text: 'ben.trackT' },
  { icon: <IconChat className="h-6 w-6" />, title: 'ben.support', text: 'ben.supportT' },
  { icon: <IconTag className="h-6 w-6" />, title: 'ben.order', text: 'ben.orderT' },
]

const CATEGORY_BACKGROUNDS = [
  'from-rose-100 via-orange-50 to-white',
  'from-sky-100 via-blue-50 to-white',
  'from-amber-100 via-yellow-50 to-white',
  'from-violet-100 via-fuchsia-50 to-white',
  'from-emerald-100 via-teal-50 to-white',
  'from-slate-200 via-slate-50 to-white',
]

export default function Home() {
  const { t, pick, lang } = useLang()
  const prods = useLoad(fetchProducts)
  const cats = useLoad(fetchCategories)
  const list = prods.data ?? []
  const shots = list.filter((p) => p.images[0]).slice(0, 3)
  const catImg = (id: string) => list.find((p) => p.category_id === id && p.images[0])?.images[0]

  return (
    <div className="pb-4">
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-white bg-gradient-to-br from-[#f8faff] via-[#eef4ff] to-[#e7efff] shadow-[0_18px_55px_rgba(36,83,150,.09)]">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-blue-100/80 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-[28%] h-72 w-72 rounded-full bg-blue-100/80 blur-3xl" />
        <div className="relative grid min-h-[430px] items-center gap-8 px-6 py-10 sm:px-10 md:grid-cols-[1.05fr_.95fr] md:px-14 md:py-14">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white bg-white/75 px-3 py-1.5 text-[11px] font-bold uppercase tracking-[.16em] text-[#536987] shadow-[0_5px_16px_rgba(36,83,150,.07)] backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-brand-red" /> LUXCHINA · {t('brand.tagline')}
            </div>
            <h1 className="mt-6 max-w-xl text-[2.55rem] font-black leading-[1.06] tracking-[-.045em] text-[#151923] sm:text-5xl md:text-[3.65rem]">{t('home.heroTitle')}</h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-neutral-600 md:text-base">{t('home.heroSub')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/catalog" className={btn}>{t('home.shopNow')} <span className="ml-2">→</span></Link>
              <Link to="/catalog?sale=1" className="inline-flex items-center justify-center rounded-full border border-[#d7e4fa] bg-white/85 px-6 py-3 text-sm font-bold text-[#17345f] shadow-sm transition hover:border-blue-300 hover:bg-white">{t('home.sale')}</Link>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-neutral-500">
              <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-green-500" /> {t('availability.by_order')}</span>
              <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-red" /> {t('home.categories')}</span>
            </div>
          </div>

          <div className="relative mx-auto flex min-h-[280px] w-full max-w-[470px] items-center justify-center">
            <div className="absolute inset-x-8 top-8 bottom-8 rounded-[2rem] border border-white bg-white/55 shadow-[0_25px_70px_rgba(20,30,55,.08)] backdrop-blur-sm" />
            {shots.length > 0 ? (
              <div className="relative grid w-full grid-cols-3 items-center gap-3 px-2">
                {shots.map((p, i) => <Link key={p.id} to={`/product/${p.id}`} className={`overflow-hidden rounded-2xl border-4 border-white bg-white shadow-xl ${i === 1 ? 'z-10 -mt-8 aspect-[3/4]' : 'mt-8 aspect-[3/4]'}`}><img src={p.images[0]} alt={pick(p, 'name')} className="h-full w-full object-cover transition duration-500 hover:scale-105" /></Link>)}
              </div>
            ) : (
              <div className="relative w-full px-7">
                <div className="mx-auto flex aspect-[1.38/1] max-w-[370px] flex-col justify-between overflow-hidden rounded-[1.7rem] border border-white bg-white p-5 shadow-[0_25px_70px_rgba(20,30,55,.12)] sm:p-7">
                  <div className="flex items-center justify-between"><span className="text-[10px] font-black tracking-[.25em] text-neutral-400">LUXCHINA</span><span className="rounded-full bg-green-50 px-2.5 py-1 text-[10px] font-bold text-green-700">ONLINE</span></div>
                  <div className="flex items-center justify-center gap-3">
                    <div className="flex h-24 w-24 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-rose-100 to-orange-50 text-4xl shadow-inner">包</div>
                    <div className="flex h-32 w-28 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-sky-100 to-indigo-50 text-5xl shadow-inner">購</div>
                    <div className="flex h-20 w-20 items-center justify-center rounded-[1.5rem] bg-gradient-to-br from-amber-100 to-yellow-50 text-3xl shadow-inner">好</div>
                  </div>
                  <div className="flex items-center justify-between border-t border-neutral-100 pt-3"><span className="text-xs font-bold text-[#151923]">CHINA</span><span className="h-px flex-1 mx-3 bg-neutral-200" /><span className="text-xs font-bold text-[#151923]">TAJIKISTAN</span></div>
                </div>
                <div className="absolute -bottom-3 right-1 rounded-2xl border border-white bg-white px-4 py-3 shadow-lg"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-neutral-400">YOUR ORDER</p><p className="mt-0.5 text-xs font-extrabold text-[#151923]">Simple · Clear · Convenient</p></div>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="mt-5 grid grid-cols-2 gap-3 md:mt-7 md:grid-cols-4 md:gap-4">
        {BENEFITS.map((b) => <div key={b.title} className="group rounded-[1.4rem] border border-white bg-gradient-to-br from-white to-[#f5f8ff] p-4 shadow-[0_8px_25px_rgba(36,83,150,.07)] transition hover:-translate-y-1 hover:shadow-card md:p-5"><span className="inline-flex rounded-2xl border border-white bg-gradient-to-br from-[#e8f1ff] to-[#f8fbff] p-2.5 text-brand-red shadow-[0_5px_15px_rgba(36,83,150,.08)]">{b.icon}</span><p className="mt-3 text-sm font-extrabold">{t(b.title)}</p><p className="mt-1 text-xs leading-5 text-neutral-500">{t(b.text)}</p></div>)}
      </section>

      {cats.data && cats.data.length > 0 && <section className="mt-14 md:mt-20">
        <div className="mb-5"><p className="mb-1 text-[11px] font-bold uppercase tracking-[.22em] text-brand-red">EXPLORE</p><h2 className="text-xl font-extrabold tracking-tight md:text-2xl">{t('home.categories')}</h2></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-6 md:gap-4">
          {cats.data.map((c, i) => {
            const img = catImg(c.id)
            return <Link key={c.id} to={`/catalog?cat=${c.slug}`} className="group overflow-hidden rounded-[1.4rem] border border-white bg-gradient-to-br from-white to-[#f5f8ff] p-2 shadow-[0_8px_25px_rgba(36,83,150,.07)] transition hover:-translate-y-1 hover:shadow-card">
              <div className={`relative aspect-square overflow-hidden rounded-xl bg-gradient-to-br ${CATEGORY_BACKGROUNDS[i % CATEGORY_BACKGROUNDS.length]}`}>
                {img ? <img src={img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center"><span className="text-5xl font-black text-neutral-400/70">{pick(c, 'name').charAt(0)}</span><span className="absolute bottom-2 right-3 text-[10px] font-black tracking-[.18em] text-neutral-400/70">LUX</span></div>}
              </div>
              <p className="px-1 pb-1 pt-3 text-center text-xs font-bold leading-5 text-neutral-800">{pick(c, 'name')}</p>
            </Link>
          })}
        </div>
      </section>}

      {prods.loading && <div className="mt-10"><ProductSkeletons n={4} /></div>}
      {prods.error && <div className="mt-8"><ErrorBox msg={prods.error} /></div>}
      {!prods.loading && !prods.error && list.length === 0 && <div className="mt-10"><Empty text={t('home.noProducts')} to="/catalog" cta={t('home.shopNow')} /></div>}
      {!prods.loading && !prods.error && list.length > 0 && (
        <section className="mt-14 md:mt-20">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div><p className="mb-1 text-[11px] font-bold uppercase tracking-[.22em] text-brand-red">LUXCHINA CATALOG</p><h2 className="text-xl font-extrabold tracking-tight md:text-2xl">{lang === 'tj' ? 'Ҳамаи маҳсулот' : 'Все товары'}</h2></div>
            <Link to="/catalog" className="shrink-0 text-sm font-bold text-brand-red hover:underline">{t('home.seeAll')} →</Link>
          </div>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">{list.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}</div>
        </section>
      )}
      <Section title={t('home.recommended')} items={list.filter((p) => p.is_featured)} to="/catalog" />
      <Section title={t('home.new')} items={list.filter((p) => p.is_new)} to="/catalog" />
      <Section title={t('home.sale')} items={list.filter((p) => p.discount_price !== null)} to="/catalog?sale=1" />
    </div>
  )
}

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { IconBox, IconChat, IconTag, IconTruck } from '../components/Icons'
import ProductCard from '../components/ProductCard'
import CustomerProductRequest from '../components/CustomerProductRequest'
import { btn, Empty, ErrorBox, ProductSkeletons } from '../components/ui'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { fetchBanners, fetchCategories, fetchProducts } from '../lib/products'
import { useLoad } from '../lib/useLoad'
import type { Banner, Product } from '../types/database'

function Section({ title, items, to, eyebrow }: { title: string; items: Product[]; to: string; eyebrow: string }) {
  const { t } = useLang()
  if (!items.length) return null
  return (
    <section className="mt-14 md:mt-20">
      <div className="mb-5 flex items-end justify-between gap-3 md:mb-7">
        <div><p className="mb-1.5 text-[10px] font-black uppercase tracking-[.24em] text-[#7c91b2]">{eyebrow}</p><h2 className="text-xl font-black tracking-tight text-[#14294b] md:text-2xl">{title}</h2></div>
        <Link to={to} className="shrink-0 rounded-full border border-[#e1eafa] bg-white px-4 py-2 text-xs font-extrabold text-[#1769ff] shadow-sm transition hover:bg-blue-50">{t('home.seeAll')} ↗</Link>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 md:gap-5 xl:grid-cols-4">{items.slice(0, 8).map((p) => <ProductCard key={p.id} p={p} />)}</div>
    </section>
  )
}
const BENEFITS: { icon: ReactNode; title: DictKey; text: DictKey; number: string }[] = [
  { icon: <IconTruck className="h-6 w-6" />, title: 'ben.delivery', text: 'ben.deliveryT', number: '01' },
  { icon: <IconBox className="h-6 w-6" />, title: 'ben.track', text: 'ben.trackT', number: '02' },
  { icon: <IconChat className="h-6 w-6" />, title: 'ben.support', text: 'ben.supportT', number: '03' },
  { icon: <IconTag className="h-6 w-6" />, title: 'ben.order', text: 'ben.orderT', number: '04' },
]
const CATEGORY_BACKGROUNDS = ['from-[#eaf1ff] to-[#dce8ff]', 'from-[#f0edff] to-[#e3ddff]', 'from-[#e4f5f1] to-[#d5eee7]', 'from-[#fff0e5] to-[#ffe2cd]', 'from-[#edf3fa] to-[#dce7f4]', 'from-[#e8f4ff] to-[#d8eaff]']

export default function Home() {
  const { t, pick, lang } = useLang()
  const prods = useLoad(fetchProducts)
  const cats = useLoad(fetchCategories)
  const banners = useLoad(fetchBanners)
  const list = prods.data ?? []
  const shots = list.filter((p) => p.images[0]).slice(0, 3)
  const catImg = (id: string) => list.find((p) => p.category_id === id && p.images[0])?.images[0]

  return (
    <div className="pb-5">
      {banners.data && banners.data.length > 0 && <section className="mb-6 grid gap-4 md:grid-cols-2">{banners.data.map((b: Banner) => <a key={b.id} href={b.link_url || "/catalog"} className="group relative block aspect-[16/7] min-h-[180px] overflow-hidden rounded-[1.8rem] border border-[#e1eafa] bg-[#102344] shadow-[0_14px_38px_rgba(31,70,130,.10)]"><img src={b.image_url} alt={lang === "tj" ? b.title_tj : b.title_ru} className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-[1.025]" /><div className="absolute inset-0 bg-gradient-to-r from-[#07172e]/85 via-[#07172e]/45 to-transparent" /><div className="absolute inset-y-0 left-0 flex max-w-[78%] flex-col justify-center p-5 text-white sm:p-7"><h2 className="text-xl font-black leading-tight sm:text-2xl md:text-3xl">{lang === "tj" ? b.title_tj : b.title_ru}</h2>{(lang === "tj" ? b.subtitle_tj : b.subtitle_ru) && <p className="mt-2 line-clamp-2 text-xs leading-5 text-white/85 sm:text-sm">{lang === "tj" ? b.subtitle_tj : b.subtitle_ru}</p>}<span className="mt-4 inline-flex w-fit rounded-full bg-white px-4 py-2 text-xs font-extrabold text-[#1769ff]">LUXCHINA ↗</span></div></a>)}</section>}
      <section className="relative isolate overflow-hidden rounded-[2rem] border border-[#e1eafa] bg-[#edf3ff] shadow-[0_18px_55px_rgba(31,70,130,.08)] md:rounded-[2.4rem]">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_20%,rgba(255,255,255,.95),transparent_34%),linear-gradient(120deg,#f4f7ff_0%,#eaf1ff_52%,#dce9ff_100%)]" />
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full border-[38px] border-white/30" />
        <div className="pointer-events-none absolute bottom-[-150px] left-[38%] h-80 w-80 rounded-full bg-white/35 blur-3xl" />
        <div className="relative grid min-h-[470px] items-center gap-8 px-6 py-9 sm:px-10 md:grid-cols-[1.05fr_.95fr] md:px-14 md:py-14 lg:min-h-[530px] lg:px-16">
          <div className="relative z-10 max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/90 bg-white/75 px-3.5 py-2 text-[10px] font-black uppercase tracking-[.19em] text-[#59739a] shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-[#1769ff] shadow-[0_0_0_4px_rgba(23,105,255,.10)]" /> LUXCHINA · {t('brand.tagline')}
            </div>
            <h1 className="mt-6 max-w-[660px] text-[2.55rem] font-black leading-[1.04] tracking-[-.055em] text-[#14294b] sm:text-5xl md:mt-7 md:text-[3.65rem] lg:text-[4.1rem]">{t('home.heroTitle')}</h1>
            <p className="mt-5 max-w-lg text-sm leading-7 text-[#647a9b] md:text-base md:leading-8">{t('home.heroSub')}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/catalog" className={`${btn} !rounded-2xl !bg-[#1769ff] !px-7 !py-3.5 !shadow-[0_12px_25px_rgba(23,105,255,.25)]`}>{t('home.shopNow')} <span className="ml-3">↗</span></Link>
              <Link to="/catalog?sale=1" className="inline-flex items-center justify-center rounded-2xl border border-[#e53945] bg-[#e53945] px-6 py-3.5 text-sm font-extrabold text-white shadow-[0_8px_20px_rgba(229,57,69,.2)] transition hover:-translate-y-0.5 hover:bg-[#cf2e3a]">{t('home.sale')}</Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 text-[11px] font-bold text-[#7185a4]">
              <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{t('availability.by_order')}</span>
              <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#1769ff]" />{t('home.categories')}</span>
            </div>
          </div>
          <div className="relative mx-auto flex min-h-[290px] w-full max-w-[500px] items-center justify-center md:min-h-[390px]">
            <div className="absolute inset-x-5 inset-y-7 rotate-[-7deg] rounded-[2.2rem] border border-white/80 bg-white/35 shadow-[0_25px_65px_rgba(45,79,135,.08)] backdrop-blur-sm" />
            <div className="absolute inset-x-9 inset-y-4 rotate-[5deg] rounded-[2.2rem] border border-white/90 bg-white/45" />
            {shots.length > 0 ? <div className="relative grid w-full grid-cols-3 items-center gap-3 px-3">
              {shots.map((p, i) => <Link key={p.id} to={`/product/${p.id}`} className={`overflow-hidden rounded-[1.6rem] border-[5px] border-white bg-white shadow-[0_18px_42px_rgba(35,66,115,.17)] ${i === 1 ? 'z-10 -mt-9 aspect-[3/4] scale-105' : 'mt-8 aspect-[3/4]'}`}><img src={p.images[0]} alt={pick(p, 'name')} className="h-full w-full object-cover transition duration-500 hover:scale-105" /></Link>)}
            </div> : <div className="relative w-full max-w-[390px] rounded-[2rem] border border-white bg-white/75 p-5 shadow-[0_25px_65px_rgba(35,66,115,.13)] backdrop-blur md:p-7">
              <div className="flex items-center justify-between"><span className="text-[10px] font-black tracking-[.25em] text-[#7f91ac]">LUXCHINA</span><span className="rounded-full bg-emerald-50 px-3 py-1 text-[9px] font-extrabold tracking-wider text-emerald-700">ONLINE</span></div>
              <div className="my-7 grid grid-cols-3 items-end gap-3">
                <div className="flex aspect-[.8] items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-[#e8efff] to-[#d9e5ff] text-4xl shadow-inner">包</div>
                <div className="flex aspect-[.8] items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-[#f0edff] to-[#ded8ff] text-5xl shadow-inner">購</div>
                <div className="flex aspect-[.8] items-center justify-center rounded-[1.4rem] bg-gradient-to-br from-[#e2f4ef] to-[#cfece3] text-4xl shadow-inner">好</div>
              </div>
              <div className="flex items-center justify-between border-t border-[#e8eef8] pt-4 text-[10px] font-black tracking-[.2em] text-[#536d92]"><span>CHINA</span><span className="h-px flex-1 mx-4 bg-[#dbe5f4]" /><span>TAJIKISTAN</span></div>
            </div>}
            <div className="absolute -bottom-1 right-0 rounded-2xl border border-white bg-white px-4 py-3 shadow-[0_12px_30px_rgba(35,66,115,.12)] md:right-[-8px]">
              <p className="text-[9px] font-black uppercase tracking-[.2em] text-[#91a1b8]">LUXCHINA SERVICE</p><p className="mt-1 text-xs font-extrabold text-[#1c355b]">China → Tajikistan</p>
            </div>
          </div>
        </div>
      </section>

      <CustomerProductRequest />

      <section className="mt-5 grid grid-cols-2 gap-3 md:mt-7 md:grid-cols-4 md:gap-4">
        {BENEFITS.map((b) => <div key={b.title} className="group relative overflow-hidden rounded-[1.5rem] border border-[#e5edf8] bg-white p-4 shadow-[0_6px_22px_rgba(29,64,116,.045)] transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,64,116,.09)] md:p-5">
          <span className="absolute right-4 top-3 text-[10px] font-black tracking-widest text-[#d5e0f0]">{b.number}</span>
          <span className="inline-flex rounded-2xl bg-[#edf3ff] p-3 text-[#1769ff]">{b.icon}</span><p className="mt-4 text-sm font-extrabold text-[#1b3152]">{t(b.title)}</p><p className="mt-1.5 text-xs leading-5 text-[#8190a7]">{t(b.text)}</p>
        </div>)}
      </section>

      {cats.data && cats.data.length > 0 && <section className="mt-14 md:mt-20">
        <div className="mb-5 md:mb-7"><p className="mb-1.5 text-[10px] font-black uppercase tracking-[.24em] text-[#7c91b2]">EXPLORE LUXCHINA</p><h2 className="text-xl font-black tracking-tight text-[#14294b] md:text-2xl">{t('home.categories')}</h2></div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 md:gap-4">
          {cats.data.map((c, i) => {
            const img = catImg(c.id)
            return <Link key={c.id} to={`/catalog?cat=${c.slug}`} className="group overflow-hidden rounded-[1.5rem] border border-[#e5edf8] bg-white p-2 shadow-[0_5px_20px_rgba(29,64,116,.045)] transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(29,64,116,.10)]">
              <div className={`relative aspect-[1.08] overflow-hidden rounded-[1.15rem] bg-gradient-to-br ${CATEGORY_BACKGROUNDS[i % CATEGORY_BACKGROUNDS.length]}`}>
                {img ? <img src={img} alt="" loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center"><span className="text-5xl font-black text-[#6682ad]/45">{pick(c, 'name').charAt(0)}</span><span className="absolute bottom-3 right-3 text-[9px] font-black tracking-[.2em] text-[#8ea3c2]">LUX</span></div>}
              </div>
              <p className="px-1 pb-2 pt-3 text-center text-xs font-extrabold leading-5 text-[#304867]">{pick(c, 'name')}</p>
            </Link>
          })}
        </div>
      </section>}

      {prods.loading && <div className="mt-10"><ProductSkeletons n={4} /></div>}
      {prods.error && <div className="mt-8"><ErrorBox msg={prods.error} /></div>}
      {!prods.loading && !prods.error && list.length === 0 && <div className="mt-10"><Empty text={t('home.noProducts')} to="/catalog" cta={t('home.shopNow')} /></div>}
      {!prods.loading && !prods.error && list.length > 0 && <Section eyebrow="LUXCHINA CATALOG" title={lang === 'tj' ? 'Ҳамаи маҳсулот' : 'Все товары'} items={list} to="/catalog" />}
      <Section eyebrow="LUXCHINA SELECT" title={t('home.recommended')} items={list.filter((p) => p.is_featured)} to="/catalog" />
      <Section eyebrow="JUST ARRIVED" title={t('home.new')} items={list.filter((p) => p.is_new)} to="/catalog" />
      <Section eyebrow="SPECIAL OFFERS" title={t('home.sale')} items={list.filter((p) => p.discount_price !== null)} to="/catalog?sale=1" />
    </div>
  )
}

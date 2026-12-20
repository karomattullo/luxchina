import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { fetchCategories } from '../lib/products'
import { isSupabaseConfigured } from '../lib/supabase'
import { useLoad } from '../lib/useLoad'
import { WA_NUMBER } from '../lib/whatsapp'
import { useShop } from '../store/shop'
import { IconCart, IconGrid, IconHeart, IconHome, IconSearch, IconUser } from './Icons'
import LangSwitcher from './LangSwitcher'
import CustomerChat from './CustomerChat'

function Badge({ n }: { n: number }) {
  if (n <= 0) return null
  return <span className="absolute -right-1 -top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-white bg-[#1769ff] px-1 text-[10px] font-bold text-white">{n > 99 ? '99+' : n}</span>
}
function IconLink({ to, label, count = 0, children }: { to: string; label: string; count?: number; children: ReactNode }) {
  return <Link to={to} aria-label={label} className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#e7eef9] bg-white text-[#17345f] shadow-[0_4px_14px_rgba(27,66,120,.05)] transition hover:-translate-y-0.5 hover:border-blue-200 hover:bg-blue-50">{children}<Badge n={count} /></Link>
}
const BOTTOM: { to: string; key: DictKey | 'accountLabel'; end?: boolean; icon: ReactNode; badge?: 'cart' | 'fav' }[] = [
  { to: '/', key: 'nav.home', end: true, icon: <IconHome className="h-5 w-5" /> },
  { to: '/catalog', key: 'nav.catalog', icon: <IconGrid className="h-5 w-5" /> },
  { to: '/favorites', key: 'nav.favorites', icon: <IconHeart className="h-5 w-5 text-[#e53945]" />, badge: 'fav' },
  { to: '/cart', key: 'nav.cart', icon: <IconCart className="h-5 w-5" />, badge: 'cart' },
  { to: '/track', key: 'nav.track', icon: <IconUser className="h-5 w-5" /> },
  { to: '/account', key: 'accountLabel', icon: <IconUser className="h-5 w-5" /> },
]

export default function Layout() {
  const { t, pick, lang } = useLang()
  const { count, favs } = useShop()
  const nav = useNavigate()
  const { pathname } = useLocation()
  const [sp] = useSearchParams()
  const [q, setQ] = useState(sp.get('q') ?? '')
  const cats = useLoad(fetchCategories)
  const activeCat = pathname === '/catalog' ? sp.get('cat') ?? '' : null
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  useEffect(() => { setQ(sp.get('q') ?? '') }, [sp])
  const submit = (e: FormEvent) => { e.preventDefault(); nav(`/catalog?q=${encodeURIComponent(q.trim())}`) }
  const search = (
    <form onSubmit={submit} className="group relative flex w-full items-center rounded-[1.35rem] border border-[#dce7f7] bg-white p-1.5 shadow-[0_8px_24px_rgba(27,66,120,.07)] transition duration-300 focus-within:border-[#8bb5ff] focus-within:shadow-[0_10px_30px_rgba(23,105,255,.13)]" role="search">
      <span className="ml-2.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#eef4ff] text-[#4776bd] transition group-focus-within:bg-[#e4eeff] group-focus-within:text-[#1769ff]">
        <IconSearch className="h-[18px] w-[18px]" />
      </span>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('nav.search')} enterKeyHint="search"
        className="h-10 min-w-0 flex-1 border-0 bg-transparent px-3 text-sm font-medium text-[#14294b] outline-none placeholder:text-[#9aa9bd] focus:ring-0" />
      <button type="submit" aria-label={t('nav.search')} className="flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#1769ff] px-4 text-sm font-bold text-white shadow-[0_4px_12px_rgba(23,105,255,.22)] transition hover:bg-[#0f58e6] active:scale-[.97]">
        <span className="hidden sm:inline">{t("nav.searchButton")}</span><span className="text-lg sm:ml-2">→</span>
      </button>
    </form>
  )
  const chip = (on: boolean) => `shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${on ? 'bg-[#1769ff] text-white shadow-[0_7px_18px_rgba(23,105,255,.22)]' : 'border border-[#e7eef8] bg-white text-[#526783] hover:border-blue-200 hover:bg-blue-50'}`

  return (
    <div className="flex min-h-screen flex-col overflow-x-hidden bg-[#f6f9ff] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-[#152744] md:pb-0">
      {!isSupabaseConfigured && <div className="bg-red-600 px-4 py-2 text-center text-sm text-white">{t('setup.missingEnv')}</div>}
      <div className="bg-[#102344] text-[11px] font-medium text-blue-100">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-4 py-2 md:px-8">
          <span className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#69a5ff]" />{t('brand.tagline')}</span>
          <a href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer" className="hidden items-center gap-2 transition hover:text-white sm:flex">WhatsApp <span className="text-blue-300">+{WA_NUMBER}</span><span>↗</span></a>
        </div>
      </div>
      <header className="sticky top-0 z-40 border-b border-[#e8eef8] bg-white/95 shadow-[0_7px_24px_rgba(28,62,111,.055)] backdrop-blur-xl">
        <div className="mx-auto max-w-[1440px] px-4 md:px-8">
          <div className="flex min-h-[76px] items-center gap-4 md:min-h-[88px] md:gap-7">
            <Link to="/" aria-label="LUXCHINA" className="flex shrink-0 items-center"><span className="inline-flex items-center rounded-xl bg-[#102344] px-3.5 py-2.5 text-[19px] font-black tracking-[-.06em] shadow-sm md:text-[22px]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></span></Link>
            <div className="hidden max-w-[560px] flex-1 md:block">{search}</div>
            <div className="ml-auto flex items-center gap-2">
              <div className="hidden lg:block"><LangSwitcher /></div>
              <IconLink to="/favorites" label={t('nav.favorites')} count={favs.length}><IconHeart className="h-5 w-5 text-[#e53945]" /></IconLink>
              <IconLink to="/cart" label={t('nav.cart')} count={count}><IconCart className="h-5 w-5" /></IconLink>
              <span className="hidden sm:block"><IconLink to="/account" label={t('nav.track')}><IconUser className="h-5 w-5" /></IconLink></span>
              <span className="lg:hidden"><LangSwitcher /></span>
            </div>
          </div>
          <div className="pb-3 md:hidden">{search}</div>
          <nav className="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-3 md:mx-0 md:px-0" aria-label="categories">
            <Link to="/catalog" className={chip(activeCat === '')}>{t('home.seeAll')}</Link>
            {cats.data?.map((c) => <Link key={c.id} to={`/catalog?cat=${c.slug}`} className={chip(activeCat === c.slug)}>{pick(c, 'name')}</Link>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 md:px-8 md:py-9"><Outlet /></main>
      <footer className="mt-12 bg-[#102344] text-blue-100">
        <div className="mx-auto grid max-w-[1440px] gap-9 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-8 md:py-16">
          <div>
            <span className="inline-flex items-center rounded-2xl bg-[#18345d] px-4 py-3 text-2xl font-black tracking-[-.06em]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></span>
            <p className="mt-4 max-w-sm text-sm leading-6 text-blue-200">{t('brand.tagline')}</p>
            <p className="mt-5 text-[10px] font-bold uppercase tracking-[.24em] text-blue-400">Shopping made simple · China to Tajikistan</p>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-extrabold uppercase tracking-[.18em] text-white">{t('footer.contacts')}</h4>
            <ul className="space-y-3 text-sm text-blue-200">
              <li><a className="transition hover:text-white" href={`https://wa.me/${WA_NUMBER}`} target="_blank" rel="noreferrer">WhatsApp: +{WA_NUMBER}</a></li>
              <li><a className="transition hover:text-white" href="https://instagram.com/luxchina.tj" target="_blank" rel="noreferrer">Instagram: @luxchina.tj</a></li>
            </ul>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-extrabold uppercase tracking-[.18em] text-white">{t('footer.pages')}</h4>
            <ul className="grid grid-cols-2 gap-3 text-sm text-blue-200">
              {BOTTOM.map((b) => <li key={b.to}><NavLink to={b.to} end={b.end} className="transition hover:text-white">{b.key === 'accountLabel' ? (lang === 'tj' ? 'Ҳисоб' : 'Аккаунт') : t(b.key)}</NavLink></li>)}
            </ul>
          </div>
        </div>
        <p className="border-t border-white/10 py-5 text-center text-[11px] text-blue-300">{t('footer.rights')}</p>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-6 border-t border-[#e3ebf7] bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(28,62,111,.10)] backdrop-blur-xl md:hidden">
        {BOTTOM.map((b) => <NavLink key={b.to} to={b.to} end={b.end} className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[10px] font-bold transition ${isActive ? 'text-[#1769ff]' : 'text-[#8392aa]'}`}>
          <span className="relative">{b.icon}<Badge n={b.badge === 'cart' ? count : b.badge === 'fav' ? favs.length : 0} /></span><span className="max-w-full truncate px-1">{b.key === 'accountLabel' ? (lang === 'tj' ? 'Ҳисоб' : 'Аккаунт') : t(b.key)}</span>
        </NavLink>)}
      </nav>
      <CustomerChat />
    </div>
  )
}

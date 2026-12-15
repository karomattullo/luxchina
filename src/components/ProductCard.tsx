import { Link } from 'react-router-dom'
import { useLang } from '../i18n'
import { useShop } from '../store/shop'
import { finalPrice, money } from '../lib/products'
import type { Product } from '../types/database'
import { IconHeart } from './Icons'

const fallbackTones = [
  'from-[#eaf2ff] via-[#f4f7ff] to-[#dfeaff]',
  'from-[#f1edff] via-[#f8f6ff] to-[#e9e2ff]',
  'from-[#e5f7f4] via-[#f4fbfa] to-[#d9f1ec]',
  'from-[#fff2e7] via-[#fff9f3] to-[#ffe7d2]',
]

export default function ProductCard({ p }: { p: Product }) {
  const { pick, t } = useLang()
  const { favs, toggleFav } = useShop()
  const fav = favs.includes(p.id)
  const sale = p.discount_price !== null
  const pct = sale ? Math.round((1 - (p.discount_price as number) / p.price) * 100) : 0
  const inStock = p.product_type === 'in_stock'
  const out = inStock && p.stock_quantity <= 0
  const avail = !inStock ? t('availability.by_order') : out ? t('availability.out') : t('availability.in_stock')
  const name = pick(p, 'name')
  return (
    <article className="group relative min-w-0 overflow-hidden rounded-[1.45rem] border border-[#e8eef8] bg-white shadow-[0_5px_22px_rgba(29,64,116,.055)] transition duration-300 hover:-translate-y-1 hover:border-[#d4e3fb] hover:shadow-[0_16px_36px_rgba(29,64,116,.12)] md:rounded-[1.8rem]">
      <Link to={`/product/${p.id}`} className="block">
        <div className={`relative aspect-[4/4.7] overflow-hidden bg-gradient-to-br ${fallbackTones[(p.name_tj.length + p.name_ru.length) % fallbackTones.length]}`}>
          {p.images[0] ? <img src={p.images[0]} alt={name} loading="lazy" className={`h-full w-full object-cover transition duration-700 group-hover:scale-[1.045] ${out ? 'opacity-55 grayscale-[.25]' : ''}`} /> : (
            <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden">
              <span className="absolute -right-8 -top-10 h-40 w-40 rounded-full border-[22px] border-white/35" />
              <span className="absolute -bottom-14 -left-10 h-44 w-44 rounded-full bg-white/30 blur-xl" />
              <span className="relative flex h-20 w-20 items-center justify-center rounded-[1.7rem] border border-white/70 bg-white/70 text-3xl font-black text-[#4771ad] shadow-[0_14px_35px_rgba(51,87,143,.12)]">{name.trim().charAt(0).toUpperCase() || 'L'}</span>
              <span className="relative mt-3 text-[9px] font-black tracking-[.3em] text-[#7e91b0]">LUXCHINA</span>
            </div>
          )}
          <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
            {sale && pct > 0 && <span className="rounded-full bg-[#1769ff] px-2.5 py-1 text-[10px] font-extrabold text-white shadow-md">-{pct}%</span>}
            {p.is_new && <span className="rounded-full bg-[#102344] px-2.5 py-1 text-[9px] font-extrabold tracking-wider text-white shadow-md">NEW</span>}
          </div>
          {out && <span className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1.5 text-[10px] font-bold text-[#687992] shadow-sm">{avail}</span>}
        </div>
        <div className="p-3.5 md:p-4">
          <h3 className="line-clamp-2 min-h-[2.6rem] text-[13px] font-bold leading-[1.35rem] text-[#1a2e4d] md:text-sm">{name}</h3>
          <div className="mt-2 flex min-h-7 flex-wrap items-baseline gap-x-2">
            <span className={`text-base font-black tracking-tight md:text-lg ${sale ? 'text-[#1769ff]' : 'text-[#14294b]'}`}>{money(finalPrice(p))}</span>
            {sale && <span className="text-[11px] font-medium text-[#9aa8bc] line-through">{money(p.price)}</span>}
          </div>
          <p className="mt-2 flex items-center gap-2 text-[10px] font-semibold text-[#8391a7] md:text-[11px]">
            <span className={`h-1.5 w-1.5 rounded-full ${out ? 'bg-slate-400' : inStock ? 'bg-emerald-500' : 'bg-amber-500'}`} />{avail}
          </p>
        </div>
      </Link>
      <button type="button" onClick={() => toggleFav(p.id)} aria-label={t('nav.favorites')} aria-pressed={fav}
        className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-2xl border border-white/80 bg-white/95 shadow-[0_4px_14px_rgba(20,48,88,.12)] transition hover:scale-105 active:scale-95 ${fav ? 'text-[#e53945]' : 'text-[#526783]'}`}>
        <IconHeart className="h-[18px] w-[18px]" filled={fav} />
      </button>
    </article>
  )
}

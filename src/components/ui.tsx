import { Link } from 'react-router-dom'
import { useLang } from '../i18n'

export const btn = 'inline-flex items-center justify-center rounded-full bg-gradient-to-r from-[#168bff] via-[#1769ff] to-[#263fe8] px-6 py-3 text-center text-sm font-semibold text-white shadow-[0_10px_24px_rgba(23,105,255,.24)] transition hover:brightness-105 active:scale-[.98] disabled:opacity-50'
export const btnDark = 'inline-flex items-center justify-center rounded-full bg-gradient-to-r from-[#142b55] to-[#0B1730] px-6 py-3 text-center text-sm font-semibold text-white shadow-[0_8px_20px_rgba(11,23,48,.16)] transition hover:opacity-95 active:scale-[.98] disabled:opacity-50'
export const input = 'w-full rounded-2xl border border-[#dce7fa] bg-white/90 px-4 py-3 text-sm text-[#0B1730] shadow-[inset_0_1px_2px_rgba(255,255,255,.9),0_5px_16px_rgba(36,83,150,.05)] outline-none transition placeholder:text-slate-400 focus:border-[#1769ff] focus:ring-4 focus:ring-blue-100/70'

export function Loading() {
  const { t } = useLang()
  return <p className="py-16 text-center text-neutral-500">{t('common.loading')}</p>
}
export function ErrorBox({ msg }: { msg: string }) {
  const { t } = useLang()
  return <p className="rounded-xl bg-red-50 p-4 text-sm text-brand-red">{t('common.error')}: {msg}</p>
}
export function Empty({ text, to, cta }: { text: string; to?: string; cta?: string }) {
  return (
    <div className="mx-auto max-w-sm animate-fade-up py-16 text-center">
      <div aria-hidden="true" className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#102344] text-sm font-black tracking-[-.06em]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></div>
      <p className="text-neutral-500">{text}</p>
      {to && cta && <Link to={to} className={`${btn} mt-6`}>{cta}</Link>}
    </div>
  )
}
export function ProductSkeletons({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-5">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="animate-pulse">
          <div className="aspect-[4/5] rounded-2xl bg-neutral-100" />
          <div className="mt-3 h-3 w-3/4 rounded bg-neutral-100" /><div className="mt-2 h-3 w-1/2 rounded bg-neutral-100" />
        </div>
      ))}
    </div>
  )
}

import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import LangSwitcher from '../components/LangSwitcher'
import { btn, ErrorBox, input, Loading } from '../components/ui'
import { useLang } from '../i18n'
import type { DictKey } from '../i18n/dict'
import { getAdminStats } from '../lib/api'
import { money } from '../lib/products'
import { supabase } from '../lib/supabase'
import { useLoad } from '../lib/useLoad'
import CategoriesAdmin from './CategoriesAdmin'
import BannersAdmin from './BannersAdmin'
import CustomerRequestsAdmin from './CustomerRequestsAdmin'
import ChatsAdmin from './ChatsAdmin'
import { adminOrders, adminProducts } from './db'
import { OrderDetail, Orders, StatusBadge } from './OrdersAdmin'
import { ProductForm, Products } from './ProductsAdmin'

type MfaMode = 'login' | 'enroll' | 'challenge'

interface Auth {
  ready: boolean
  isAdmin: boolean
  mode: MfaMode
  qrCode: string
  secret: string
  login: (email: string, password: string) => Promise<string | null>
  verifyCode: (code: string) => Promise<string | null>
  logout: () => Promise<void>
}
const Ctx = createContext<Auth | null>(null)

async function checkAdmin(userId?: string): Promise<{ ok: boolean; reason?: string }> {
  let id = userId
  if (!id) {
    const { data, error } = await supabase.auth.getSession()
    if (error) return { ok: false, reason: `Session: ${error.message}` }
    id = data.session?.user.id
  }
  if (!id) return { ok: false, reason: 'Session not found' }
  const { data, error } = await supabase.from('profiles').select('role').eq('id', id).maybeSingle()
  if (error) return { ok: false, reason: `Profile query: ${error.message}` }
  if (!data) return { ok: false, reason: 'Profile row not found' }
  if (data.role !== 'admin') return { ok: false, reason: `Profile role is ${String(data.role)}` }
  return { ok: true }
}

function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [isAdmin, setAdmin] = useState(false)
  const [mode, setMode] = useState<MfaMode>('login')
  const [factorId, setFactorId] = useState('')
  const [qrCode, setQrCode] = useState('')
  const [secret, setSecret] = useState('')

  const beginMfa = async (): Promise<string | null> => {
    const { data: aal, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (aalError) return `MFA status: ${aalError.message}`
    if (aal.currentLevel === 'aal2') {
      setAdmin(true)
      setMode('login')
      return null
    }

    const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors()
    if (factorsError) return `MFA factors: ${factorsError.message}`
    const verified = factors.totp.find((factor) => factor.status === 'verified')
    if (verified) {
      setFactorId(verified.id)
      setMode('challenge')
      return null
    }

    // Remove abandoned, unverified setup factors before creating a fresh QR code.
    for (const factor of factors.totp) {
      if (factor.status !== 'verified') {
        const { error } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
        if (error) return `Old MFA setup: ${error.message}`
      }
    }
    const { data: enrollment, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'LUXCHINA Admin',
    })
    if (enrollError) return `MFA enrollment: ${enrollError.message}`
    setFactorId(enrollment.id)
    setQrCode(enrollment.totp.qr_code)
    setSecret(enrollment.totp.secret)
    setMode('enroll')
    return null
  }

  useEffect(() => {
    let alive = true
    const initialize = async () => {
      const { data } = await supabase.auth.getSession()
      if (data.session) {
        const admin = await checkAdmin(data.session.user.id)
        if (admin.ok) {
          const problem = await beginMfa()
          if (problem && alive) await supabase.auth.signOut()
        } else {
          await supabase.auth.signOut()
        }
      }
      if (alive) setReady(true)
    }
    void initialize()
    return () => { alive = false }
  }, [])

  const login = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return `Auth: ${error.message}`
    const admin = await checkAdmin(data.user.id)
    if (!admin.ok) {
      await supabase.auth.signOut()
      return admin.reason ?? 'Admin check failed'
    }
    const problem = await beginMfa()
    if (problem) {
      await supabase.auth.signOut()
      setMode('login')
      return problem
    }
    return null
  }

  const verifyCode = async (code: string) => {
    if (!factorId) return 'MFA factor not found. Please sign in again.'
    const challenge = await supabase.auth.mfa.challenge({ factorId })
    if (challenge.error) return `MFA challenge: ${challenge.error.message}`
    const verified = await supabase.auth.mfa.verify({
      factorId,
      challengeId: challenge.data.id,
      code: code.replace(/\s/g, ''),
    })
    if (verified.error) return `MFA verification: ${verified.error.message}`
    const { data: aal, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
    if (error) return `MFA assurance: ${error.message}`
    if (aal.currentLevel !== 'aal2') return 'MFA was not confirmed at AAL2. Try again.'
    setQrCode('')
    setSecret('')
    setMode('login')
    setAdmin(true)
    return null
  }

  const logout = async () => {
    await supabase.auth.signOut()
    setAdmin(false)
    setMode('login')
    setFactorId('')
    setQrCode('')
    setSecret('')
  }
  return <Ctx.Provider value={{ ready, isAdmin, mode, qrCode, secret, login, verifyCode, logout }}>{children}</Ctx.Provider>
}
const useAuth = () => { const c = useContext(Ctx); if (!c) throw new Error('no auth'); return c }

function Login() {
  const { t } = useLang()
  const { login, verifyCode, logout, mode, qrCode, secret } = useAuth()
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submitLogin = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(await login(email.trim(), pw))
    setBusy(false)
  }
  const submitCode = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setErr(await verifyCode(code))
    setBusy(false)
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#f8faff] via-[#edf4ff] to-[#e5eeff] px-4">
      <form onSubmit={mode === 'login' ? submitLogin : submitCode} className="w-full max-w-sm animate-fade-up space-y-4 rounded-[2rem] border border-white/90 bg-white/75 p-6 shadow-[0_20px_60px_rgba(36,83,150,.16)] backdrop-blur-xl">
        <div className="mx-auto w-fit rounded-2xl bg-[#102344] px-5 py-3 text-3xl font-black tracking-[-.06em]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></div>
        {mode === 'login' ? (
          <>
            <h1 className="text-center text-lg font-extrabold">{t('admin.login')}</h1>
            <input className={input} type="email" required autoComplete="username" placeholder={t('a.email')} value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className={input} type="password" required autoComplete="current-password" placeholder={t('a.password')} value={pw} onChange={(e) => setPw(e.target.value)} />
            {err && <p className="text-sm text-brand-red">{t('a.loginFail')} ({err})</p>}
            <button disabled={busy} className={`${btn} w-full`}>{t('admin.login')}</button>
          </>
        ) : (
          <>
            <h1 className="text-center text-lg font-extrabold">{mode === 'enroll' ? 'Фаъол кардани MFA барои Admin' : 'Тасдиқи дуқадамӣ'}</h1>
            {mode === 'enroll' ? (
              <>
                <p className="text-center text-sm text-neutral-600">QR-кодро бо барномаи Authenticator скан кунед. Агар скан нашавад, калиди зерро дастӣ ворид кунед.</p>
                {qrCode && <img src={qrCode} alt="MFA QR code" className="mx-auto h-48 w-48 rounded-xl border border-blue-100 bg-white p-2" />}
                <div className="break-all rounded-xl bg-blue-50 p-3 text-center font-mono text-sm">{secret}</div>
              </>
            ) : (
              <p className="text-center text-sm text-neutral-600">Рамзи 6-рақамаи барномаи Authenticator-ро ворид кунед.</p>
            )}
            <input className={input} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required placeholder="000000" value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9 ]/g, ''))} />
            {err && <p className="text-sm text-brand-red">{err}</p>}
            <button disabled={busy || code.replace(/\s/g, '').length < 6} className={`${btn} w-full`}>{mode === 'enroll' ? 'Тасдиқ ва фаъолсозӣ' : 'Тасдиқ ва ворид шудан'}</button>
            <button type="button" disabled={busy} onClick={() => void logout()} className="w-full rounded-xl py-2 text-sm font-semibold text-neutral-500 hover:bg-neutral-100">Баромадан</button>
          </>
        )}
        <div className="text-center"><LangSwitcher /></div>
      </form>
    </div>
  )
}

const NAV: { to: string; key: DictKey; end?: boolean }[] = [
  { to: '/admin', key: 'a.dashboard', end: true }, { to: '/admin/products', key: 'a.products' },
  { to: '/admin/orders', key: 'a.orders' }, { to: '/admin/requests', key: 'a.requests' }, { to: '/admin/chats', key: 'a.chats' }, { to: '/admin/categories', key: 'a.categories' },
  { to: '/admin/banners', key: 'a.banners' },
]

function Shell({ children }: { children: ReactNode }) {
  const { t } = useLang(); const { logout } = useAuth()
  return (
    <div className="min-h-screen bg-[#f5f8ff]">
      <header className="sticky top-0 z-30 border-b border-[#e2ebfa] bg-white/85 shadow-[0_8px_28px_rgba(36,83,150,.06)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-2 px-3 py-2 sm:gap-4 sm:px-4">
          <Link to="/admin" className="rounded-lg bg-[#102344] px-3 py-2 text-lg font-black tracking-[-.06em]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></Link>
          <nav className="order-3 grid w-full grid-cols-3 gap-1 text-[11px] font-medium sm:order-none sm:flex sm:w-auto sm:flex-1 sm:gap-2 sm:overflow-x-auto sm:text-sm">
            {NAV.map((n) => <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `flex min-w-0 items-center justify-center whitespace-nowrap rounded-full px-2 py-2 text-center transition sm:px-3 sm:py-1.5 ${isActive ? 'bg-gradient-to-r from-[#168bff] to-[#263fe8] text-white shadow-md shadow-blue-200/60' : 'hover:bg-blue-50'}`}>{t(n.key)}</NavLink>)}
          </nav>
          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <LangSwitcher />
            <Link to="/" className="hidden text-sm text-neutral-500 sm:block">{t('a.store')}</Link>
            <button type="button" onClick={logout} className="text-xs font-semibold text-brand-red sm:text-sm">{t('a.logout')}</button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  )
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return <div className="rounded-[1.4rem] border border-white border-l-4 border-l-[#1769ff] bg-gradient-to-br from-white to-[#f3f7ff] p-4 shadow-[0_8px_25px_rgba(36,83,150,.08)]"><p className="text-xs text-neutral-500">{label}</p><p className="mt-1 text-2xl font-extrabold md:text-3xl">{value}</p></div>
}

function Dashboard() {
  const { t } = useLang()
  const stats = useLoad(getAdminStats); const prods = useLoad(adminProducts); const orders = useLoad(adminOrders)
  if (stats.error) return <ErrorBox msg={stats.error} />
  if (!stats.data) return <Loading />
  const s = stats.data
  const tracked = (prods.data ?? []).filter((p) => p.product_type === 'in_stock')
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <Stat label={t('a.statProducts')} value={s.total_products} /><Stat label={t('a.statOrders')} value={s.total_orders} />
        <Stat label={t('a.statNew')} value={s.new_orders} /><Stat label={t('a.statDone')} value={s.completed_orders} />
        <Stat label={t('a.statRevenue')} value={money(s.total_sales)} />
        <Stat label={t('a.statStock')} value={tracked.reduce((n, p) => n + p.stock_quantity, 0)} />
        <Stat label={t('a.statOut')} value={tracked.filter((p) => p.stock_quantity === 0).length} />
      </div>
      <h2 className="mb-3 mt-8 text-lg font-extrabold">{t('a.recent')}</h2>
      <ul className="divide-y rounded-2xl bg-white shadow-card">
        {(orders.data ?? []).slice(0, 5).map((o) => (
          <li key={o.id}><Link to={`/admin/orders/${o.id}`} className="flex items-center justify-between gap-2 p-3 text-sm hover:bg-brand-gray">
            <span><b>{o.order_number}</b> · {o.customer_name}</span><span className="flex items-center gap-3">{money(o.total)}<StatusBadge s={o.status} /></span>
          </Link></li>
        ))}
      </ul>
    </div>
  )
}

export default function AdminApp() {
  return <AuthProvider><Gate /></AuthProvider>
}
function Gate() {
  const { ready, isAdmin } = useAuth()
  if (!ready) return <Loading />
  if (!isAdmin) return <Login />
  return (
    <Shell>
      <Routes>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="categories" element={<CategoriesAdmin />} />
        <Route path="banners" element={<BannersAdmin />} />
        <Route path="orders" element={<Orders />} />
        <Route path="requests" element={<CustomerRequestsAdmin />} />
        <Route path="chats" element={<ChatsAdmin />} />
        <Route path="orders/:id" element={<OrderDetail />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    </Shell>
  )
}

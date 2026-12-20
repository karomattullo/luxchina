import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { btn, input, Loading } from '../components/ui'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'
import { trackOrder } from '../lib/api'

type Profile = { id: string; role: string; full_name: string | null; phone: string | null }
type CustomerOrder = { order_number: string; status: string; total: number; created_at: string; liveStatusTj?: string; liveStatusRu?: string }

function phoneToEmail(value: string): string {
  const entered = value.replace(/\D/g, '')
  const digits = entered.length === 9 ? `992${entered}` : entered
  if (!/^992\d{9}$/.test(digits)) throw new Error('phone_invalid')
  return `${digits}@phone.luxchina.app`
}

export default function Account() {
  const { lang } = useLang()
  const tj = lang === 'tj'
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('+992')
  const [password, setPassword] = useState('')
  const [profile, setProfile] = useState<Profile | null>(null)
  const [orders, setOrders] = useState<CustomerOrder[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  const copy = {
    title: tj ? 'Ҳисоби ман' : 'Мой аккаунт',
    login: tj ? 'Воридшавӣ' : 'Войти',
    register: tj ? 'Регистрация' : 'Регистрация',
    name: tj ? 'Ному насаб' : 'Имя и фамилия',
    phone: tj ? 'Рақами телефон (+992)' : 'Номер телефона (+992)',
    password: tj ? 'Парол' : 'Пароль',
    submitLogin: tj ? 'Ворид шудан' : 'Войти',
    submitRegister: tj ? 'Сохтани аккаунт' : 'Создать аккаунт',
    noAccount: tj ? 'Аккаунт надоред?' : 'Нет аккаунта?',
    haveAccount: tj ? 'Аллакай аккаунт доред?' : 'Уже есть аккаунт?',
    orders: tj ? 'Фармоишҳои ман' : 'Мои заказы',
    empty: tj ? 'Ҳоло фармоише нест.' : 'Пока заказов нет.',
    logout: tj ? 'Баромадан' : 'Выйти',
    loading: tj ? 'Бор шуда истодааст...' : 'Загрузка...',
    invalid: tj ? 'Рақамро бо +992 ё 9 рақами маҳаллӣ ворид кунед.' : 'Введите номер с +992 или 9 местных цифр.',
    created: tj ? 'Аккаунт сохта шуд.' : 'Аккаунт создан.',
    loginError: tj ? 'Рақам ё парол нодуруст аст.' : 'Неверный номер или пароль.',
    registerError: tj ? 'Регистрация иҷро нашуд. Маълумотро санҷед.' : 'Не удалось зарегистрироваться. Проверьте данные.',
    status: tj ? 'Ҳолат' : 'Статус',
    total: tj ? 'Ҳамагӣ' : 'Итого',
    date: tj ? 'Сана' : 'Дата',
    profileError: tj ? 'Маълумоти профил бор нашуд.' : 'Не удалось загрузить профиль.',
    guest: tj ? 'Барои дидани фармоишҳо ба аккаунт ворид шавед.' : 'Войдите в аккаунт, чтобы видеть свои заказы.',
    back: tj ? 'Ба каталог' : 'В каталог',
  }

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (active) { setSession(data.session); setReady(true) }
    }).catch(() => { if (active) setReady(true) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) setSession(next)
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    let active = true
    async function loadAccount() {
      if (!session || session.user.is_anonymous) {
        setProfile(null); setOrders([]); return
      }
      const [{ data: p, error: pe }, { data: o, error: oe }] = await Promise.all([
        supabase.from('profiles').select('id, role, full_name, phone').eq('id', session.user.id).maybeSingle(),
        supabase.from('orders').select('order_number, status, total, created_at').eq('user_id', session.user.id).order('created_at', { ascending: false }).limit(30),
      ])
      if (!active) return
      if (pe || oe) setMessage(copy.profileError)
      setProfile(p as Profile | null)
      const rows = (o ?? []) as CustomerOrder[]
      // Admin updates the tracking timeline; the legacy orders.status field may not change.
      // Read the same authoritative tracking history used by the public tracking page.
      const liveRows = p?.phone ? await Promise.all(rows.map(async (order) => {
        try {
          const tracked = await trackOrder(order.order_number, p.phone)
          const latest = tracked?.history?.[tracked.history.length - 1]
          return { ...order, liveStatusTj: latest?.name_tj, liveStatusRu: latest?.name_ru }
        } catch {
          return order
        }
      })) : rows
      if (!active) return
      setOrders(liveRows)
    }
    loadAccount().catch(() => { if (active) setMessage(copy.profileError) })
    return () => { active = false }
  }, [session, copy.profileError])

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setBusy(true); setMessage('')
    try {
      const email = phoneToEmail(phone)
      if (mode === 'register') {
        if (name.trim().length < 2) throw new Error('name_invalid')
        // Clear an anonymous checkout session before creating a permanent account.
        const { data: current } = await supabase.auth.getSession()
        if (current.session?.user.is_anonymous) await supabase.auth.signOut()
        const { data, error } = await supabase.auth.signUp({
          email, password,
          options: { data: { full_name: name.trim().slice(0, 100) } },
        })
        if (error) throw error
        if (!data.session) {
          setMessage(tj ? 'Аккаунт сохта шуд. Агар тасдиқ талаб шавад, танзимоти Auth-ро санҷед.' : 'Аккаунт создан. Если требуется подтверждение, проверьте настройки Auth.')
        } else {
          setSession(data.session); setMessage(copy.created)
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        setSession(data.session)
      }
    } catch (error) {
      const reason = error instanceof Error ? error.message : ''
      if (reason === 'phone_invalid') setMessage(copy.invalid)
      else if (mode === 'login') setMessage(copy.loginError)
      else setMessage(copy.registerError)
    } finally { setBusy(false) }
  }

  const logout = async () => {
    setBusy(true); await supabase.auth.signOut(); setSession(null); setProfile(null); setOrders([]); setBusy(false)
  }

  if (!ready) return <Loading />

  if (!session || session.user.is_anonymous) {
    return (
      <div className="mx-auto max-w-md animate-fade-up">
        <div className="rounded-[2rem] border border-[#e3ebf8] bg-white p-6 shadow-[0_16px_44px_rgba(29,64,116,.08)] md:p-8">
          <div className="mb-5 text-center">
            <div className="mx-auto inline-flex rounded-xl bg-[#102344] px-3 py-2 text-lg font-black tracking-[-.06em]"><span className="text-white">LUX</span><span className="text-[#4f9bff]">CHINA</span></div>
            <h1 className="mt-4 text-2xl font-black text-[#14294b]">{copy.title}</h1>
          </div>
          <div className="mb-5 grid grid-cols-2 rounded-full bg-[#f1f5fc] p-1">
            <button type="button" onClick={() => { setMode('login'); setMessage('') }} className={`rounded-full py-2 text-sm font-bold ${mode === 'login' ? 'bg-white text-[#1769ff] shadow-sm' : 'text-slate-500'}`}>{copy.login}</button>
            <button type="button" onClick={() => { setMode('register'); setMessage('') }} className={`rounded-full py-2 text-sm font-bold ${mode === 'register' ? 'bg-white text-[#1769ff] shadow-sm' : 'text-slate-500'}`}>{copy.register}</button>
          </div>
          <form onSubmit={submit} className="space-y-3">
            {mode === 'register' && <input className={input} required minLength={2} maxLength={100} autoComplete="name" placeholder={copy.name} value={name} onChange={e => setName(e.target.value)} />}
            <input className={input} required type="tel" autoComplete="tel" placeholder={copy.phone} value={phone} onChange={e => setPhone(e.target.value)} />
            <input className={input} required type="password" minLength={8} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} placeholder={copy.password} value={password} onChange={e => setPassword(e.target.value)} />
            {message && <p role="alert" className="rounded-xl bg-blue-50 p-3 text-sm text-[#24558f]">{message}</p>}
            <button disabled={busy} className={`${btn} w-full`}>{busy ? copy.loading : mode === 'register' ? copy.submitRegister : copy.submitLogin}</button>
          </form>
          <p className="mt-5 text-center text-sm text-slate-500">
            {mode === 'login' ? copy.noAccount : copy.haveAccount}{' '}
            <button type="button" className="font-bold text-[#1769ff]" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage('') }}>
              {mode === 'login' ? copy.register : copy.login}
            </button>
          </p>
          <p className="mt-4 text-center text-xs text-slate-400">{tj ? 'Парол дар Supabase Auth бехатар нигоҳ дошта мешавад.' : 'Пароль безопасно хранится в Supabase Auth.'}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <div className="rounded-[2rem] border border-[#e3ebf8] bg-white p-6 shadow-[0_16px_44px_rgba(29,64,116,.08)] md:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h1 className="text-2xl font-black text-[#14294b]">{copy.title}</h1><p className="mt-1 text-sm text-slate-500">{profile?.full_name || profile?.phone || session.user.email}</p></div>
          <button type="button" disabled={busy} onClick={logout} className="rounded-full border border-red-100 px-4 py-2 text-sm font-bold text-[#e53945]">{copy.logout}</button>
        </div>
        {message && <p className="mt-4 text-sm text-[#24558f]">{message}</p>}
        <div className="mt-8 flex items-center justify-between gap-3"><h2 className="text-lg font-extrabold">{copy.orders}</h2><Link to="/catalog" className="text-sm font-bold text-[#1769ff]">{copy.back} →</Link></div>
        {!orders.length ? <p className="py-8 text-sm text-slate-500">{copy.empty}</p> : (
          <div className="mt-3 divide-y rounded-2xl border border-[#e8eef8]">
            {orders.map(order => <div key={order.order_number} className="grid grid-cols-2 gap-2 p-4 text-sm sm:grid-cols-4">
              <div><p className="text-xs text-slate-400">{copy.date}</p><p className="mt-1 font-semibold">{new Date(order.created_at).toLocaleDateString(tj ? 'tg-TJ' : 'ru-RU')}</p></div>
              <div><p className="text-xs text-slate-400">{copy.status}</p><p className="mt-1 font-semibold">{tj ? (order.liveStatusTj || order.status) : (order.liveStatusRu || order.status)}</p></div>
              <div><p className="text-xs text-slate-400">{copy.total}</p><p className="mt-1 font-semibold">{Number(order.total).toFixed(2)} TJS</p></div>
              <div className="flex items-center"><Link to={`/order/${encodeURIComponent(order.order_number)}`} className="font-bold text-[#1769ff]">{order.order_number}</Link></div>
            </div>)}
          </div>
        )}
        {profile?.role === 'admin' && <Link to="/admin" className="mt-6 inline-flex text-sm font-bold text-[#1769ff]">{tj ? 'Панели админ' : 'Панель администратора'} →</Link>}
      </div>
    </div>
  )
}

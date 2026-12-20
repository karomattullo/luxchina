import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'

type ChatMessage = { id: string; chat_id: string; sender_id: string; body: string; created_at: string }

export default function CustomerChat() {
  const { lang } = useLang()
  const tj = lang === 'tj'
  const [session, setSession] = useState<any>(null)
  const [chatId, setChatId] = useState<string | null>(null)
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const bottomRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => { if (active) setSession(data.session) })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, next) => {
      if (active) { setSession(next); setChatId(null); setMessages([]) }
    })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])

  useEffect(() => {
    let active = true
    async function prepareChat() {
      setChatId(null)
      if (!session || session.user.is_anonymous) return
      const { data: profile, error: profileError } = await supabase
        .from('profiles').select('role').eq('id', session.user.id).maybeSingle()
      if (!active || profileError || profile?.role !== 'customer') return

      let { data: chat, error: chatError } = await supabase
        .from('customer_chats').select('id').eq('customer_id', session.user.id).maybeSingle()
      if (!active) return
      if (!chat && !chatError) {
        const created = await supabase.from('customer_chats')
          .insert({ customer_id: session.user.id }).select('id').single()
        if (created.error) {
          const retry = await supabase.from('customer_chats')
            .select('id').eq('customer_id', session.user.id).maybeSingle()
          chat = retry.data
        } else chat = created.data
      }
      if (active && chat?.id) setChatId(chat.id)
    }
    prepareChat().catch(() => { if (active) setError(tj ? 'Чат бор нашуд.' : 'Не удалось открыть чат.') })
    return () => { active = false }
  }, [session, tj])

  useEffect(() => {
    if (!chatId) return
    let active = true
    const load = async () => {
      const { data, error: loadError } = await supabase.from('chat_messages')
        .select('id, chat_id, sender_id, body, created_at')
        .eq('chat_id', chatId).order('created_at', { ascending: true }).limit(300)
      if (active && !loadError) setMessages((data ?? []) as ChatMessage[])
    }
    load()
    const channel = supabase.channel(`customer-chat-${chatId}`)
      .on('postgres_changes', {
        event: 'INSERT', schema: 'public', table: 'chat_messages', filter: `chat_id=eq.${chatId}`,
      }, (payload) => {
        const incoming = payload.new as ChatMessage
        if (active) setMessages((prev) => prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming])
      })
      .subscribe()
    return () => { active = false; supabase.removeChannel(channel) }
  }, [chatId])

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, open])

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || !chatId || !session || busy) return
    setBusy(true); setError('')
    const { data, error: sendError } = await supabase.from('chat_messages')
      .insert({ chat_id: chatId, sender_id: session.user.id, body })
      .select('id, chat_id, sender_id, body, created_at').single()
    if (sendError) setError(tj ? 'Паём фиристода нашуд. Дубора кӯшиш кунед.' : 'Не удалось отправить сообщение. Попробуйте ещё раз.')
    else {
      const message = data as ChatMessage
      setMessages((prev) => prev.some((m) => m.id === message.id) ? prev : [...prev, message])
      setDraft('')
    }
    setBusy(false)
  }

  if (!chatId) return null

  return (
    <>
      <button type="button" onClick={() => setOpen((v) => !v)}
        className="fixed bottom-20 right-4 z-50 flex items-center gap-2 rounded-full bg-[#1769ff] px-5 py-3 text-sm font-extrabold text-white shadow-[0_10px_30px_rgba(23,105,255,.32)] transition hover:-translate-y-0.5 md:bottom-6 md:right-6">
        <span aria-hidden="true">✉</span>{tj ? 'Чат бо админ' : 'Чат с администратором'}
      </button>
      {open && (
        <section aria-label={tj ? 'Чат бо админ' : 'Чат с администратором'}
          className="fixed bottom-36 right-3 z-50 flex h-[min(70vh,560px)] w-[min(94vw,380px)] flex-col overflow-hidden rounded-3xl border border-[#dce7f7] bg-white shadow-[0_20px_70px_rgba(15,35,68,.24)] md:bottom-20 md:right-6">
          <header className="flex items-center justify-between bg-[#102344] px-4 py-4 text-white">
            <div><p className="font-extrabold">LUXCHINA</p><p className="text-xs text-blue-200">{tj ? 'Паёми мустақим ба администратор' : 'Личный чат с администратором'}</p></div>
            <button type="button" onClick={() => setOpen(false)} aria-label={tj ? 'Пӯшидан' : 'Закрыть'} className="rounded-full px-3 py-1 text-xl text-blue-100 hover:bg-white/10">×</button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto bg-[#f6f9ff] p-3">
            {messages.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{tj ? 'Саволи худро нависед — администратор ҷавоб медиҳад.' : 'Напишите свой вопрос — администратор ответит.'}</p>}
            {messages.map((message) => {
              const own = message.sender_id === session?.user.id
              return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${own ? 'rounded-br-md bg-[#1769ff] text-white' : 'rounded-bl-md border border-[#e5edf8] bg-white text-[#17345f]'}`}>
                  <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                  <p className={`mt-1 text-right text-[10px] ${own ? 'text-blue-100' : 'text-slate-400'}`}>{new Date(message.created_at).toLocaleTimeString(tj ? 'tg-TJ' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}</p>
                </div>
              </div>
            })}
            <div ref={bottomRef} />
          </div>
          {error && <p role="alert" className="px-3 py-1 text-xs text-red-600">{error}</p>}
          <form onSubmit={send} className="flex gap-2 border-t border-[#e5edf8] bg-white p-3">
            <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000}
              aria-label={tj ? 'Паём' : 'Сообщение'} placeholder={tj ? 'Паём нависед...' : 'Напишите сообщение...'}
              className="min-w-0 flex-1 rounded-xl border border-[#dce7f7] px-3 py-2 text-sm outline-none focus:border-[#1769ff]" />
            <button disabled={busy || !draft.trim()} className="rounded-xl bg-[#1769ff] px-4 text-sm font-bold text-white disabled:opacity-50">{tj ? 'Фиристодан' : 'Отправить'}</button>
          </form>
        </section>
      )}
    </>
  )
}

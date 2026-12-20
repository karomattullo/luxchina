import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useLang } from '../i18n'
import { supabase } from '../lib/supabase'

type Chat = { id: string; customer_id: string; created_at: string; last_message_at: string; full_name: string | null; phone: string | null }
type Message = { id: string; chat_id: string; sender_id: string; body: string; created_at: string }

export default function ChatsAdmin() {
  const { lang } = useLang()
  const tj = lang === 'tj'
  const [adminId, setAdminId] = useState<string | null>(null)
  const [chats, setChats] = useState<Chat[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const loadChats = useCallback(async () => {
    const { data, error: chatError } = await supabase.from('customer_chats')
      .select('id, customer_id, created_at, last_message_at')
      .order('last_message_at', { ascending: false })
    if (chatError) { setError(chatError.message); return }
    const rows = data ?? []
    const ids = rows.map((row) => row.customer_id)
    const { data: profiles, error: profileError } = ids.length
      ? await supabase.from('profiles').select('id, full_name, phone').in('id', ids)
      : { data: [], error: null }
    if (profileError) { setError(profileError.message); return }
    const byId = new Map((profiles ?? []).map((p) => [p.id, p]))
    setChats(rows.map((row) => ({
      ...row, full_name: byId.get(row.customer_id)?.full_name ?? null,
      phone: byId.get(row.customer_id)?.phone ?? null,
    })))
  }, [])

  const loadMessages = useCallback(async (chatId: string) => {
    const { data, error: messageError } = await supabase.from('chat_messages')
      .select('id, chat_id, sender_id, body, created_at')
      .eq('chat_id', chatId).order('created_at', { ascending: true }).limit(500)
    if (messageError) setError(messageError.message)
    else setMessages((data ?? []) as Message[])
  }, [])

  useEffect(() => {
    let active = true
    supabase.auth.getSession().then(({ data }) => { if (active) setAdminId(data.session?.user.id ?? null) })
    loadChats()
    const channel = supabase.channel('admin-customer-chats')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, async (payload) => {
        if (!active) return
        await loadChats()
        const chatId = (payload.new as Message).chat_id
        if (chatId === selected) await loadMessages(chatId)
      })
      .subscribe()
    return () => { active = false; supabase.removeChannel(channel) }
  }, [loadChats, loadMessages, selected])

  useEffect(() => { if (selected) loadMessages(selected); else setMessages([]) }, [selected, loadMessages])

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const body = draft.trim()
    if (!body || !selected || !adminId || busy) return
    setBusy(true); setError('')
    const { data, error: sendError } = await supabase.from('chat_messages')
      .insert({ chat_id: selected, sender_id: adminId, body })
      .select('id, chat_id, sender_id, body, created_at').single()
    if (sendError) setError(sendError.message)
    else {
      const message = data as Message
      setMessages((prev) => prev.some((m) => m.id === message.id) ? prev : [...prev, message])
      setDraft('')
      await loadChats()
    }
    setBusy(false)
  }

  const activeChat = chats.find((chat) => chat.id === selected)
  return (
    <div className="space-y-4">
      <div><h1 className="text-2xl font-black">{tj ? 'Чатҳои мизоҷон' : 'Чаты клиентов'}</h1><p className="mt-1 text-sm text-slate-500">{tj ? 'Паёмҳои шахсии мизоҷон бо администратор' : 'Личные сообщения клиентов администратору'}</p></div>
      {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      <div className="grid min-h-[min(72vh,620px)] gap-3 md:grid-cols-[300px_minmax(0,1fr)]">
        <aside className={`${selected ? 'hidden md:block' : 'block'} overflow-hidden rounded-2xl border border-[#e2ebfa] bg-white`}>
          <div className="border-b border-[#e8eef8] px-4 py-3 font-bold">{tj ? 'Мизоҷон' : 'Клиенты'} ({chats.length})</div>
          <div className="max-h-[560px] overflow-y-auto">
            {chats.length === 0 && <p className="p-5 text-sm text-slate-500">{tj ? 'Ҳоло чат нест. Мизоҷ баъди кушодани чат дар ин ҷо пайдо мешавад.' : 'Пока чатов нет. Клиент появится здесь после первого открытия чата.'}</p>}
            {chats.map((chat) => <button key={chat.id} type="button" onClick={() => setSelected(chat.id)}
              className={`w-full border-b border-[#eef2f8] px-4 py-3 text-left transition hover:bg-blue-50 ${selected === chat.id ? 'bg-blue-50' : 'bg-white'}`}>
              <p className="truncate text-sm font-extrabold text-[#17345f]">{chat.full_name || chat.phone || (tj ? 'Мизоҷ' : 'Клиент')}</p>
              <p className="mt-1 text-xs text-slate-500">{chat.phone || (tj ? 'Рақам нест' : 'Нет номера')}</p>
              <p className="mt-1 text-[10px] text-slate-400">{new Date(chat.last_message_at).toLocaleString(tj ? 'tg-TJ' : 'ru-RU')}</p>
            </button>)}
          </div>
        </aside>
        <section className={`${activeChat ? 'flex' : 'hidden md:flex'} min-h-[min(72vh,560px)] flex-col overflow-hidden rounded-2xl border border-[#e2ebfa] bg-white`}>
          {!activeChat ? <div className="flex flex-1 items-center justify-center p-6 text-center text-sm text-slate-500">{tj ? 'Барои дидани паёмҳо мизоҷро интихоб кунед.' : 'Выберите клиента, чтобы открыть переписку.'}</div> : <>
            <header className="flex items-center gap-3 border-b border-[#e8eef8] px-3 py-3 sm:px-4">
              <button type="button" onClick={() => setSelected(null)} className="rounded-xl border border-[#e2ebfa] px-3 py-2 text-sm font-bold text-[#1769ff] md:hidden">{tj ? '← Бозгашт' : '← Назад'}</button>
              <div className="min-w-0"><p className="truncate font-extrabold">{activeChat.full_name || (tj ? 'Мизоҷ' : 'Клиент')}</p><p className="truncate text-xs text-slate-500">{activeChat.phone || activeChat.customer_id}</p></div>
            </header>
            <div className="flex-1 space-y-3 overflow-y-auto bg-[#f6f9ff] p-3 sm:p-4">
              {messages.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{tj ? 'Паёмҳо ҳоло нестанд.' : 'Сообщений пока нет.'}</p>}
              {messages.map((message) => {
                const own = message.sender_id === adminId
                return <div key={message.id} className={`flex ${own ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[80%] rounded-2xl px-3 py-2 ${own ? 'rounded-br-md bg-[#1769ff] text-white' : 'rounded-bl-md border border-[#e5edf8] bg-white text-[#17345f]'}`}>
                    <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                    <p className={`mt-1 text-right text-[10px] ${own ? 'text-blue-100' : 'text-slate-400'}`}>{new Date(message.created_at).toLocaleString(tj ? 'tg-TJ' : 'ru-RU')}</p>
                  </div>
                </div>
              })}
            </div>
            <form onSubmit={send} className="flex gap-2 border-t border-[#e8eef8] p-2 sm:p-3">
              <input value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={4000}
                placeholder={tj ? 'Ҷавоб нависед...' : 'Напишите ответ...'}
                className="min-w-0 flex-1 rounded-xl border border-[#dce7f7] px-3 py-2 text-sm outline-none focus:border-[#1769ff]" />
              <button disabled={busy || !draft.trim()} className="shrink-0 rounded-xl bg-[#1769ff] px-3 text-xs font-bold text-white disabled:opacity-50 sm:px-4 sm:text-sm">{tj ? 'Фиристодан' : 'Отправить'}</button>
            </form>
          </>}
        </section>
      </div>
    </div>
  )
}

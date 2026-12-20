import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowUp, Bot, Braces, ChevronDown, Code2, Copy, FileCode2,
  FolderKanban, Github, Menu, MessageSquarePlus, Paperclip, Plus,
  Search, Settings2, Sparkles, WandSparkles, X
} from 'lucide-react'
import './styles.css'

type Message = { id: number; role: 'user' | 'assistant'; text: string; code?: string }
type Chat = { id: number; title: string; messages: Message[] }

const API_URL = 'https://weivoo-ai.ikoryabochkin.workers.dev/api/chat'
const CHAT_STORAGE_KEY = 'weivoo-ai-chats-v1'

const starters = [
  { icon: Code2, title: 'Написать код', desc: 'Создай функцию или целый компонент', prompt: 'Напиши на TypeScript функцию debounce с понятными комментариями.' },
  { icon: Search, title: 'Найти ошибку', desc: 'Разберись, почему код не работает', prompt: 'Помоги разобраться, как правильно искать и исправлять ошибки в JavaScript.' },
  { icon: Braces, title: 'Объяснить код', desc: 'Разложи сложную логику по шагам', prompt: 'Объясни на простом примере, как работают async и await в JavaScript.' },
  { icon: WandSparkles, title: 'Улучшить проект', desc: 'Предложи структуру и архитектуру', prompt: 'Предложи структуру папок для современного React-приложения.' },
]

function App() {
  const [chats, setChats] = useState<Chat[]>(() => {
    try { return JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]') as Chat[] } catch { return [] }
  })
  const [activeId, setActiveId] = useState<number | null>(null)
  const [prompt, setPrompt] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 620)
  const [copied, setCopied] = useState<number | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const activeChat = chats.find(chat => chat.id === activeId) ?? null
  const hasMessages = Boolean(activeChat?.messages.length)
  const sortedChats = useMemo(() => [...chats].reverse(), [chats])

  function newChat() {
    setActiveId(null)
    setPrompt('')
    inputRef.current?.focus()
  }

  const [isSending, setIsSending] = useState(false)
  const [apiError, setApiError] = useState('')

  useEffect(() => {
    try { localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chats)) } catch { /* storage can be unavailable */ }
  }, [chats])

  async function sendMessage(value = prompt) {
    const text = value.trim()
    if (!text || isSending) return
    const id = activeId ?? Date.now()
    const userMessage: Message = { id: Date.now(), role: 'user', text }
    const previousMessages = chats.find(chat => chat.id === id)?.messages ?? []
    setChats(previous => {
      const existing = previous.find(chat => chat.id === id)
      if (existing) return previous.map(chat => chat.id === id ? { ...chat, messages: [...chat.messages, userMessage] } : chat)
      return [...previous, { id, title: text.length > 30 ? text.slice(0, 30) + '…' : text, messages: [userMessage] }]
    })
    setActiveId(id)
    setPrompt('')
    setApiError('')
    setIsSending(true)
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [...previousMessages, userMessage].map(message => ({ role: message.role, content: message.text })) })
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Ошибка сервера (' + response.status + ')')
      if (typeof data.reply !== 'string' || !data.reply.trim()) throw new Error('Модель вернула пустой ответ.')
      const assistantMessage: Message = { id: Date.now() + 1, role: 'assistant', text: data.reply }
      setChats(previous => previous.map(chat => chat.id === id ? { ...chat, messages: [...chat.messages, assistantMessage] } : chat))
    } catch (error) {
      setApiError(error instanceof Error ? error.message : 'Не удалось связаться с WEIVOO AI.')
    } finally {
      setIsSending(false)
      inputRef.current?.focus()
    }
  }
  async function copyText(text: string, id: number) {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      window.setTimeout(() => setCopied(null), 1600)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <aside className="sidebar">
        <div className="brand-row">
          <div className="brand-mark"><Sparkles size={19} strokeWidth={2.4} /></div>
          <span className="brand-name">WEIVOO<span>AI</span></span>
          <button className="icon-button sidebar-close" aria-label="Закрыть меню" onClick={() => setSidebarOpen(false)}><X size={17} /></button>
        </div>
        <button className="new-chat-button" onClick={newChat}><MessageSquarePlus size={17} /> Новый чат <span>⌘ K</span></button>
        <div className="side-section-label">РАБОЧЕЕ ПРОСТРАНСТВО</div>
        <button className="nav-item active"><Code2 size={17} /> AI-ассистент</button>
        <button className="nav-item" onClick={() => alert('Раздел проектов появится в следующем обновлении.')}><FolderKanban size={17} /> Проекты <span className="soon">скоро</span></button>
        <button className="nav-item" onClick={() => alert('Менеджер файлов появится в следующем обновлении.')}><FileCode2 size={17} /> Файлы <span className="soon">скоро</span></button>
        <div className="history-heading"><span>ПОСЛЕДНИЕ ЧАТЫ</span><button className="tiny-icon" onClick={newChat} aria-label="Новый чат"><Plus size={15} /></button></div>
        <div className="chat-history">
          {sortedChats.length ? sortedChats.map(chat => <button key={chat.id} className={chat.id === activeId ? 'history-item selected' : 'history-item'} onClick={() => setActiveId(chat.id)}><MessageSquarePlus size={15} /><span>{chat.title}</span></button>) : <p className="empty-history">Здесь появятся ваши диалоги</p>}
        </div>
        <div className="sidebar-bottom">
          <div className="plan-card"><div className="plan-icon"><Sparkles size={16} /></div><div><strong>WEIVOO Preview</strong><small>Ранняя версия продукта</small></div><span className="plan-dot" /></div>
          <button className="profile-row" onClick={() => alert('Настройки профиля добавим позже.')}><div className="avatar">W</div><div><strong>Мой аккаунт</strong><small>История сохраняется на устройстве</small></div><Settings2 size={17} /></button>
        </div>
      </aside>}
      <main className="main-panel">
        <header className="topbar">
          <div className="topbar-left">
            {!sidebarOpen && <button className="icon-button" onClick={() => setSidebarOpen(true)} aria-label="Открыть меню"><Menu size={19} /></button>}
            <div className="breadcrumb">Рабочее пространство <span>/</span> <strong>AI-ассистент</strong></div>
          </div>
          <div className="topbar-right"><div className="status-pill"><span /> AI API</div><button className="icon-button" aria-label="Настройки" onClick={() => alert('Настройки появятся позже.')}><Settings2 size={18} /></button></div>
        </header>
        <section className={hasMessages ? 'conversation-view' : 'welcome-view'}>
          {hasMessages ? <div className="messages-wrap">
            <div className="conversation-title"><div className="assistant-avatar"><Bot size={19} /></div><div><strong>{activeChat?.title}</strong><small>Новый диалог · WEIVOO AI</small></div></div>
            {activeChat?.messages.map(message => <article key={message.id} className={`message-row ${message.role}`}>
              {message.role === 'assistant' && <div className="message-avatar"><Sparkles size={16} /></div>}
              <div className="message-content"><div className="message-author">{message.role === 'assistant' ? 'WEIVOO AI' : 'Вы'}</div><p>{message.text}</p>
                {message.role === 'assistant' && <div className="message-actions"><button onClick={() => copyText(message.text, message.id)}><Copy size={13} /> {copied === message.id ? 'Скопировано' : 'Копировать'}</button></div>}
              </div>
            </article>)}
            {isSending && <div className="message-row assistant"><div className="message-avatar"><Sparkles size={16} /></div><div className="message-content"><div className="message-author">WEIVOO AI</div><p>Анализирую запрос и готовлю ответ…</p></div></div>}{apiError && <div className="demo-notice"><span className="notice-dot" /> {apiError}</div>}
          </div> : <div className="welcome-content">
            <div className="welcome-badge"><span className="badge-spark"><Sparkles size={14} /></span> Ваш AI-партнёр для разработки</div>
            <h1>Создавайте смелее.<br /><span>Код — проще.</span></h1>
            <p className="welcome-subtitle">Опишите задачу, и WEIVOO поможет пройти путь от идеи до рабочего кода.</p>
            <div className="starter-grid">{starters.map(({ icon: Icon, title, desc, prompt: starterPrompt }) => <button className="starter-card" key={title} onClick={() => void sendMessage(starterPrompt)}><div className="starter-icon"><Icon size={18} /></div><strong>{title}</strong><span>{desc}</span><div className="card-arrow">↗</div></button>)}</div>
          </div>}
        </section>
        <div className="composer-area">
          <div className="composer">
            <textarea ref={inputRef} value={prompt} onChange={event => setPrompt(event.target.value)} onKeyDown={event => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void sendMessage() } }} placeholder={isSending ? "WEIVOO AI отвечает..." : "Опишите, что хотите создать..."} rows={2} />
            <div className="composer-footer"><div className="composer-tools"><button className="tool-button" onClick={() => alert('Загрузка файлов появится после подключения backend.')}><Paperclip size={16} /> <span>Прикрепить файл</span></button><div className="model-select"><span className="model-dot" /> WEIVOO Code <ChevronDown size={14} /></div></div><button className="send-button" onClick={() => void sendMessage()} disabled={!prompt.trim() || isSending} aria-label="Отправить сообщение"><ArrowUp size={18} /></button></div>
          </div>
          <div className="composer-caption">Ответы создаются языковой моделью. Проверяйте важные изменения в коде.</div>
        </div>
        <footer className="app-footer"><span>© 2026 WEIVOO AI</span><span><span className="footer-live" /> Все системы интерфейса работают</span><a href="https://github.com/ikoryabochkin-code6B12-2838/weivoo-ai" target="_blank" rel="noreferrer"><Github size={14} /> GitHub</a></footer>
      </main>
    </div>
  )
}

export default App

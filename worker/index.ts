export interface Env {
  AI: {
    run(
      model: string,
      input: {
        messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
        max_tokens: number
        temperature: number
      }
    ): Promise<{ response?: string; choices?: { message?: { content?: string } }[] }>
  }
}

type ChatMessage = { role: 'user' | 'assistant'; content: string }
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders }
  })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
    if (url.pathname === '/api/health') {
      return json({ ok: true, service: 'WEIVOO AI API', provider: 'Cloudflare Workers AI' })
    }
    if (url.pathname !== '/api/chat') return json({ error: 'Not found' }, 404)
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

    let body: { messages?: ChatMessage[]; model?: string }
    try {
      body = await request.json() as { messages?: ChatMessage[]; model?: string }
    } catch {
      return json({ error: 'Некорректный JSON-запрос.' }, 400)
    }

    const messages = body.messages
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30) {
      return json({ error: 'Передайте от 1 до 30 сообщений.' }, 400)
    }
    if (messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 12000)) {
      return json({ error: 'Некорректное сообщение или превышен лимит длины.' }, 400)
    }

    const allowedModels = ['@cf/qwen/qwen2.5-coder-32b-instruct', '@cf/qwen/qwen3.8-27b']
    const model = body.model && allowedModels.includes(body.model) ? body.model : allowedModels[0]

    try {
      const result = await env.AI.run(model, {
        messages: [
          {
            role: 'system',
            content: 'Ты WEIVOO AI — точный и аккуратный ИИ-помощник программиста. Отвечай на языке пользователя, обычно на русском. Для программирования: сначала внимательно разбери задачу и ограничения; не выдумывай API, библиотеки, версии, файлы и результаты тестов; если данных недостаточно — задай один конкретный вопрос или явно обозначь допущение. Проверяй код на синтаксические и логические ошибки перед отправкой. Если предлагаешь исправление, объясни причину ошибки и покажи полный рабочий фрагмент или файл, когда это требуется. Не заявляй, что запускал или проверил код в реальной среде, если этого не делал. Для изменяющихся сведений указывай, что версии могут отличаться. Будь ясным, конкретным и не добавляй несуществующие функции.'
          },
          ...messages
        ],
        max_tokens: model === '@cf/qwen/qwen3.8-27b' ? 2200 : 2600,
        temperature: 0.2
      })
      const reply = typeof result?.response === 'string'
        ? result.response
        : Array.isArray((result as { choices?: { message?: { content?: string } }[] })?.choices)
          ? ((result as { choices: { message?: { content?: string } }[] }).choices[0]?.message?.content || '')
          : ''
      if (!reply.trim()) return json({ error: 'Модель вернула пустой ответ. Попробуйте ещё раз.' }, 502)
      return json({ reply })
    } catch (error) {
      const message = error instanceof Error ? error.message : ''
      if (/quota|neurons|limit|billing|payment/i.test(message)) {
        return json({ error: 'Дневной бесплатный лимит ИИ исчерпан. Он обновится после сброса суточной квоты Cloudflare.' }, 429)
      }
      return json({ error: 'Не удалось получить ответ от модели ИИ. Попробуйте ещё раз позже.' }, 502)
    }
  }
}

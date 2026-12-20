export interface Env {
  AI: {
    run(
      model: string,
      input: {
        messages: { role: 'system' | 'user' | 'assistant'; content: string }[]
        max_tokens: number
        temperature: number
      }
    ): Promise<{ response?: string }>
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

    let body: { messages?: ChatMessage[] }
    try {
      body = await request.json() as { messages?: ChatMessage[] }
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

    try {
      const result = await env.AI.run('@cf/qwen/qwen2.5-coder-32b-instruct', {
        messages: [
          {
            role: 'system',
            content: 'Ты WEIVOO AI — внимательный ИИ-помощник программиста. Отвечай на русском, если пользователь пишет по-русски. Помогай проектировать, писать, объяснять и отлаживать код. Предлагай безопасные и поддерживаемые решения. Не утверждай, что запускал код, если этого не делал.'
          },
          ...messages
        ],
        max_tokens: 3000,
        temperature: 0.35
      })
      const reply = typeof result?.response === 'string' ? result.response : ''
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

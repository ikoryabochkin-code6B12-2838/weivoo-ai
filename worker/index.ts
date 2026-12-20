export interface Env {
  AI_API_KEY: string
  AI_BASE_URL?: string
  AI_MODEL?: string
}

type ChatMessage = { role: 'user' | 'assistant'; content: string }
const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }
function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...corsHeaders } })
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders })
    if (url.pathname === '/api/health') return json({ ok: true, service: 'WEIVOO AI API' })
    if (url.pathname !== '/api/chat') return json({ error: 'Not found' }, 404)
    if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
    if (!env.AI_API_KEY) return json({ error: 'Сервер ещё не настроен: добавьте AI_API_KEY в секреты Cloudflare.' }, 503)
    let body: { messages?: ChatMessage[] }
    try { body = await request.json() as { messages?: ChatMessage[] } }
    catch { return json({ error: 'Некорректный JSON-запрос.' }, 400) }
    const messages = body.messages
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 30) return json({ error: 'Передайте от 1 до 30 сообщений.' }, 400)
    if (messages.some(m => !m || !['user', 'assistant'].includes(m.role) || typeof m.content !== 'string' || m.content.length > 12000)) return json({ error: 'Некорректное сообщение или превышен лимит длины.' }, 400)
    const baseUrl = (env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '')
    const model = env.AI_MODEL || 'gpt-6.2-sol'
    try {
      const upstream = await fetch(baseUrl + '/responses', {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + env.AI_API_KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          instructions: 'Ты WEIVOO AI — внимательный ИИ-помощник программиста. Отвечай на русском, если пользователь пишет по-русски. Помогай проектировать, писать, объяснять и отлаживать код. Предлагай безопасные и поддерживаемые решения. Не утверждай, что запускал код, если этого не делал.',
          input: messages.map(message => ({ role: message.role, content: [{ type: 'input_text', text: message.content }] })),
          max_output_tokens: 3000
        })
      })
      const result = await upstream.json() as { output_text?: string; output?: { content?: { type?: string; text?: string }[] }[]; error?: { message?: string } }
      if (!upstream.ok) return json({ error: result.error?.message || 'Провайдер модели вернул ошибку.' }, upstream.status)
      const reply = result.output_text || result.output?.flatMap(item => item.content || []).filter(part => part.type === 'output_text').map(part => part.text || '').join('\n') || ''
      if (!reply.trim()) return json({ error: 'Провайдер вернул пустой ответ.' }, 502)
      return json({ reply })
    } catch { return json({ error: 'Не удалось связаться с провайдером ИИ. Попробуйте ещё раз.' }, 502) }
  }
}
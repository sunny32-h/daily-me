// Supabase Edge Function "bong-ai": app gửi câu hỏi tới đây, hàm này gắn Gemini API key của chủ app
// (lưu trong Supabase Secrets, KHÔNG nằm trong code) rồi hỏi Google. Chỉ người đã đăng nhập mới gọi được,
// mỗi người có giới hạn lượt hỏi mỗi ngày để không ai xài cạn key.
import { createClient } from 'npm:@supabase/supabase-js@2'

const BASE = 'https://generativelanguage.googleapis.com/v1beta'
const KEY = Deno.env.get('GEMINI_API_KEY') ?? ''
const LIMIT = Number(Deno.env.get('DAILY_LIMIT') ?? 0) // 0 = không giới hạn

const FEED_HOSTS = ['vnexpress.net', 'dchart-api.vndirect.com.vn', 'www.netflix.com']

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method' }, 405)
  if (!KEY) return json({ error: 'no-key' }, 503)

  // Ai đang hỏi? (dùng token đăng nhập của người đó)
  const auth = req.headers.get('Authorization') ?? ''
  const anon = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY') ?? req.headers.get('apikey') ?? ''
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, anon, {
    global: { headers: { Authorization: auth } },
  })
  const { data: u } = await userClient.auth.getUser()
  if (!u?.user) return json({ error: 'unauthorized' }, 401)

  let payload: { action?: string; model?: string; body?: unknown }
  try {
    payload = await req.json()
  } catch {
    return json({ error: 'bad-json' }, 400)
  }

  let res: Response
  if (payload.action === 'feed') {
    // Lấy bản tin báo / giá chứng khoán giùm app (chỉ các trang trong danh sách, không tốn lượt AI)
    let u: URL
    try {
      u = new URL(String((payload as { url?: string }).url ?? ''))
    } catch {
      return json({ error: 'bad-url' }, 400)
    }
    if (u.protocol !== 'https:' || !FEED_HOSTS.includes(u.hostname)) return json({ error: 'host' }, 400)
    const r = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 (DailyMe)' }, redirect: 'follow' })
    const body = (await r.text()).slice(0, 600_000)
    return new Response(body, { status: r.status, headers: { ...cors, 'Content-Type': 'text/plain; charset=utf-8' } })
  } else if (payload.action === 'models') {
    res = await fetch(`${BASE}/models?pageSize=200`, { headers: { 'x-goog-api-key': KEY } })
  } else {
    const model = String(payload.model ?? '')
    if (!/^[\w.-]{3,60}$/.test(model)) return json({ error: 'bad-model' }, 400)
    // Đếm lượt (chỉ tính lượt hỏi thật)
    const { data: n, error } = await userClient.rpc('ai_hit')
    if (error) return json({ error: 'quota-check', detail: error.message }, 500)
    if (LIMIT > 0 && (n as number) > LIMIT) return json({ error: 'limit', limit: LIMIT }, 429)
    res = await fetch(`${BASE}/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': KEY },
      body: JSON.stringify(payload.body ?? {}),
    })
  }
  return new Response(await res.text(), { status: res.status, headers: { ...cors, 'Content-Type': 'application/json' } })
})

/**
 * "Bông hỏi": Bông xem hôm nay còn thiếu gì → hỏi vài câu → mình trả lời tự nhiên →
 * Bông (Gemini) hiểu câu trả lời rồi tự ghi vào đúng mục (mood, ngủ, nước, tiền, việc, thói quen…).
 */
import { db, type DayLog, type HabitCheck } from '../../db/db'
import { loadSettings, setSetting, type Settings } from '../../db/settings'
import { addTask, updateDay } from '../../db/days'
import { addTx } from '../../db/money'
import { isScheduled } from '../../db/habits'
import { ask, hasKeyNow, inCooldown, parseJson } from '../../lib/ai'
import { voiceOf } from '../../lib/bong'
import { prettyDate, shiftKey, todayKey } from '../../lib/date'
import { fmtMoney } from '../../lib/money'
import { blobToInline } from '../../lib/image'
import { brain, persona, remember, todaySig } from '../bong/context'

export interface Question {
  q: string
  hint?: string
}

/* ---------- 1. Hôm nay còn thiếu gì (tính trong máy, không cần AI) ---------- */
export async function findGaps(s?: Settings): Promise<string[]> {
  s ??= await loadSettings()
  const sh = s.aiShare
  const today = todayKey()
  const log = await db.dayLogs.get(today)
  const hour = new Date().getHours()
  const g: string[] = []
  if (sh.mood && !log?.mood) g.push('mood hôm nay')
  if (sh.mood && !log?.energy) g.push('mức năng lượng hôm nay')
  if (sh.health && !log?.sleepStart && !log?.sleepEnd) g.push('giấc ngủ gần nhất: ngủ lúc mấy giờ, dậy lúc mấy giờ')
  else if (sh.health && !log?.sleepStart) g.push(`giấc ngủ gần nhất ngủ lúc mấy giờ (đã biết dậy lúc ${log!.sleepEnd})`)
  else if (sh.health && !log?.sleepEnd) g.push(`giấc ngủ gần nhất dậy lúc mấy giờ (đã biết ngủ lúc ${log!.sleepStart})`)
  if (sh.health && !log?.water && hour >= 10) g.push('hôm nay uống mấy ly nước')
  if (sh.health && !log?.steps && hour >= 17) g.push('hôm nay đi bộ bao nhiêu bước')
  if (sh.health && !log?.screenTimeMin && hour >= 19) g.push('screen time hôm nay')
  if (sh.journal && !log?.journal?.trim() && hour >= 12) g.push('hôm nay có chuyện gì đáng nhớ')
  if (sh.mood && !log?.happyThings?.some((h) => h.trim()) && hour >= 15) g.push('điều vui hôm nay')
  if (sh.money && hour >= 11 && !(await db.transactions.where('date').equals(today).count())) g.push('hôm nay có chi tiêu gì không')
  if (sh.tasks) {
    const habits = (await db.habits.filter((h) => !h.archived).toArray()).filter((h) => isScheduled(h, today))
    const done = new Set((await db.habitChecks.where('date').equals(today).toArray()).filter((c) => c.done).map((c) => c.habitId))
    const left = habits.filter((h) => !done.has(h.id!))
    if (left.length && hour >= 14) g.push(`thói quen hôm nay đã làm chưa: ${left.map((h) => h.name).join(', ')}`)
    if (!(await db.tasks.where('date').equals(shiftKey(today, 1)).count()) && hour >= 18) g.push('mai có việc gì cần nhớ không')
  }
  return g
}

/* ---------- 2. Bông soạn câu hỏi ---------- */
const QKEY = () => `dm-ask-q-${todayKey()}`

export function cachedQuestions(): Question[] | null {
  try {
    return JSON.parse(localStorage.getItem(QKEY()) ?? 'null')
  } catch {
    return null
  }
}

export async function makeQuestions(): Promise<Question[]> {
  const s = await loadSettings()
  const v = voiceOf(s)
  const gaps = await findGaps(s)
  const sig = await todaySig()
  const known = s.aboutMe ?? []
  const sys = `${persona(s)}

Nhiệm vụ: soạn tối đa 5 câu hỏi ngắn, dễ thương để hỏi ${v.you}.
- Các ô HÔM NAY app thấy còn trống: ${gaps.length ? gaps.join('; ') : '(đủ rồi)'}. TRƯỚC KHI hỏi, đọc kỹ dữ liệu bên dưới (ghi chú nhanh, nhật ký, tin nhắn chat, lời kể gần đây): ý nào đã có câu trả lời ở đó thì KHÔNG hỏi nữa. Chỉ hỏi phần thật sự chưa biết. Có thể gộp 2 ý gần nhau vào 1 câu.
- Câu hỏi phải hợp với lúc này theo nhịp sống thật (vừa ngủ dậy lúc chiều thì đừng hỏi "tối qua ngủ ngon không", nói "giấc ngủ vừa rồi"; buổi sáng chưa nên hỏi tổng kết cả ngày).
- Thêm 1–2 câu để hiểu ${v.p} hơn (sở thích, món ăn, phim/sách, ước mơ, người thân quan trọng, sinh nhật bạn bè, điều làm ${v.p} vui/stress…), KHÔNG hỏi lại điều đã biết.
- Không hỏi cân nặng, ăn kiêng, chuyện quá riêng tư.
Điều Bông đã biết: ${known.length ? known.slice(-40).join('; ') : '(chưa có)'}
Chỉ trả về JSON: {"questions":[{"q":"câu hỏi","hint":"gợi ý cách trả lời ngắn, vd: 23h30 – 7h"}]}

# Mọi thứ Bông đang biết
${await brain(s)}`
  let qs: Question[] = []
  try {
    qs = parseJson<{ questions: Question[] }>(await ask(sys, [{ role: 'user', text: 'Bông hỏi mình đi' }], { json: true, temperature: 0.9 }))?.questions ?? []
  } catch {
    qs = []
  }
  if (!qs.length) qs = gaps.slice(0, 5).map((g) => ({ q: `${v.P} ơi, ${g}?` }))
  if (!qs.length) qs = [{ q: `Hôm nay ${v.p} có gì muốn kể em nghe không?` }]
  qs = qs.slice(0, 6)
  localStorage.setItem(QKEY(), JSON.stringify(qs))
  localStorage.setItem('dm-ask-sig', sig)
  for (const k of Object.keys(localStorage)) if (k.startsWith('dm-ask-q-') && k !== QKEY()) localStorage.removeItem(k)
  return qs
}

/** Câu hỏi đã soạn có còn hợp không (chị vừa ghi thêm gì thì soạn lại). */
export async function questionsStale(): Promise<boolean> {
  const old = localStorage.getItem('dm-ask-sig')
  return old === null || old !== (await todaySig())
}

/* ---------- 3. Hiểu câu trả lời → danh sách việc cần ghi ---------- */
type Act =
  | { t: 'day'; date?: string; mood?: number; energy?: number; sleepStart?: string; sleepEnd?: string; water?: number; steps?: number; screenTimeMin?: number; journal?: string; happy?: string[] }
  | { t: 'money'; date?: string; type?: 'in' | 'out'; amount: number; category?: string; note?: string }
  | { t: 'task'; title: string; date?: string; time?: string }
  | { t: 'habit'; name: string; date?: string }
  | { t: 'media'; type: 'book' | 'movie' | 'series'; title: string; status?: 'want' | 'doing' | 'done'; rating?: number }
  | { t: 'wish'; text: string }
  | { t: 'person'; name: string; relation?: string; birthday?: string }
  | { t: 'workout'; date?: string; note: string }
  | { t: 'fact'; text: string }
  | { t: 'meal'; date?: string; time?: string; items: string; kcal?: number }

export interface Undo {
  adds: { table: 'transactions' | 'tasks' | 'media' | 'wishes' | 'people' | 'workouts' | 'meals'; id: number }[]
  days: { date: string; prev: DayLog | null }[]
  habits: { key: [number, string]; prev: HabitCheck | null }[]
  facts?: string[]
}

const DATE = /^\d{4}-\d{2}-\d{2}$/
const HM = /^([01]\d|2[0-3]):[0-5]\d$/
const num = (x: unknown, lo: number, hi: number) => (typeof x === 'number' && isFinite(x) && x >= lo && x <= hi ? Math.round(x) : undefined)

type ActT = Act['t']
interface FileOpts {
  /** Nguồn lời kể: trả lời Bông hỏi, tin nhắn chat hay ghi chú nhanh */
  source?: 'ask' | 'chat' | 'note' | 'photo'
  /** Chỉ cho phép các loại thao tác này */
  allow?: ActT[]
  /** ảnh gửi kèm cho Bông xem */
  images?: { mime: string; data: string }[]
  /** ảnh đính vào bữa ăn nếu Bông nhận ra đây là đồ ăn/uống */
  mealPhoto?: Blob
}

export async function fileAnswers(qa: { q: string; a: string }[], opts: FileOpts = {}): Promise<{ reply: string; done: string[]; undo: Undo; seen?: string }> {
  const source = opts.source ?? 'ask'
  const s = await loadSettings()
  const v = voiceOf(s)
  const today = todayKey()
  const habits = await db.habits.filter((h) => !h.archived).toArray()
  const text = qa
    .filter((x) => x.a.trim())
    .map((x) => (x.q ? `Bông hỏi: ${x.q}\n${v.P} trả lời: ${x.a.trim()}` : `${v.P} kể thêm: ${x.a.trim()}`))
    .join('\n\n')
  const already = await alreadyLogged(today)
  const srcRule =
    source === 'chat'
      ? `\nĐây là TIN NHẮN người dùng vừa chat với Bông (kèm câu Bông nói ngay trước, nếu có). Phần lớn tin nhắn chỉ là trò chuyện → trả về "actions": [] . Chỉ ghi khi người dùng KỂ RÕ một điều đã xảy ra / số liệu cụ thể (giờ ngủ dậy, mood, đã uống nước, đã tiêu tiền, đã tập, đã làm thói quen…) hoặc NHỜ nhớ một việc/lịch hẹn. Không ghi câu hỏi, giả định, ý định mơ hồ ("chắc mai đi gym"). Không viết nhật ký từ chat.`
      : source === 'note'
        ? `\nĐây là GHI CHÚ NHANH người dùng vừa quăng vào Inbox (việc cần làm, khoản tiền… sẽ được phân loại riêng). Chỉ trích ra thông tin về bản thân/hôm nay (giờ ngủ dậy, mood, năng lượng, nước, đã tập, thói quen đã làm, sở thích, người quen, phim/sách). Không có thì "actions": [] .`
        : source === 'photo'
          ? `\nĐây là ẢNH người dùng vừa lưu vào kỷ niệm (kèm chú thích, tag, địa điểm nếu có). Nhìn kỹ ảnh và ĐỌC CHỮ trong ảnh (nhãn chai, menu, bảng hiệu, hoá đơn, màn hình…). Đồ ăn/thức uống → "meal" (vd kombucha, trà sữa, cơm tấm) và nếu là món/thói quen hay lặp lại thì thêm "fact" (vd "Hay uống kombucha"); khớp thói quen → "habit"; đang ở quán/địa điểm (từ địa điểm, bảng hiệu) → "fact" kiểu "Đã tới <nơi> ngày <ngày>"; hoá đơn có tổng tiền rõ → "money"; bìa sách/poster phim → "media"; tập gym → "workout". Ảnh selfie/phong cảnh không có gì để ghi thì "actions": [] .`
          : ''
  const allowNote = opts.allow ? `\nCHỈ được dùng các loại: ${opts.allow.join(', ')}.` : ''
  const sys = `Em là bộ phận sắp xếp dữ liệu của app Daily Me. Đọc lời người dùng rồi chuyển thành danh sách thao tác ghi dữ liệu.${srcRule}${allowNote}
Đã ghi sẵn trong app (KHÔNG ghi trùng; chỉ ghi khi người dùng nói thông tin mới khác đi): ${already}
Hôm nay là ${today} (${prettyDate(today)}), bây giờ ${new Date().toTimeString().slice(0, 5)}. "Hôm qua" = ${shiftKey(today, -1)}, "mai" = ${shiftKey(today, 1)}.
Giấc ngủ: giấc ngủ GẦN NHẤT kết thúc hôm nay (kể cả ngủ ngày, vd ngủ 9h sáng dậy 18h) ghi vào ngày hôm nay với sleepStart/sleepEnd đúng giờ người dùng nói.
Các loại thao tác (chỉ dùng khi người dùng THỰC SỰ nói tới, không đoán bừa):
- {"t":"day","date":"YYYY-MM-DD","mood":1-5 (1 tệ, 2 buồn, 3 bình thường, 4 vui, 5 rất vui),"energy":1-5,"sleepStart":"HH:MM","sleepEnd":"HH:MM","water":số ly,"steps":số bước,"screenTimeMin":phút,"journal":"đoạn nhật ký ngắn viết lại từ lời kể, ngôi thứ nhất","happy":["điều vui"]} — chỉ ghi trường có thông tin. 
- {"t":"money","date":"YYYY-MM-DD","type":"out|in","amount":số tiền VND (50k = 50000, 1tr = 1000000),"category":một trong [${s.moneyCategories.join(', ')}, Lương],"note":"..."}
- {"t":"task","title":"...","date":"YYYY-MM-DD","time":"HH:MM"} — việc cần làm sắp tới
- {"t":"habit","name":"tên đúng một trong [${habits.map((h) => h.name).join(', ')}]","date":"YYYY-MM-DD"} — thói quen ĐÃ làm
- {"t":"media","type":"book|movie|series","title":"...","status":"want|doing|done","rating":1-5}
- {"t":"wish","text":"điều ước / điều muốn làm một ngày nào đó"}
- {"t":"person","name":"...","relation":"...","birthday":"MM-DD hoặc YYYY-MM-DD"}
- {"t":"workout","date":"YYYY-MM-DD","note":"tập gì"}
- {"t":"fact","text":"điều về người dùng đáng nhớ lâu dài (sở thích, món ăn, tính cách, người quan trọng…), viết ngắn ở ngôi thứ ba: 'Thích ăn phở'"}
- {"t":"meal","date":"YYYY-MM-DD","time":"HH:MM (giờ ăn; không rõ thì giờ hiện tại)","items":"các món đã ăn/uống, ngắn gọn","kcal":số calo ước tính cả bữa (chỉ để tham khảo)} — đã ăn / uống gì
Không ghi cân nặng. Không ghi gì về kinh nguyệt.
${opts.images?.length ? 'Thêm trường "seen": mô tả ngắn (dưới 30 chữ) trong ảnh có gì + chữ đọc được quan trọng.\n' : ''}Chỉ trả về JSON: {"actions":[...],${opts.images?.length ? '"seen":"...",' : ''}"reply":"1–2 câu Bông (xưng em, gọi ${v.you}) cảm ơn và nhắc ngắn đã ghi những gì, dễ thương, không phán xét"}`
  if (source === 'ask') remember(text)
  const j = parseJson<{ actions?: Act[]; reply?: string; seen?: string }>(await ask(sys, [{ role: 'user', text, images: opts.images }], { json: true, temperature: 0.2 }))
  if (!j) throw new Error('Em đọc chưa hiểu, mình viết lại giúp em nha 🥺')

  const undo: Undo = { adds: [], days: [], habits: [] }
  const done: string[] = []
  const okDate = (d?: string, futureOk = false) => (d && DATE.test(d) && (futureOk || d <= today) && d >= shiftKey(today, -7) ? d : today)
  const dayPatches = new Map<string, Partial<DayLog>>()
  const facts: string[] = []

  for (const a of j.actions ?? []) {
    if (!a || (opts.allow && !opts.allow.includes(a.t))) continue
    if (source !== 'ask' && a.t === 'day') delete a.journal
    try {
      if (a.t === 'day') {
        const d = okDate(a.date)
        const p = dayPatches.get(d) ?? {}
        const cur = (await db.dayLogs.get(d)) ?? null
        const mood = num(a.mood, 1, 5)
        const energy = num(a.energy, 1, 5)
        if (mood) (p.mood = mood), done.push(`🌈 Mood: ${['', 'Tệ', 'Buồn', 'Bình thường', 'Vui', 'Rất vui'][mood]}`)
        if (energy) (p.energy = energy), done.push(`🔋 Năng lượng ${energy}/5`)
        const ss = a.sleepStart && HM.test(a.sleepStart) ? a.sleepStart : undefined
        const se = a.sleepEnd && HM.test(a.sleepEnd) ? a.sleepEnd : undefined
        if (ss) p.sleepStart = ss
        if (se) p.sleepEnd = se
        if (ss || se) done.push(ss && se ? `😴 Ngủ ${ss} → ${se}` : ss ? `😴 Đi ngủ lúc ${ss}` : `😴 Dậy lúc ${se}`)
        const water = num(a.water, 0, 20)
        if (water !== undefined) (p.water = water), done.push(`💧 ${water} ly nước`)
        const steps = num(a.steps, 0, 100000)
        if (steps !== undefined) (p.steps = steps), done.push(`👟 ${steps.toLocaleString('vi')} bước`)
        const scr = num(a.screenTimeMin, 0, 1440)
        if (scr !== undefined) (p.screenTimeMin = scr), done.push(`📱 Screen time ${scr} phút`)
        if (a.journal?.trim()) {
          const base = p.journal ?? cur?.journal ?? ''
          p.journal = base.trim() ? `${base.trim()}\n\n${a.journal.trim()}` : a.journal.trim()
          done.push('📔 Thêm vào nhật ký')
        }
        if (a.happy?.length) {
          const base = (p.happyThings ?? cur?.happyThings ?? []).filter((h) => h.trim())
          p.happyThings = [...base, ...a.happy.filter((h) => h.trim())].slice(0, 10)
          done.push(`✨ Điều vui: ${a.happy.join(', ')}`)
        }
        dayPatches.set(d, p)
      } else if (a.t === 'money') {
        const amount = num(a.amount, 1, 10_000_000_000)
        if (!amount) continue
        const type = a.type === 'in' ? 'in' : 'out'
        const cats = [...s.moneyCategories, 'Lương']
        const category = a.category && cats.includes(a.category) ? a.category : type === 'in' ? 'Lương' : 'Khác'
        const date = okDate(a.date)
        const id = await addTx({ type, amount, category, note: a.note?.trim() || undefined, date })
        if (typeof id === 'number') undo.adds.push({ table: 'transactions', id })
        done.push(`💰 ${type === 'in' ? 'Thu' : 'Chi'} ${fmtMoney(amount)} · ${a.note || category}`)
      } else if (a.t === 'task' && a.title?.trim()) {
        const date = a.date && DATE.test(a.date) ? a.date : today
        const id = await addTask({ title: a.title.trim(), date, time: a.time && HM.test(a.time) ? a.time : undefined })
        if (typeof id === 'number') undo.adds.push({ table: 'tasks', id })
        done.push(`✅ Việc: ${a.title.trim()} (${date === today ? 'hôm nay' : prettyDate(date)}${a.time ? ` ${a.time}` : ''})`)
      } else if (a.t === 'habit') {
        const h = habits.find((x) => x.name.toLowerCase() === a.name?.toLowerCase()) ?? habits.find((x) => a.name && x.name.toLowerCase().includes(a.name.toLowerCase()))
        if (!h?.id) continue
        const key: [number, string] = [h.id, okDate(a.date)]
        undo.habits.push({ key, prev: (await db.habitChecks.get(key)) ?? null })
        await db.habitChecks.put({ habitId: h.id, date: key[1], done: 1 })
        done.push(`${h.icon} Đã làm: ${h.name}`)
      } else if (a.t === 'media' && a.title?.trim()) {
        const type = (['book', 'movie', 'series'] as const).includes(a.type) ? a.type : 'movie'
        const status = a.status === 'doing' || a.status === 'done' ? a.status : 'want'
        const id = await db.media.add({ type, title: a.title.trim(), status, rating: num(a.rating, 1, 5), doneAt: status === 'done' ? today : undefined, createdAt: Date.now() })
        undo.adds.push({ table: 'media', id: id as number })
        done.push(`${type === 'book' ? '📚' : '🎬'} ${a.title.trim()}`)
      } else if (a.t === 'wish' && a.text?.trim()) {
        const id = await db.wishes.add({ text: a.text.trim(), createdAt: Date.now(), kind: 'wish' })
        undo.adds.push({ table: 'wishes', id: id as number })
        done.push(`🫙 Điều ước: ${a.text.trim()}`)
      } else if (a.t === 'person' && a.name?.trim()) {
        const bd = a.birthday && /^(\d{4}-)?\d{2}-\d{2}$/.test(a.birthday) ? a.birthday : undefined
        const id = await db.people.add({ name: a.name.trim(), relation: a.relation?.trim() || undefined, birthday: bd })
        undo.adds.push({ table: 'people', id: id as number })
        done.push(`🎂 Người quen: ${a.name.trim()}${bd ? ` (sinh nhật ${bd.slice(-5).split('-').reverse().join('/')})` : ''}`)
      } else if (a.t === 'workout' && a.note?.trim()) {
        const id = await db.workouts.add({ date: okDate(a.date), exercises: [], note: a.note.trim() })
        undo.adds.push({ table: 'workouts', id: id as number })
        done.push(`🏋️ Tập: ${a.note.trim()}`)
      } else if (a.t === 'meal' && a.items?.trim()) {
        const kcal = num(a.kcal, 1, 5000)
        const id = await db.meals.add({
          date: okDate(a.date),
          time: a.time && HM.test(a.time) ? a.time : new Date().toTimeString().slice(0, 5),
          items: a.items.trim(),
          photoBlob: opts.mealPhoto,
          kcal,
          kcalNote: kcal ? 'Bông ước lượng' : undefined,
          createdAt: Date.now(),
        })
        undo.adds.push({ table: 'meals', id: id as number })
        done.push(`🍽️ ${a.items.trim()}${kcal ? ` (~${kcal} kcal)` : ''}`)
      } else if (a.t === 'fact' && a.text?.trim()) {
        facts.push(a.text.trim())
      }
    } catch {
      /* bỏ qua thao tác lỗi, làm tiếp cái khác */
    }
  }

  for (const [date, patch] of dayPatches) {
    if (!Object.keys(patch).length) continue
    undo.days.push({ date, prev: (await db.dayLogs.get(date)) ?? null })
    await updateDay(date, patch)
  }
  if (facts.length) {
    const prev = s.aboutMe ?? []
    const fresh = facts.filter((f) => !prev.some((p) => p.toLowerCase() === f.toLowerCase()))
    if (fresh.length) {
      undo.facts = prev
      await setSetting('aboutMe', [...prev, ...fresh].slice(-80))
      done.push(...fresh.map((f) => `🐰 Bông nhớ: ${f}`))
    }
  }
  return { reply: j.reply?.trim() || `Em ghi lại hết rồi nha ${v.you} 🐰`, done, undo, seen: typeof j.seen === 'string' ? j.seen.slice(0, 300) : undefined }
}

/** Những gì hôm nay đã có, để Bông khỏi ghi trùng. */
async function alreadyLogged(today: string): Promise<string> {
  const log = await db.dayLogs.get(today)
  const tx = await db.transactions.where('date').equals(today).toArray()
  const tasks = await db.tasks.where('date').between(today, shiftKey(today, 7), true, true).toArray()
  const meals = await db.meals.where('date').equals(today).toArray()
  const parts = [
    log?.sleepStart || log?.sleepEnd ? `ngủ ${log.sleepStart ?? '?'}→${log.sleepEnd ?? '?'}` : '',
    log?.mood ? `mood ${log.mood}` : '',
    log?.energy ? `năng lượng ${log.energy}` : '',
    log?.water ? `${log.water} ly nước` : '',
    tx.length ? `chi tiêu hôm nay: ${tx.map((t) => `${fmtMoney(t.amount)} ${t.note ?? t.category}`).join(', ')}` : '',
    meals.length ? `bữa ăn hôm nay: ${meals.map((m) => `${m.time} ${m.items}`).join('; ')}` : '',
    tasks.length ? `việc sắp tới: ${tasks.slice(0, 15).map((t) => `${t.title} (${t.date})`).join(', ')}` : '',
  ].filter(Boolean)
  return parts.join('; ') || '(chưa có gì)'
}

/* ---------- 4. Bông tự đọc tin nhắn / ghi chú rồi tự ghi vào đúng mục ---------- */
type AutoListener = (r: { done: string[]; undo: Undo; source: 'chat' | 'note' | 'photo' }) => void
const autoSubs = new Set<AutoListener>()
export function onAutoFiled(f: AutoListener) {
  autoSubs.add(f)
  return () => void autoSubs.delete(f)
}
// chỉ khi chạy thử trên máy: cho phép giả lập thông báo
if (import.meta.env.DEV) (window as unknown as { __autoFiled: AutoListener }).__autoFiled = (r) => autoSubs.forEach((f) => f(r))
const NOTE_ALLOW: ActT[] = ['day', 'habit', 'workout', 'fact', 'person', 'media', 'meal']
const PHOTO_ALLOW: ActT[] = ['meal', 'habit', 'workout', 'fact', 'person', 'media', 'money', 'day']

/** Chạy ngầm sau khi mình nhắn Bông hoặc quăng ghi chú: có thông tin gì ghi được thì Bông tự ghi, rồi báo nhỏ + cho hoàn tác. */
export async function autoFile(text: string, source: 'chat' | 'note', prevBong?: string) {
  try {
    const t = text.trim()
    if (t.length < 4 || !hasKeyNow() || inCooldown() || !navigator.onLine) return
    const s = await loadSettings()
    if (source === 'note' && !s.aiShare.tasks) return
    const qa = [{ q: prevBong ? prevBong.slice(0, 400) : '', a: t }]
    const r = await fileAnswers(qa, { source, allow: source === 'note' ? NOTE_ALLOW : undefined })
    if (r.done.length) autoSubs.forEach((f) => f({ done: r.done, undo: r.undo, source }))
  } catch {
    /* chạy ngầm: lỗi thì thôi, không làm phiền */
  }
}

/** Hoàn tác lần ghi vừa rồi. */
export async function undoFile(u: Undo) {
  for (const a of u.adds) await db.table(a.table).delete(a.id)
  for (const d of u.days) {
    if (d.prev) await db.dayLogs.put(d.prev)
    else await db.dayLogs.delete(d.date)
  }
  for (const h of u.habits) {
    if (h.prev) await db.habitChecks.put(h.prev)
    else await db.habitChecks.delete(h.key)
  }
  if (u.facts) await setSetting('aboutMe', u.facts)
}

/** Bông xem ảnh vừa lưu: hiểu ảnh + đọc chữ → nhớ thói quen, nơi đã tới, bữa ăn… Lưu luôn "Bông thấy gì" vào ảnh. */
export async function scanPhoto(photoId: number) {
  try {
    if (!hasKeyNow() || inCooldown() || !navigator.onLine) return
    const s = await loadSettings()
    if (!s.aiShare.photos) return
    const p = await db.photos.get(photoId)
    if (!p) return
    const img = await blobToInline(p.blob, 900)
    const info = [
      `Ảnh ngày ${p.date}`,
      p.caption ? `chú thích: "${p.caption}"` : '',
      p.tags?.length ? `tag: ${p.tags.join(', ')}` : '',
      p.placeName ? `địa điểm: ${p.placeName}` : '',
      p.lat != null ? `toạ độ ${p.lat.toFixed(4)}, ${p.lng!.toFixed(4)}` : '',
    ]
      .filter(Boolean)
      .join('; ')
    const r = await fileAnswers([{ q: '', a: info }], { source: 'photo', allow: PHOTO_ALLOW, images: [img], mealPhoto: p.thumbBlob })
    if (r.seen) await db.photos.update(photoId, { aiNote: r.seen })
    if (p.placeName) remember(`Check-in ở ${p.placeName} (${p.date})`)
    if (r.done.length) autoSubs.forEach((f) => f({ done: r.done, undo: r.undo, source: 'photo' }))
  } catch {
    /* chạy ngầm, lỗi thì thôi */
  }
}

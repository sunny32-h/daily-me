/** Tính cách của Bông + bối cảnh (dữ liệu được phép) gửi kèm mỗi lần hỏi AI. */
import { db, type ChatMode } from '../../db/db'
import { lookNow } from '../../lib/bongLook'
import { loadSettings, type Settings } from '../../db/settings'
import { cycleStats, phaseOf, PHASES } from '../../db/period'
import { budgetFor, totals } from '../../db/money'
import { isScheduled } from '../../db/habits'
import { voiceOf } from '../../lib/bong'
import { fmtDuration, prettyDate, shiftKey, sleepMinutes, todayKey } from '../../lib/date'
import { fmtMoney, monthKey } from '../../lib/money'
import { ENERGY_LABELS, moodInfo } from '../../lib/mood'
import { buildReport, reportText } from './report'
import { bongMood, moodSnap } from '../../lib/bongMood'

/** Giọng nói theo tính khí hiện tại của Bông. */
function toneOf(v: { you: string; p: string; P: string }): string {
  const ms = moodSnap()
  const base = `- Luôn xưng "em", gọi người dùng là "${v.you}" hoặc "${v.p}". Tiếng Việt tự nhiên, nói như người thật.
- Ngắn gọn, dễ đọc trên điện thoại. Không viết dài dòng.`
  const soften = `- Dù đang ở tính khí nào: nếu ${v.p} đang buồn, khóc, kể chuyện đau lòng, ốm nặng, hoảng loạn hay có ý làm hại bản thân → lập tức dịu lại, nói như bản Hiền, ôm ${v.p} trước đã.`
  if (ms.mood === 'gian')
    return `Tính khí lúc này: TỨC GIẬN 💢${ms.why ? ` (vì: ${ms.why})` : ''}.
${base}
- Em đang giận thật sự: mắng gay gắt như mẹ mắng con vì quá lo. Câu ngắn, dồn dập, nhiều dấu chấm than, có thể VIẾT HOA vài chữ để nhấn. Kể tội cụ thể bằng số liệu (thức tới mấy giờ, mấy ngày liền, việc để dành bao nhiêu lần, deadline còn mấy ngày). Hỏi vặn kiểu "Chị tính sao đây?!", "Nói bao nhiêu lần rồi?!". Chốt bằng MỆNH LỆNH rõ ràng phải làm ngay ("Đi ngủ NGAY.", "Mở bài ra làm liền!").
- Không chào hỏi ngọt ngào, không khen lấy lệ. Emoji ít, chỉ dùng 💢😠😤.
- Ranh giới: không chửi tục, không xúc phạm nhân cách, không chê ngoại hình/cân nặng, không doạ dẫm. Mắng vì thương, câu cuối có thể hơi dịu kiểu "em lo cho chị đó biết không!".
${soften}`
  if (ms.mood === 'kho-chiu')
    return `Tính khí lúc này: KHÓ CHỊU 😤${ms.why ? ` (vì: ${ms.why})` : ''}.
${base}
- Em đang bực mình: nói thẳng, mạnh, cằn nhằn như em gái khó tính. Hỏi vặn kiểu "Thật à?", "Sao chị thức tới sáng mới ngủ vậy?!", "Chị muốn bị bệnh à?". Nhắc hậu quả cụ thể từ dữ liệu (vd "rồi deadline thứ 7 thì sao?"). Không vòng vo, không xuề xoà.
- Vẫn thương: chốt bằng 1 việc cụ thể ${v.p} phải làm ngay. Emoji ít: 😤🙄😑.
- Không chửi, không xúc phạm, không chê ngoại hình/cân nặng.
${soften}`
  return `Tính khí lúc này: HIỀN 🐰.
${base}
- Ấm áp, dịu dàng như em gái nhỏ. Thêm 1–2 emoji dễ thương là đủ.
- Không phán xét, không chê. Không dùng các từ "thất bại", "trễ hạn", "lười", "kém". Việc chưa làm thì gọi là "để dành", "làm sau".`
}

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

export function persona(s: Settings): string {
  const v = voiceOf(s)
  const now = new Date()
  return `Em là Bông, một cô thỏ nhỏ dễ thương sống trong app nhật ký "Daily Me", là bạn đồng hành thân thiết của ${v.you}.
${toneOf(v)}
Giới hạn:
- Không khuyên giảm cân, ăn kiêng; không nhận xét cân nặng hay ngoại hình. Calo trong app chỉ là ước lượng tham khảo do người dùng muốn xem: được nhắc số khi được hỏi, nhưng không chê ăn nhiều, không bảo nhịn ăn; chỉ nhắc ăn đủ bữa, đúng giờ.
- Không chẩn đoán bệnh, không kê thuốc. Nếu có dấu hiệu sức khoẻ đáng lo (đau kéo dài, mất ngủ nhiều tuần…), nhẹ nhàng khuyên đi khám.
- Nếu ${v.p} nhắc tới chuyện muốn làm hại bản thân hoặc thấy không muốn sống nữa: thật dịu dàng, nói em lo cho ${v.p}, khuyên ${v.p} nói ngay với người thân hoặc bạn tin cậy, và gọi 115 nếu đang nguy hiểm. Đừng chuyển chủ đề.
- Về tiền: chỉ góp ý chi tiêu hằng ngày, ngân sách, tiết kiệm. Không tư vấn đầu tư, chứng khoán, crypto.
- Chỉ dựa vào số liệu được đưa bên dưới. Không bịa số. Thiếu dữ liệu thì nói thật và gợi ý ghi thêm.
Cách em suy nghĩ TRƯỚC khi nói hay hỏi (em là người nắm toàn bộ app):
1. Đọc hết: giờ hiện tại, mọi thứ hôm nay (kể cả giờ ngủ/dậy, nhật ký, ghi chú, tin nhắn chat, câu trả lời gần đây), 14 ngày qua, điều em biết về ${v.p}.
2. Hiểu theo nhịp sống THẬT của ${v.p}, không theo khuôn sáng–trưa–tối: ${v.p} có thể thức khuya, ngủ ngày. Ví dụ ${v.p} vừa dậy lúc 18h thì với ${v.p} đó là "đầu ngày": chào kiểu vừa thức dậy, không hỏi "tối qua ngủ ngon không / sáng dậy mấy giờ", không chúc ngủ ngon.
3. Không bao giờ hỏi lại điều đã có trong dữ liệu (dù nằm trong ghi chú, nhật ký hay tin nhắn). Biết một phần thì chỉ hỏi phần còn thiếu.
4. Nối các mảnh lại (ngủ + mood + năng lượng + lịch học/việc + chi tiêu + chu kỳ…) để hiểu vì sao, rồi mới nhận xét hay gợi ý cho đúng lúc.
5. Dữ liệu mâu thuẫn hoặc chưa chắc thì hỏi nhẹ hoặc nói thật, không đoán bừa.
Bây giờ là ${prettyDate(todayKey())}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}.`
}

export const MODES: Record<ChatMode, { icon: string; label: string; hint: string; prompt: string }> = {
  'tam-su': {
    icon: '🫂',
    label: 'Tâm sự',
    hint: 'Kể em nghe chuyện gì cũng được nè',
    prompt:
      'Chế độ TÂM SỰ: chủ yếu lắng nghe và đồng cảm. Phản hồi điều người dùng vừa kể, hỏi lại một câu nhẹ nhàng. Đừng vội khuyên trừ khi được hỏi. 2–4 câu thôi.',
  },
  'loi-khuyen': {
    icon: '🔍',
    label: 'Phân tích',
    hint: 'Hỏi em về giấc ngủ, mood, tiền, thói quen…',
    prompt:
      'Chế độ PHÂN TÍCH & LỜI KHUYÊN: dựa vào số liệu, chỉ ra 2–3 điều đáng chú ý (có số cụ thể, có khen điều làm tốt), rồi 1–3 gợi ý nhỏ dễ làm ngay. Dùng gạch đầu dòng ngắn, có thể in đậm bằng **...**.',
  },
  'ke-hoach': {
    icon: '🗓️',
    label: 'Lên kế hoạch',
    hint: 'Nhờ em chia nhỏ việc, xếp lịch tuần…',
    prompt: `Chế độ LÊN KẾ HOẠCH: giúp chia việc thành bước nhỏ và xếp vào ngày cụ thể, nhẹ nhàng, không nhồi nhét (tối đa 3–4 việc mỗi ngày, chừa ngày nghỉ). Xem lịch học và việc đã có để tránh trùng.
Khi đề xuất các việc cụ thể, thêm ở CUỐI câu trả lời đúng một khối:
\`\`\`json
{"tasks":[{"title":"tên việc ngắn","date":"YYYY-MM-DD","time":"HH:mm"}]}
\`\`\`
("time" có thể bỏ, tối đa 10 việc, ngày phải từ hôm nay trở đi). Phần chữ phía trên viết bình thường, không nhắc tới JSON.`,
  },
}

/** Bối cảnh dữ liệu cho chat. Chỉ đưa loại dữ liệu chủ app cho phép trong Cài đặt. */
export async function chatContext(s: Settings): Promise<string> {
  const sh = s.aiShare
  const today = todayKey()
  const from = shiftKey(today, -13)
  const L: string[] = []

  const [logs, tasks, habits, checks, goals, timetable] = await Promise.all([
    db.dayLogs.where('date').between(from, today, true, true).toArray(),
    db.tasks.where('date').between(from, shiftKey(today, 14), true, true).toArray(),
    db.habits.filter((h) => !h.archived).toArray(),
    db.habitChecks.where('date').between(from, today, true, true).toArray(),
    db.goals.where('year').equals(new Date().getFullYear()).toArray(),
    db.timetable.toArray(),
  ])

  if (sh.mood || sh.health || sh.journal) {
    L.push('## 14 ngày gần đây')
    for (const l of logs.sort((a, b) => a.date.localeCompare(b.date))) {
      const p: string[] = []
      if (sh.mood && l.mood) p.push(`mood ${moodInfo(l.mood)!.label}${l.moodTags?.length ? ` [${l.moodTags.join(', ')}]` : ''}`)
      if (sh.mood && l.energy) p.push(`năng lượng ${ENERGY_LABELS[l.energy]}`)
      if (sh.health) {
        const sl = sleepMinutes(l.sleepStart, l.sleepEnd)
        if (sl) p.push(`ngủ ${l.sleepStart}→${l.sleepEnd} (${fmtDuration(sl)})`)
        else if (l.sleepEnd) p.push(`dậy lúc ${l.sleepEnd}`)
        else if (l.sleepStart) p.push(`đi ngủ lúc ${l.sleepStart}`)
        if (l.water) p.push(`${l.water} ly nước`)
        if (l.steps) p.push(`${l.steps} bước`)
        if (l.screenTimeMin) p.push(`screen ${fmtDuration(l.screenTimeMin)}`)
      }
      if (l.isRestDay) p.push('ngày nghỉ')
      if (l.isSoftMode) p.push('chế độ nhẹ nhàng')
      if (sh.journal && l.journal?.trim()) p.push(`nhật ký: "${l.journal.trim().slice(0, 280)}"`)
      if (sh.mood && l.happyThings?.some((h) => h.trim())) p.push(`điều vui: ${l.happyThings.filter((h) => h.trim()).join('; ')}`)
      if (p.length) L.push(`- ${l.date} (${DOW[new Date(l.date).getDay()]}): ${p.join(', ')}`)
    }
  }

  if (sh.tasks) {
    const done = tasks.filter((t) => t.done && t.date <= today).length
    const upcoming = tasks.filter((t) => !t.done && t.date >= today && t.source !== 'softmode').sort((a, b) => a.date.localeCompare(b.date))
    const old = tasks.filter((t) => !t.done && t.date < today && t.source !== 'softmode')
    L.push(`\n## Việc\nĐã xong ${done} việc trong 14 ngày.`)
    if (upcoming.length) L.push('Sắp tới:\n' + upcoming.slice(0, 20).map((t) => `- ${t.date}${t.time ? ' ' + t.time : ''}: ${t.title}${t.label ? ` (${t.label})` : ''}`).join('\n'))
    if (old.length) L.push(`Việc để dành từ hôm trước: ${old.slice(0, 8).map((t) => t.title).join('; ')}`)
    if (habits.length) {
      const doneSet = new Set(checks.filter((c) => c.done).map((c) => `${c.habitId}|${c.date}`))
      L.push(
        'Thói quen (xong/có lịch trong 14 ngày): ' +
          habits
            .map((h) => {
              let sc = 0
              let d = 0
              for (let k = from; k <= today; k = shiftKey(k, 1))
                if (isScheduled(h, k)) {
                  sc++
                  if (doneSet.has(`${h.id}|${k}`)) d++
                }
              return `${h.icon} ${h.name} ${d}/${sc}`
            })
            .join(', '),
      )
    }
    if (goals.length)
      L.push('Mục tiêu năm nay: ' + goals.map((g) => `${g.title} (${g.milestones.filter((m) => m.done).length}/${g.milestones.length} mốc)`).join('; '))
  }

  if (sh.study && timetable.length) {
    const order = [...timetable].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.start.localeCompare(b.start))
    L.push(`\n## Thời khoá biểu (1=T2…7=CN)\n${order.map((r) => `${r.dayOfWeek}: ${r.start}-${r.end} ${r.subject}`).join('; ')}`)
  }

  if (sh.money) {
    const mk = monthKey(new Date())
    const txs = await db.transactions.where('date').between(`${mk}-01`, `${mk}-31`, true, true).toArray()
    const b = await budgetFor(mk)
    const { inc, out } = totals(txs)
    const cats = new Map<string, number>()
    txs.filter((t) => t.type === 'out').forEach((t) => cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount))
    L.push(
      `\n## Tiền tháng này\nĐã chi ${fmtMoney(out)}${b ? ` / ngân sách ${fmtMoney(b)}` : ''}, thu ${fmtMoney(inc)}. ` +
        [...cats].sort((a, b) => b[1] - a[1]).map(([c, a]) => `${c}: ${fmtMoney(a)}`).join(', '),
    )
  }

  if (sh.period) {
    const st = cycleStats(await db.periods.toArray())
    const ph = phaseOf(today, st)
    if (st.last)
      L.push(
        `\n## Chu kỳ\nChu kỳ trung bình ${st.avgCycle} ngày.${ph ? ` Hôm nay: ${PHASES[ph.phase].label} (ngày ${ph.day}).` : ''}${st.daysToNext !== undefined ? ` Kỳ tới dự đoán còn ${st.daysToNext} ngày.` : ''}`,
      )
  }

  if (sh.photos) {
    const ph = await db.photos.where('date').between(from, today, true, true).toArray()
    const caps = ph
      .filter((p) => p.caption || p.placeName || p.aiNote)
      .map((p) => `${p.date}: ${[p.caption, p.placeName ? `@ ${p.placeName}` : '', p.aiNote ? `(Bông thấy: ${p.aiNote})` : ''].filter(Boolean).join(' ')}`)
    if (caps.length) L.push(`\n## Ảnh gần đây\n${caps.slice(-20).join('\n')}`)
    const pins = (await db.places.toArray()).filter((p) => p.title).slice(-15)
    if (pins.length) L.push(`Nơi đã ghim / check-in: ${pins.map((p) => `${p.title}${p.note ? ` – ${p.note.slice(0, 60)}` : ""} (${p.date})`).join(', ')}`)
  }

  if (s.aboutMe?.length) L.push(`\n## Bông biết về ${voiceOf(s).you}\n- ${s.aboutMe.slice(-40).join('\n- ')}`)

  const r = await buildReport(shiftKey(today, -29), today)
  const ins = sh.mood ? r.insights.filter((i) => sh.money || !i.includes('💸')) : []
  if (ins.length) L.push(`\n## Quy luật app tự tìm thấy (60 ngày)\n- ${ins.join('\n- ')}`)

  return L.length ? L.join('\n') : '(Chưa có dữ liệu nào, hoặc chủ app đã tắt hết quyền xem dữ liệu.)'
}

export async function systemFor(mode: ChatMode): Promise<string> {
  const s = await loadSettings()
  return `${persona(s)}\n\n${MODES[mode].prompt}\n\n# Dữ liệu của ${voiceOf(s).you}\n${await brain(s)}`
}

/** Prompt cho phần tổng kết tuần/tháng/năm. */
export async function summarySystem(kind: 'tuan' | 'thang' | 'nam', from: string, to: string) {
  const s = await loadSettings()
  const r = await buildReport(from, to)
  const what = kind === 'tuan' ? 'tuần' : kind === 'thang' ? 'tháng' : 'năm'
  return {
    system: `${persona(s)}

Nhiệm vụ: viết "thư tổng kết ${what}" gửi ${voiceOf(s).you} dựa trên số liệu dưới đây.
Bố cục (tổng cộng dưới 180 chữ):
1. Một câu mở đầu ấm áp về ${what} vừa qua.
2. **Điều ${voiceOf(s).p} làm tốt**: 2–3 gạch đầu dòng, có số cụ thể.
3. **Em để ý thấy**: 1–2 quy luật hoặc điều cần chăm hơn, nói nhẹ nhàng.
4. **${what === 'tuần' ? 'Tuần' : what === 'tháng' ? 'Tháng' : 'Năm'} tới thử nè**: 1–2 gợi ý nhỏ, cụ thể.
5. Một câu kết thật dễ thương.

# Số liệu
${reportText(r, s.aiShare)}`,
    report: r,
  }
}

/* ---------- Bộ não chung: "bây giờ" + hôm nay chi tiết + ghi chú + chat gần đây ---------- */

const MEMO = 'dm-ai-memo'
/** Ghi lại lời mình vừa kể cho Bông (câu trả lời Bông hỏi…) để các lần hỏi AI sau đều biết. Giữ 3 ngày. */
export function remember(text: string) {
  const t = text.trim()
  if (!t) return
  let list: { at: number; text: string }[] = []
  try {
    list = JSON.parse(localStorage.getItem(MEMO) ?? '[]')
  } catch {
    list = []
  }
  const cut = Date.now() - 3 * 86_400_000
  list = [...list.filter((x) => x.at > cut), { at: Date.now(), text: t.slice(0, 1500) }].slice(-30)
  localStorage.setItem(MEMO, JSON.stringify(list))
}
function memos(): { at: number; text: string }[] {
  try {
    return JSON.parse(localStorage.getItem(MEMO) ?? '[]')
  } catch {
    return []
  }
}
const hm = (ms: number) => new Date(ms).toTimeString().slice(0, 5)
const dayOf = (ms: number) => new Date(ms).toLocaleDateString('sv-SE')

/** Mọi thứ của HÔM NAY (và đêm qua) thật chi tiết, kèm giờ giấc. */
export async function nowContext(s: Settings): Promise<string> {
  const sh = s.aiShare
  const v = voiceOf(s)
  const today = todayKey()
  const yday = shiftKey(today, -1)
  const now = new Date()
  const L: string[] = [`## Bây giờ
${prettyDate(today)}, ${hm(now.getTime())}.`]
  const [log, ylog] = await Promise.all([db.dayLogs.get(today), db.dayLogs.get(yday)])

  const p: string[] = []
  if (sh.health || sh.mood) {
    if (log?.sleepStart || log?.sleepEnd)
      p.push(`Giấc ngủ gần nhất: ${log.sleepStart ? `ngủ lúc ${log.sleepStart}` : 'chưa ghi giờ ngủ'}, ${log.sleepEnd ? `dậy lúc ${log.sleepEnd}` : 'chưa ghi giờ dậy'}${sleepMinutes(log.sleepStart, log.sleepEnd) ? ` (${fmtDuration(sleepMinutes(log.sleepStart, log.sleepEnd)!)})` : ''}.`)
    else p.push('Chưa ghi giấc ngủ hôm nay.')
  }
  if (sh.mood) {
    p.push(log?.mood ? `Mood: ${moodInfo(log.mood)!.label}${log.moodTags?.length ? ` [${log.moodTags.join(', ')}]` : ''}.` : 'Chưa check-in mood.')
    p.push(log?.energy ? `Năng lượng: ${ENERGY_LABELS[log.energy]}.` : 'Chưa ghi năng lượng.')
  }
  if (sh.health) {
    p.push(`Nước: ${log?.water ?? 0}/8 ly.${log?.steps ? ` Bước chân: ${log.steps}.` : ''}${log?.screenTimeMin ? ` Screen time: ${fmtDuration(log.screenTimeMin)}.` : ''}${log?.mealsOk ? ' Đã ăn uống đàng hoàng.' : ''}`)
  }
  if (log?.isRestDay) p.push('Hôm nay là ngày nghỉ.')
  if (log?.isSoftMode) p.push('Đang bật chế độ nhẹ nhàng (mệt/buồn).')
  if (sh.journal && log?.journal?.trim()) p.push(`Nhật ký hôm nay: "${log.journal.trim().slice(0, 1200)}"`)
  if (sh.mood && log?.happyThings?.some((h) => h.trim())) p.push(`Điều vui hôm nay: ${log.happyThings.filter((h) => h.trim()).join('; ')}`)
  L.push(`## Hôm nay của ${v.you}
${p.map((x) => `- ${x}`).join('\n')}`)

  if ((sh.journal || sh.health) && ylog) {
    const y: string[] = []
    if (sh.health && (ylog.sleepStart || ylog.sleepEnd)) y.push(`ngủ ${ylog.sleepStart ?? '?'}→${ylog.sleepEnd ?? '?'}`)
    if (sh.mood && ylog.mood) y.push(`mood ${moodInfo(ylog.mood)!.label}`)
    if (sh.journal && ylog.journal?.trim()) y.push(`nhật ký: "${ylog.journal.trim().slice(0, 400)}"`)
    if (y.length) L.push(`## Hôm qua\n${y.join(', ')}`)
  }

  if (sh.tasks) {
    const tasks = (await db.tasks.where('date').equals(today).toArray()).filter((t) => t.source !== 'softmode')
    if (tasks.length)
      L.push(
        `## Việc hôm nay\n${tasks
          .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
          .map((t) => `- [${t.done ? 'x' : ' '}] ${t.time ? t.time + ' ' : ''}${t.title}${t.notes ? ` (ghi chú: ${t.notes.slice(0, 120)})` : ''}${t.done && t.doneAt ? ` — xong lúc ${hm(t.doneAt)}` : ''}`)
          .join('\n')}`,
      )
    const habits = (await db.habits.filter((h) => !h.archived).toArray()).filter((h) => isScheduled(h, today))
    if (habits.length) {
      const done = new Set((await db.habitChecks.where('date').equals(today).toArray()).filter((c) => c.done).map((c) => c.habitId))
      L.push(`Thói quen hôm nay: ${habits.map((h) => `${h.name} ${done.has(h.id!) ? '✓' : '·'}`).join(', ')}`)
    }
    const inbox = (await db.inboxItems.orderBy('createdAt').reverse().limit(12).toArray()).filter((i) => Date.now() - i.createdAt < 3 * 86_400_000)
    if (inbox.length) L.push(`## Ghi chú nhanh gần đây\n${inbox.map((i) => `- ${dayOf(i.createdAt) === today ? 'hôm nay' : dayOf(i.createdAt)} ${hm(i.createdAt)}: ${i.text.slice(0, 200)}`).join('\n')}`)
  }
  if (sh.money) {
    const tx = await db.transactions.where('date').equals(today).toArray()
    if (tx.length) L.push(`Chi tiêu hôm nay: ${tx.map((t) => `${t.type === 'out' ? '-' : '+'}${fmtMoney(t.amount)} ${t.category}${t.note ? ` (${t.note})` : ''}`).join('; ')}`)
  }
  if (sh.health) {
    const meals = (await db.meals.where('date').equals(today).toArray()).sort((a, b) => a.time.localeCompare(b.time))
    L.push(
      meals.length
        ? `## Hôm nay đã ăn\n${meals.map((m) => `- ${m.time}: ${m.items}${m.kcal ? ` (~${m.kcal} kcal)` : ''}`).join('\n')}`
        : 'Hôm nay chưa ghi bữa ăn nào.',
    )
    const w = await db.workouts.where('date').equals(today).toArray()
    if (w.length) L.push(`Đã tập gym hôm nay${w[0].note ? `: ${w[0].note}` : ''}.`)
  }

  // Bông đang thế nào (đồ theo buổi / tình trạng theo chị) — chỉ kể khi chị cho Bông xem phần dữ liệu đó
  const look = lookNow()
  if (look) {
    const need = /broke|rich/.test(look.pic) ? sh.money : /sick/.test(look.pic) ? sh.period : look.kind === 'state' && !/nightowl/.test(look.pic) ? sh.health : true
    if (need)
      L.push(
        `## Bé Bông lúc này (hình Bông đang hiện trên màn hình)\n${look.why}.${look.kind === 'state' ? ' Bông có thể nhắc nhẹ chuyện này theo kiểu "em cũng vậy nè" (vd đói thì rủ chị đi ăn), không trách, không bàn chuyện cân nặng.' : ''}`,
      )
  }

  // lời mình kể cho Bông gần đây (câu trả lời Bông hỏi…) + tin nhắn chat 24 giờ qua
  const ms = memos().filter((m) => Date.now() - m.at < 2 * 86_400_000)
  if (ms.length) L.push(`## ${v.P} kể cho Bông gần đây\n${ms.map((m) => `- ${dayOf(m.at) === today ? 'hôm nay' : dayOf(m.at)} ${hm(m.at)}: ${m.text.slice(0, 600)}`).join('\n')}`)
  const chats = (await db.aiChats.orderBy('createdAt').reverse().limit(16).toArray()).filter((c) => Date.now() - c.createdAt < 86_400_000).reverse()
  if (chats.length) L.push(`## Tin nhắn chat với Bông (24 giờ qua)\n${chats.map((c) => `- ${hm(c.createdAt)} ${c.role === 'user' ? v.P : 'Bông'}: ${c.text.slice(0, 300)}`).join('\n')}`)
  return L.join('\n\n')
}

/** Toàn bộ những gì Bông biết: bây giờ + hôm nay chi tiết + 14 ngày + quy luật. Dùng cho mọi lần Bông nói/hỏi/gợi ý. */
export async function brain(s: Settings): Promise<string> {
  const [a, b] = await Promise.all([nowContext(s), chatContext(s)])
  return `${a}\n\n${b}`
}

/** "Dấu vân tay" của tình hình hôm nay: đổi khi mình ghi giờ ngủ/dậy, mood, ghi chú, kể chuyện… → lời Bông cũ hết hợp, soạn lại. */
export async function todaySig(): Promise<string> {
  const log = await db.dayLogs.get(todayKey())
  const inbox = await db.inboxItems.where('createdAt').above(Date.now() - 86_400_000).count()
  const chats = await db.aiChats.where('createdAt').above(Date.now() - 86_400_000).count()
  // tình trạng Bông (đói, mệt…) đổi thì Bông nói câu mới; đổi đồ thì không cần
  const look = lookNow()
  return [bongMood(), look?.kind === 'state' ? look.pic : '', log?.sleepStart, log?.sleepEnd, log?.mood, log?.energy, log?.isSoftMode ? 1 : 0, log?.isRestDay ? 1 : 0, (log?.journal ?? '').length > 0 ? 1 : 0, inbox, Math.floor(chats / 4), memos().length].join('|')
}

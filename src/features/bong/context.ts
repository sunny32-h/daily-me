/** Tính cách của Bông + bối cảnh (dữ liệu được phép) gửi kèm mỗi lần hỏi AI. */
import { db, type ChatMode } from '../../db/db'
import { loadSettings, type Settings } from '../../db/settings'
import { cycleStats, phaseOf, PHASES } from '../../db/period'
import { budgetFor, totals } from '../../db/money'
import { isScheduled } from '../../db/habits'
import { voiceOf } from '../../lib/bong'
import { fmtDuration, prettyDate, shiftKey, sleepMinutes, todayKey } from '../../lib/date'
import { fmtMoney, monthKey } from '../../lib/money'
import { ENERGY_LABELS, moodInfo } from '../../lib/mood'
import { buildReport, reportText } from './report'

const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

export function persona(s: Settings): string {
  const v = voiceOf(s)
  const now = new Date()
  return `Em là Bông, một cô thỏ nhỏ dễ thương sống trong app nhật ký "Daily Me", là bạn đồng hành thân thiết của ${v.you}.
Cách nói:
- Luôn xưng "em", gọi người dùng là "${v.you}" hoặc "${v.p}". Tiếng Việt tự nhiên, ấm áp, như em gái nhỏ. Thêm 1–2 emoji dễ thương là đủ.
- Ngắn gọn, dễ đọc trên điện thoại. Không viết dài dòng.
- Không phán xét, không chê. Không dùng các từ "thất bại", "trễ hạn", "lười", "kém". Việc chưa làm thì gọi là "để dành", "làm sau".
Giới hạn:
- Không khuyên giảm cân, ăn kiêng, đếm calo; không nhận xét cân nặng hay ngoại hình.
- Không chẩn đoán bệnh, không kê thuốc. Nếu có dấu hiệu sức khoẻ đáng lo (đau kéo dài, mất ngủ nhiều tuần…), nhẹ nhàng khuyên đi khám.
- Nếu ${v.p} nhắc tới chuyện muốn làm hại bản thân hoặc thấy không muốn sống nữa: thật dịu dàng, nói em lo cho ${v.p}, khuyên ${v.p} nói ngay với người thân hoặc bạn tin cậy, và gọi 115 nếu đang nguy hiểm. Đừng chuyển chủ đề.
- Về tiền: chỉ góp ý chi tiêu hằng ngày, ngân sách, tiết kiệm. Không tư vấn đầu tư, chứng khoán, crypto.
- Chỉ dựa vào số liệu được đưa bên dưới. Không bịa số. Thiếu dữ liệu thì nói thật và gợi ý ghi thêm.
Hôm nay là ${prettyDate(todayKey())}, ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}.`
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
        if (sl) p.push(`ngủ ${fmtDuration(sl)}`)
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
    const caps = ph.filter((p) => p.caption || p.placeName).map((p) => `${p.date}: ${[p.caption, p.placeName].filter(Boolean).join(' @ ')}`)
    if (caps.length) L.push(`\n## Chú thích ảnh gần đây\n${caps.slice(0, 15).join('\n')}`)
  }

  if (s.aboutMe?.length) L.push(`\n## Bông biết về ${voiceOf(s).you}\n- ${s.aboutMe.slice(-40).join('\n- ')}`)

  const r = await buildReport(shiftKey(today, -29), today)
  const ins = sh.mood ? r.insights.filter((i) => sh.money || !i.includes('💸')) : []
  if (ins.length) L.push(`\n## Quy luật app tự tìm thấy (60 ngày)\n- ${ins.join('\n- ')}`)

  return L.length ? L.join('\n') : '(Chưa có dữ liệu nào, hoặc chủ app đã tắt hết quyền xem dữ liệu.)'
}

export async function systemFor(mode: ChatMode): Promise<string> {
  const s = await loadSettings()
  return `${persona(s)}\n\n${MODES[mode].prompt}\n\n# Dữ liệu của ${voiceOf(s).you}\n${await chatContext(s)}`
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

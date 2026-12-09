/** Bông AI nói gì khi mở từng trang: dữ liệu của trang đó + nhiệm vụ ngắn. */
import { db } from '../../db/db'
import type { AiShare, Settings } from '../../db/settings'
import { cycleStats, moodByPhase, phaseOf, PHASES } from '../../db/period'
import { budgetFor, dueDate, totals } from '../../db/money'
import { habitStreak, isScheduled } from '../../db/habits'
import { fmtDuration, shiftKey, sleepMinutes, todayKey } from '../../lib/date'
import { fmtMoney, monthKey } from '../../lib/money'
import { moodInfo } from '../../lib/mood'
import { brain } from './context'
import { gpa } from '../study/StudyTab'

export type PageKey = 'today' | 'money' | 'health' | 'period' | 'habits' | 'study' | 'gym' | 'week'

interface PageDef {
  share: (keyof AiShare)[]
  task: string
  data: (s: Settings) => Promise<string>
}

const DOWN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

export const PAGES: Record<PageKey, PageDef> = {
  today: {
    share: [],
    task: 'Đây là lời Bông nói ở màn Hôm nay, ngay dưới câu chào. Đọc hết dữ liệu (giờ ngủ/dậy thật, hôm qua, hôm nay, ghi chú, tin nhắn, việc hôm nay, chu kỳ nếu có, quy luật) rồi nói 2–3 câu đúng lúc này theo nhịp của người dùng (vừa dậy thì chào đầu ngày dù đồng hồ là chiều/tối): một nhận xét cụ thể về mấy ngày gần đây + một gợi ý nhỏ cho hôm nay. Nếu gần đây mệt/buồn thì dịu dàng, gợi ý làm ít thôi.',
    data: async (s) => {
      const today = todayKey()
      const tasks = (await db.tasks.where('date').equals(today).toArray()).filter((t) => t.source !== 'softmode')
      const lines = [await brain(s)]
      if (s.aiShare.tasks && !tasks.length) lines.push('\n## Việc hôm nay\n(chưa có)')
      const people = await db.people.toArray()
      const soon = people.filter((p) => p.birthday && within(p.birthday, 3)).map((p) => p.name)
      if (soon.length) lines.push(`Sinh nhật sắp tới (≤3 ngày): ${soon.join(', ')}`)
      return lines.join('\n')
    },
  },
  money: {
    share: ['money'],
    task: 'Đây là lời Bông nói ở đầu trang Tiền. 2–3 câu: nhận xét chi tiêu tháng này so với ngân sách và số ngày còn lại (tính được bao nhiêu/ngày nếu có ngân sách), nhắc khoản cố định sắp tới nếu có, một gợi ý nhỏ thực tế. Không phán xét, không tư vấn đầu tư.',
    data: async () => {
      const now = new Date()
      const mk = monthKey(now)
      const txs = await db.transactions.where('date').between(`${mk}-01`, `${mk}-31`, true, true).toArray()
      const b = await budgetFor(mk)
      const { inc, out } = totals(txs)
      const cats = new Map<string, number>()
      txs.filter((t) => t.type === 'out').forEach((t) => cats.set(t.category, (cats.get(t.category) ?? 0) + t.amount))
      const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1
      const last7 = await db.transactions.where('date').between(shiftKey(todayKey(), -6), todayKey(), true, true).toArray()
      const bills = (await db.fixedBills.toArray()).filter((x) => x.lastPaidMonth !== mk)
      const savings = await db.savingsGoals.toArray()
      const lowMood = txs.filter((t) => t.type === 'out' && t.moodAtTime && t.moodAtTime <= 2)
      return [
        `Tháng ${now.getMonth() + 1}: đã chi ${fmtMoney(out)}${b ? ` / ngân sách ${fmtMoney(b)}` : ' (chưa đặt ngân sách)'}, thu ${fmtMoney(inc)}. Còn ${daysLeft} ngày trong tháng.`,
        `Theo nhóm: ${[...cats].sort((a, b) => b[1] - a[1]).map(([c, a]) => `${c} ${fmtMoney(a)}`).join(', ') || '(chưa có)'}`,
        `7 ngày qua chi ${fmtMoney(totals(last7).out)}.`,
        lowMood.length ? `Chi lúc mood buồn: ${lowMood.length} khoản, tổng ${fmtMoney(lowMood.reduce((a, t) => a + t.amount, 0))}.` : '',
        bills.length ? `Khoản cố định chưa trả: ${bills.map((x) => `${x.name} ${fmtMoney(x.amount)} hạn ${dueDate(x)}`).join('; ')}` : '',
        savings.length ? `Heo đất: ${savings.map((g) => `${g.name} ${fmtMoney(g.saved)}/${fmtMoney(g.target)}`).join('; ')}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    },
  },
  health: {
    share: ['health'],
    task: 'Đây là lời Bông nói ở đầu trang Sức khoẻ. 2–3 câu: nhận xét xu hướng ngủ/nước/bước chân/screen time 14 ngày (có số), khen điều tốt, một gợi ý nhỏ. Không chẩn đoán, không nói về cân nặng.',
    data: async (s) => {
      const from = shiftKey(todayKey(), -13)
      const logs = (await db.dayLogs.where('date').between(from, todayKey(), true, true).toArray()).sort((a, b) => a.date.localeCompare(b.date))
      const gym = await db.workouts.where('date').between(from, todayKey(), true, true).count()
      return (
        logs
          .map((l) => {
            const sl = sleepMinutes(l.sleepStart, l.sleepEnd)
            const p = [
              sl ? `ngủ ${fmtDuration(sl)}${l.sleepStart ? ` (từ ${l.sleepStart})` : ''}` : '',
              l.water ? `${l.water} ly nước` : '',
              l.steps ? `${l.steps} bước` : '',
              l.screenTimeMin ? `screen ${fmtDuration(l.screenTimeMin)}` : '',
              s.aiShare.mood && l.mood ? `mood ${moodInfo(l.mood)!.label}` : '',
            ].filter(Boolean)
            return p.length ? `- ${l.date} (${DOWN[new Date(l.date).getDay()]}): ${p.join(', ')}` : ''
          })
          .filter(Boolean)
          .join('\n') + `\nBuổi gym trong 14 ngày: ${gym}. Mục tiêu screen time: ${s.screenGoalMin ? fmtDuration(s.screenGoalMin) : 'chưa đặt'}.`
      )
    },
  },
  period: {
    share: ['period'],
    task: 'Đây là lời Bông nói ở đầu trang Kinh nguyệt. 2–3 câu: nói hôm nay ở giai đoạn nào và điều thường gặp ở giai đoạn đó, gợi ý chăm sóc nhẹ nhàng (ấm bụng, ngủ, nước…), nếu có dữ liệu mood theo giai đoạn thì nhắc. Đây chỉ là dự đoán, không phải lời khuyên y tế; chu kỳ bất thường kéo dài thì nhẹ nhàng gợi ý đi khám.',
    data: async (s) => {
      const periods = await db.periods.toArray()
      const st = cycleStats(periods)
      if (!st.last) return '(Chưa ghi kỳ nào.)'
      const ph = phaseOf(todayKey(), st)
      const recent = st.last.symptoms?.slice(-5).map((x) => `${x.date}: ${x.items.join(', ')}`) ?? []
      const lines = [
        `Chu kỳ trung bình ${st.avgCycle} ngày, kỳ dài ${st.avgLen} ngày${st.enoughData ? '' : ' (chưa đủ dữ liệu, đang dùng mặc định)'}.`,
        `Kỳ gần nhất bắt đầu ${st.last.startDate}${st.last.endDate ? `, kết thúc ${st.last.endDate}` : ''}.`,
        ph ? `Hôm nay: ${PHASES[ph.phase].label}, ngày ${ph.day} của chu kỳ.` : '',
        st.daysToNext !== undefined ? (st.daysToNext >= 0 ? `Kỳ tới dự đoán còn ${st.daysToNext} ngày.` : `Kỳ đến muộn ${-st.daysToNext} ngày so với dự đoán.`) : '',
        recent.length ? `Triệu chứng gần đây: ${recent.join('; ')}` : '',
      ]
      if (s.aiShare.mood) {
        const mp = moodByPhase(await db.dayLogs.toArray(), st).filter((x) => x.avg !== null && x.n >= 2)
        if (mp.length) lines.push(`Mood trung bình theo giai đoạn: ${mp.map((x) => `${PHASES[x.phase].label} ${x.avg!.toFixed(1)}/5`).join(', ')}`)
      }
      return lines.filter(Boolean).join('\n')
    },
  },
  habits: {
    share: ['tasks'],
    task: 'Đây là lời Bông nói ở đầu tab Thói quen. 2 câu: khen thói quen giữ tốt nhất (có số chuỗi/tỉ lệ), nhẹ nhàng gợi ý cách giữ thói quen đang hay bị bỏ (làm nhỏ lại, gắn vào việc có sẵn…). Không trách.',
    data: async () => {
      const today = todayKey()
      const from = shiftKey(today, -13)
      const [habits, checks, logs] = await Promise.all([db.habits.filter((h) => !h.archived).toArray(), db.habitChecks.toArray(), db.dayLogs.toArray()])
      if (!habits.length) return '(Chưa có thói quen nào.)'
      const rest = new Set(logs.filter((l) => l.isRestDay).map((l) => l.date))
      const out: string[] = []
      for (const h of habits) {
        const done = new Set(checks.filter((c) => c.habitId === h.id && c.done).map((c) => c.date))
        let sc = 0
        let d = 0
        for (let k = from; k <= today; k = shiftKey(k, 1))
          if (isScheduled(h, k)) {
            sc++
            if (done.has(k)) d++
          }
        out.push(`- ${h.icon} ${h.name}: chuỗi ${await habitStreak(h, done, rest)} lần, 14 ngày xong ${d}/${sc}${h.reminderTime ? `, nhắc lúc ${h.reminderTime}` : ''}, hôm nay ${isScheduled(h, today) ? (done.has(today) ? 'đã xong' : 'chưa làm') : 'không có lịch'}`)
      }
      return out.join('\n')
    },
  },
  study: {
    share: ['study'],
    task: 'Đây là lời Bông nói ở đầu tab Học tập. 2–3 câu: nhắc lịch học hôm nay/mai, deadline gần nhất, thời gian học tập trung tuần này, một gợi ý chia nhỏ việc học. Không gây áp lực.',
    data: async (s) => {
      const today = todayKey()
      const dow = ((new Date().getDay() + 6) % 7) + 1
      const tt = await db.timetable.toArray()
      const todayRows = tt.filter((r) => r.dayOfWeek === dow).sort((a, b) => a.start.localeCompare(b.start))
      const tomorrowRows = tt.filter((r) => r.dayOfWeek === (dow % 7) + 1).sort((a, b) => a.start.localeCompare(b.start))
      const dl = s.aiShare.tasks
        ? (await db.tasks.where('date').aboveOrEqual(today).filter((t) => t.label === 'Học tập' && !t.done).toArray()).sort((a, b) => a.date.localeCompare(b.date))
        : []
      const sess = await db.studySessions.where('date').between(shiftKey(today, -6), today, true, true).toArray()
      const g = gpa(await db.courses.toArray())
      return [
        `Lịch học hôm nay: ${todayRows.map((r) => `${r.start}-${r.end} ${r.subject}`).join(', ') || 'trống'}`,
        `Ngày mai: ${tomorrowRows.map((r) => `${r.start} ${r.subject}`).join(', ') || 'trống'}`,
        dl.length ? `Deadline sắp tới: ${dl.slice(0, 6).map((t) => `${t.date} ${t.title}`).join('; ')}` : 'Chưa có deadline.',
        `Học tập trung 7 ngày: ${fmtDuration(sess.reduce((a, x) => a + x.minutes, 0))}`,
        g ? `GPA hiện tại ${g.g4.toFixed(2)}/4 (${g.credits} tín chỉ)` : '',
      ]
        .filter(Boolean)
        .join('\n')
    },
  },
  gym: {
    share: ['health'],
    task: 'Đây là lời Bông nói ở đầu trang Gym. 2 câu: nhận xét tần suất tập và tiến bộ (mức tạ/số rep) nếu thấy, cổ vũ, gợi ý nghỉ ngơi hợp lý. Không nói về cân nặng hay giảm cân.',
    data: async () => {
      const w = (await db.workouts.where('date').aboveOrEqual(shiftKey(todayKey(), -29)).toArray()).sort((a, b) => a.date.localeCompare(b.date))
      if (!w.length) return '(30 ngày qua chưa ghi buổi tập nào.)'
      return w.map((x) => `- ${x.date}: ${x.exercises.map((e) => `${e.name} ${e.sets}x${e.reps}${e.weight ? ` ${e.weight}kg` : ''}`).join(', ')}`).join('\n')
    },
  },
  week: {
    share: ['tasks'],
    task: 'Đây là lời Bông nói ở tab "Đã làm được". 2 câu khen cụ thể những việc đã xong gần đây và động viên.',
    data: async () => {
      const ts = (await db.tasks.where('date').between(shiftKey(todayKey(), -6), todayKey(), true, true).toArray()).filter((t) => t.done)
      return ts.length ? `Việc đã xong 7 ngày qua: ${ts.map((t) => t.title).join('; ')}` : '(Tuần này chưa đánh dấu việc nào xong.)'
    },
  },
}

function within(bday: string, days: number) {
  const md = bday.slice(-5)
  for (let i = 0; i <= days; i++) if (shiftKey(todayKey(), i).slice(5) === md) return true
  return false
}

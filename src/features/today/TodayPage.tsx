import { useMemo, useState, type ReactNode } from 'react'
import MusicButton from '../../components/MusicButton'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Settings } from '../../db/settings'
import { addWater, enterSoftMode, leaveSoftMode, updateDay, useDayLog, useStreak, useTasks } from '../../db/days'
import { db } from '../../db/db'
import { bongLine, daySeed, greeting, voiceOf } from '../../lib/bong'
import { fmtDuration, lastYearKey, prettyDate, sleepMinutes, todayKey } from '../../lib/date'
import { ENERGY_LABELS, moodInfo } from '../../lib/mood'
import { MoodFace, Sheet, toast } from '../../components/ui'
import { EnergySheet, MoodSheet, SleepSheet } from './CheckInSheets'
import AddTaskSheet from '../tasks/AddTaskSheet'
import TaskList from './TaskList'
import RandomDateCard from './RandomDateCard'
import StepsInput from '../health/StepsInput'
import PeriodTodayCard from '../period/PeriodTodayCard'
import BillsDueCard from '../money/BillsDueCard'
import { LetterTodayCard } from '../letters/LettersTab'
import { PeopleTodayCard } from '../people/PeoplePage'
import { SummaryTodayCard } from '../bong/SummaryTodayCard'
import NewsTodayCard from '../news/NewsTodayCard'
import AskTodayCard from '../ask/AskTodayCard'
import HolidayBanner from '../holiday/HolidayBanner'
import { countDaysUsed, stageOf } from '../achievements/stats'
import { HabitRow } from '../plan/HabitsTab'
import { isScheduled, useHabitDone, useHabits, useHabitStreaks } from '../../db/habits'
import { IconChevron, IconPlus } from '../../components/icons'
import BongLive from '../bong/BongLive'
import BongPicksCard from './BongPicksCard'
import AlertCard from './AlertCard'
import { CARDS, useHomePlan, type CardId } from './homePlan'
import { useHasKey } from '../../lib/ai'
import { MOOD_INFO, useBongMood } from '../../lib/bongMood'

const CARD_EL: Record<CardId, () => ReactNode> = {
  letter: LetterTodayCard,
  ask: AskTodayCard,
  news: NewsTodayCard,
  people: PeopleTodayCard,
  summary: SummaryTodayCard,
  period: PeriodTodayCard,
  bills: BillsDueCard,
}

type SheetId = null | 'mood' | 'energy' | 'sleep' | 'task' | 'steps' | 'rest'

export default function TodayPage({ settings }: { settings: Settings }) {
  const date = todayKey()
  const day = useDayLog(date)
  const tasks = useTasks(date)
  const streak = useStreak()
  const daysUsed = useLiveQuery(countDaysUsed, [])
  const stage = daysUsed === undefined ? null : stageOf(daysUsed)
  const bm = useBongMood()
  const meals = useLiveQuery(async () => (await db.meals.where('date').equals(date).toArray()).sort((a, b) => a.time.localeCompare(b.time)), [date])
  const [sheet, setSheet] = useState<SheetId>(null)
  const v = voiceOf(settings)
  const aiReady = useHasKey()
  const now = new Date()

  const log = day ?? { date }
  const water = log.water ?? 0
  const allTasks = tasks ?? []
  const done = allTasks.filter((t) => t.done).length
  const journalDone = !!(log.journal?.trim() || log.happyThings?.some((h) => h.trim()))

  // % tiến độ: nước, việc (trừ ngày nghỉ), mood, nhật ký
  const progress = useMemo(() => {
    const parts = [Math.min(water / 8, 1), log.mood ? 1 : 0, journalDone ? 1 : 0]
    if (!log.isRestDay && allTasks.length) parts.push(done / allTasks.length)
    return Math.round((parts.reduce((a, b) => a + b, 0) / parts.length) * 100)
  }, [water, log.mood, log.isRestDay, journalDone, done, allTasks.length])

  const line = bongLine(
    v,
    {
      mood: log.mood,
      energy: log.energy,
      water,
      tasksDone: done,
      tasksLeft: allTasks.length - done,
      isRestDay: log.isRestDay,
      isSoftMode: log.isSoftMode,
      hour: now.getHours(),
    },
    daySeed(date),
    bm.mood,
  )

  const needSoftAsk =
    !log.isRestDay &&
    !log.isSoftMode &&
    !log.softModeAsked &&
    ((log.mood !== undefined && log.mood <= 2) || (log.energy !== undefined && log.energy <= 2))

  const home = useHomePlan(day ?? undefined, aiReady, day !== undefined)
  const cardOrder = [...new Set([...(home.plan?.order ?? []), ...CARDS])]

  const mood = moodInfo(log.mood)
  const sleep = sleepMinutes(log.sleepStart, log.sleepEnd)

  if (day === undefined || tasks === undefined) return null

  return (
    <div className="pop-in">
      {/* Đầu trang */}
      <div className="mb-1 flex items-center justify-between">
        <p className="text-sm font-bold text-ink-soft">{prettyDate(date)}</p>
        <span className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
          {stage && (
            <Link to="/thanh-tich" className="chip !py-1 text-sm" title="Bông lớn lên theo số ngày dùng app">
              {stage.icon} {stage.name}
            </Link>
          )}
          <span className="chip !py-1 text-sm" title="Chuỗi ngày ghi mood">
            🔥 {streak ?? 0} ngày
          </span>
        </span>
      </div>
      <div className="mb-3 flex items-start justify-between gap-2">
        <h1 className="text-[26px] leading-tight font-extrabold">{greeting(v, now, bm.mood)}</h1>
        <span className="mt-0.5 flex shrink-0 items-center gap-1.5">
          {bm.mood !== 'hien' && (
            <button
              className={`grid h-10 w-10 place-items-center rounded-full bg-pink-soft text-xl ${bm.mood === 'gian' ? 'shake' : ''}`}
              onClick={() => toast(`${MOOD_INFO[bm.mood].chip}${bm.why ? `: ${bm.why}` : ''}`)}
              aria-label={MOOD_INFO[bm.mood].chip}
            >
              {MOOD_INFO[bm.mood].emoji}
            </button>
          )}
          <MusicButton />
        </span>
      </div>
      <BongLive page="today" pose={line.pose}>{line.text}</BongLive>
      <AlertCard />
      <BongPicksCard plan={home.plan} loading={home.loading} onRefresh={() => void home.refresh()} you={v.p} />
      <HolidayBanner />

      {/* Hỏi chế độ nhẹ nhàng */}
      {needSoftAsk && (
        <div className="card pop-in mt-4 border-warn! bg-warn-soft! p-4">
          <p className="font-bold">Hôm nay mình làm chế độ nhẹ nhàng nha {v.p}? 🫂</p>
          <p className="mt-1 text-sm text-ink-soft">
            Em dời việc chưa xong sang mai, hôm nay chỉ cần uống nước, tắm, ăn một bữa tử tế và vài món chăm mình thôi.
          </p>
          <div className="mt-3 flex gap-2">
            <button className="btn btn-soft flex-1 !py-2.5" onClick={() => updateDay(date, { softModeAsked: true })}>
              Mình vẫn ổn
            </button>
            <button
              className="btn btn-primary flex-1 !py-2.5"
              onClick={async () => {
                await enterSoftMode(date)
                toast('Hôm nay mình đi chậm thôi nha ♡')
              }}
            >
              Ừa, nhẹ nhàng thôi
            </button>
          </div>
        </div>
      )}

      {/* các thẻ được Bông xếp lại theo mức hợp hôm nay */}
      {cardOrder.map((c) => {
        const C = CARD_EL[c]
        return <C key={c} />
      })}

      {/* Hôm nay của chị */}
      <section className="card mt-4 p-4">
        <div className="flex items-center gap-4">
          <ProgressRing value={progress} />
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-extrabold">Hôm nay của {v.p}</h2>
            <p className="text-sm text-ink-soft">
              {progress >= 100
                ? 'Trọn vẹn luôn! ✨'
                : progress >= 50
                  ? 'Đi được nửa đường rồi nè ♡'
                  : 'Từng bước nhỏ thôi nha'}
            </p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {log.isRestDay && <span className="rounded-full bg-ok-soft px-2.5 py-0.5 text-[13px] font-bold">🌿 Ngày nghỉ</span>}
              {log.isSoftMode && <span className="rounded-full bg-lilac-soft px-2.5 py-0.5 text-[13px] font-bold">🫧 Nhẹ nhàng</span>}
            </div>
          </div>
        </div>
        <ul className="mt-4 grid grid-cols-2 gap-2 text-[15px]">
          <Stat icon="💧" label="Nước" value={`${water}/8 ly`} />
          <Stat
            icon="👣"
            label="Bước chân"
            value={log.steps ? log.steps.toLocaleString('vi-VN') : 'Nhập'}
            onClick={() => setSheet('steps')}
          />
          <Stat icon="✅" label="Việc xong" value={`${done}/${allTasks.length}`} />
          <Stat icon="📔" label="Nhật ký" value={journalDone ? 'Đã viết ♡' : 'Chưa viết'} to={`/nhat-ky/${date}`} />
        </ul>
      </section>

      {/* Check-in nhanh */}
      <section className="mt-4">
        <h2 className="mb-2 px-1 text-lg font-extrabold">Check-in nhanh</h2>
        <div className="grid grid-cols-4 gap-2">
          <CheckBtn label="Mood" sub={mood?.label} onClick={() => setSheet('mood')} filled={!!mood}>
            {log.mood ? <MoodFace mood={log.mood} size={34} /> : <span className="text-[28px]">🌈</span>}
          </CheckBtn>
          <CheckBtn
            label="Năng lượng"
            sub={log.energy ? ENERGY_LABELS[log.energy] : undefined}
            onClick={() => setSheet('energy')}
            filled={!!log.energy}
          >
            <span className="text-[28px]">⚡</span>
          </CheckBtn>
          <CheckBtn
            label="Ngủ"
            sub={sleep ? fmtDuration(sleep).replace(' tiếng', 'h').replace(' phút', "'") : undefined}
            onClick={() => setSheet('sleep')}
            filled={!!sleep}
          >
            <span className="text-[28px]">🌙</span>
          </CheckBtn>
          <CheckBtn
            label="Nước"
            sub={`${water}/8 · +1`}
            filled={water >= 8}
            onClick={async () => {
              const w = await addWater(date)
              toast(w >= 8 ? `Đủ ${w}/8 ly rồi! ${v.P} giỏi quá 💧✨` : `Ực ực! ${w}/8 ly rồi nè 💧`)
            }}
          >
            <span className="text-[28px]">💧</span>
          </CheckBtn>
        </div>
        <WaterCups water={water} onSet={(n) => updateDay(date, { water: n })} />
        <Link to="/an-uong" className="card bounce mt-2 flex items-center gap-3 px-4 py-3">
          <span className="text-2xl">🍽️</span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">Hôm nay ăn gì</span>
            <span className="block truncate text-[13px] text-ink-soft">
              {meals?.length ? `${meals.map((m) => `${m.time} ${m.items}`).join(' · ')}` : 'Chưa ghi bữa nào, ghi giờ ăn + món (có ảnh càng tốt)'}
            </span>
          </span>
          <span className="text-ink-soft">›</span>
        </Link>
      </section>

      {/* Việc hôm nay */}
      <section className="card mt-4 p-4">
        <div className="mb-1 flex items-center justify-between">
          <h2 className="text-lg font-extrabold">Việc hôm nay</h2>
          <button
            className="bounce flex h-9 w-9 items-center justify-center rounded-full bg-pink-soft text-pink"
            aria-label="Thêm việc"
            onClick={() => setSheet('task')}
          >
            <IconPlus width={20} height={20} />
          </button>
        </div>
        {log.isRestDay && allTasks.some((t) => !t.done) && (
          <p className="mb-1 text-sm text-ink-soft">Hôm nay nghỉ nên việc chưa xong không tính đâu nha 🌿</p>
        )}
        <TaskList
          tasks={allTasks}
          empty={
            <p className="py-3 text-[15px] text-ink-soft">
              Chưa có việc nào. Ngày trống cũng dễ thương mà ♡{' '}
              <button className="font-bold text-pink" onClick={() => setSheet('task')}>
                Thêm một việc nhỏ?
              </button>
            </p>
          }
        />
        <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
          <button
            className="chip bounce"
            aria-pressed={!!log.isRestDay}
            onClick={() => (log.isRestDay ? updateDay(date, { isRestDay: false }) : setSheet('rest'))}
          >
            🌿 Ngày nghỉ
          </button>
          <button
            className="chip bounce"
            aria-pressed={!!log.isSoftMode}
            onClick={async () => {
              if (log.isSoftMode) {
                await leaveSoftMode(date)
                toast('Quay lại nhịp thường rồi nè ✨')
              } else {
                await enterSoftMode(date)
                toast('Hôm nay mình đi chậm thôi nha ♡')
              }
            }}
          >
            🫧 Chế độ nhẹ nhàng
          </button>
        </div>
      </section>

      <TodayHabits date={date} />

      <RandomDateCard date={date} chosen={log.randomDate} />

      <OnThisDay date={date} />

      {/* Các bảng */}
      <MoodSheet open={sheet === 'mood'} onClose={() => setSheet(null)} />
      <EnergySheet open={sheet === 'energy'} onClose={() => setSheet(null)} />
      <SleepSheet open={sheet === 'sleep'} onClose={() => setSheet(null)} />
      <AddTaskSheet open={sheet === 'task'} onClose={() => setSheet(null)} />
      <StepsInput open={sheet === 'steps'} onClose={() => setSheet(null)} date={date} current={log.steps} />
      <Sheet open={sheet === 'rest'} onClose={() => setSheet(null)} title="Hôm nay là ngày nghỉ? 🌿">
        <p className="mb-5 text-center text-ink-soft">
          Việc chưa xong hôm nay sẽ không bị tính, và chuỗi 🔥 của {v.p} vẫn giữ nguyên. Nghỉ ngơi cũng là chăm sóc bản thân đó.
        </p>
        <button
          className="btn btn-primary w-full"
          onClick={async () => {
            await updateDay(date, { isRestDay: true })
            setSheet(null)
            toast('Chúc ' + v.p + ' một ngày nghỉ thật êm ♡')
          }}
        >
          Ừa, nghỉ thôi
        </button>
      </Sheet>
    </div>
  )
}

function ProgressRing({ value }: { value: number }) {
  const r = 30
  const c = 2 * Math.PI * r
  return (
    <div className="relative h-[76px] w-[76px] shrink-0">
      <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
        <circle cx={38} cy={38} r={r} fill="none" stroke="var(--pink-soft)" strokeWidth={9} />
        <circle
          cx={38}
          cy={38}
          r={r}
          fill="none"
          stroke="var(--pink)"
          strokeWidth={9}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - value / 100)}
          style={{ transition: 'stroke-dashoffset .6s ease' }}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-lg font-extrabold">{value}%</span>
    </div>
  )
}

function Stat({
  icon,
  label,
  value,
  onClick,
  to,
}: {
  icon: string
  label: string
  value: string
  onClick?: () => void
  to?: string
}) {
  const inner = (
    <>
      <span className="text-xl">{icon}</span>
      <span className="min-w-0">
        <span className="block text-[13px] text-ink-soft">{label}</span>
        <span className="block truncate font-extrabold">{value}</span>
      </span>
    </>
  )
  const cls = 'flex items-center gap-2 rounded-2xl bg-pink-soft/60 px-3 py-2 text-left'
  if (to)
    return (
      <li>
        <Link to={to} className={`${cls} bounce`}>
          {inner}
        </Link>
      </li>
    )
  if (onClick)
    return (
      <li>
        <button className={`${cls} bounce w-full`} onClick={onClick}>
          {inner}
        </button>
      </li>
    )
  return <li className={cls}>{inner}</li>
}

function CheckBtn({
  label,
  sub,
  children,
  onClick,
  filled,
}: {
  label: string
  sub?: string
  children: React.ReactNode
  onClick: () => void
  filled?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`bounce card flex flex-col items-center gap-1 px-1 py-3 ${filled ? 'border-pink!' : ''}`}
    >
      <span className="flex h-9 items-center">{children}</span>
      <span className="text-[13px] font-extrabold">{label}</span>
      <span className="h-4 max-w-full truncate px-1 text-[11.5px] leading-4 text-ink-soft">{sub ?? 'Chạm để ghi'}</span>
    </button>
  )
}

function WaterCups({ water, onSet }: { water: number; onSet: (n: number) => void }) {
  return (
    <div className="mt-2 flex items-center justify-between rounded-2xl px-2 py-1" aria-label={`Đã uống ${water} trên 8 ly`}>
      {Array.from({ length: 8 }).map((_, i) => (
        <button
          key={i}
          aria-label={`${i + 1} ly`}
          onClick={() => onSet(water === i + 1 ? i : i + 1)}
          className={`bounce text-xl transition-opacity ${i < water ? '' : 'opacity-40 grayscale'}`}
        >
          🥛
        </button>
      ))}
    </div>
  )
}

function OnThisDay({ date }: { date: string }) {
  const key = lastYearKey(date)
  const data = useLiveQuery(async () => {
    const [log, photos] = await Promise.all([db.dayLogs.get(key), db.photos.where('date').equals(key).count()])
    return { log, photos }
  }, [key])
  if (!data) return null
  const { log, photos } = data
  const has = log?.journal?.trim() || log?.happyThings?.some((h) => h.trim()) || photos > 0
  if (!has) return null
  return (
    <Link
      to={log?.journal?.trim() || log?.happyThings?.some((h) => h.trim()) ? `/nhat-ky/${key}` : '/ky-niem?tab=anh'}
      className="card bounce mt-4 flex items-center gap-3 p-4"
    >
      <span className="text-3xl">🕰️</span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">Ngày này năm trước</span>
        <span className="line-clamp-2 text-sm text-ink-soft">
          {log?.journal?.trim() || log?.happyThings?.filter(Boolean).join(' · ') || `${photos} tấm ảnh`}
        </span>
      </span>
      <IconChevron className="text-ink-soft" />
    </Link>
  )
}

function TodayHabits({ date }: { date: string }) {
  const habits = useHabits()
  const done = useHabitDone(date)
  const streaks = useHabitStreaks()
  const list = habits?.filter((h) => isScheduled(h, date)) ?? []
  if (!list.length) return null
  const n = list.filter((h) => done?.has(h.id!)).length
  return (
    <section className="card mt-4 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg font-extrabold">
          Thói quen <span className="text-sm font-bold text-ink-soft">{n}/{list.length}</span>
        </h2>
        <Link to="/sap-xep?tab=thoi-quen" className="text-sm font-bold text-pink">
          Xem hết
        </Link>
      </div>
      <ul className="grid gap-2">
        {list.map((h) => (
          <HabitRow key={h.id} h={h} done={!!done?.has(h.id!)} streak={streaks?.get(h.id!) ?? 0} />
        ))}
      </ul>
    </section>
  )
}

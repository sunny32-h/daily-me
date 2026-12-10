/** Phòng "Học cùng Bông" (study with me): đếm ngược, nhạc không lời, tiến độ, Bông ngồi học cùng. */
import { useEffect, useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../../db/db'
import { fmtDuration, shiftKey, todayKey } from '../../lib/date'
import { SubPage } from '../../components/ui'
import Bong from '../../components/Bong'
import { music, useMusic, type StudyTrack } from '../../lib/music'
import { leftOf, phaseTotal, timer, useTimer, type TimerState } from './studyTimer'

/* ---------- ảnh vẽ tay (nếu có) ---------- */
const ART = import.meta.glob('../../assets/study/*.{png,jpg}', { eager: true, import: 'default' }) as Record<string, string>
const art = (n: string) => ART[`../../assets/study/${n}.png`] ?? ART[`../../assets/study/${n}.jpg`]

const STUDY_TRACKS: [StudyTrack, string, string][] = [
  ['lofi', '☕', 'Lofi'],
  ['piano', '🎹', 'Piano'],
  ['rain', '🌧️', 'Mưa'],
  ['dream', '🎠', 'Hộp nhạc'],
  ['brown', '🤎', 'Ồn nâu'],
]
const GOAL_KEY = 'dm-study-goal'

const LINES_FOCUS = [
  'Em đang chép bài nè, chị cũng tập trung nha ✍️',
  'Cất điện thoại đi chị ơi, em canh giờ cho 🤫',
  'Mỗi phút ngồi đây là một bước tiến đó chị',
  'Khó quá thì gạch ý chính ra trước nha',
  'Em ngồi đây với chị tới hết giờ luôn 📚',
  'Thở sâu một cái rồi học tiếp nè',
]
const LINES_BREAK = ['Đứng dậy vươn vai nào chị 🙆‍♀️', 'Uống ngụm nước đi chị 💧', 'Nhìn ra xa cho mắt nghỉ chút nha 👀', 'Đừng lướt mạng xã hội nha, nghỉ thật sự thôi 😌']

function useNow(on: boolean) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(id)
  }, [on])
  return now
}

/** Giữ màn hình sáng khi đang học. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let dead = false
    const get = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => {
          if (dead) void l.release()
          else lock = l
        })
        .catch(() => {})
    get()
    const vis = () => document.visibilityState === 'visible' && get()
    document.addEventListener('visibilitychange', vis)
    return () => {
      dead = true
      lock?.release().catch(() => {})
      document.removeEventListener('visibilitychange', vis)
    }
  }, [on])
}

export default function StudyRoom() {
  const t = useTimer()
  const now = useNow(t.running)
  const left = leftOf(t, now)
  const total = phaseTotal(t)
  const pct = Math.min(1, 1 - left / total)
  useWakeLock(t.running)
  const fresh = !t.running && t.phase === 'focus' && left === total
  const party = !!t.finishedAt && Date.now() - t.finishedAt < 10 * 60_000 && fresh

  return (
    <SubPage title="Học cùng Bông" back="/sap-xep?tab=hoc-tap">
      <div className="grid gap-4">
        <Scene t={t} left={left} pct={pct} party={party} />
        <Controls t={t} fresh={fresh} />
        {fresh && <Setup t={t} />}
        <MusicRow />
        <Progress />
      </div>
    </SubPage>
  )
}

/* ---------- cảnh phòng học ---------- */
function Scene({ t, left, pct, party }: { t: TimerState; left: number; pct: number; party: boolean }) {
  const h = new Date().getHours()
  const night = h >= 18 || h < 6
  const bg = art(night ? 'room-night' : 'room-day')
  const m = useMusic()
  const mm = String(Math.floor(left / 60)).padStart(2, '0')
  const ss = String(left % 60).padStart(2, '0')
  const [line, setLine] = useState(0)
  useEffect(() => {
    const id = setInterval(() => setLine((x) => x + 1), 40_000)
    return () => clearInterval(id)
  }, [])
  const lines = t.phase === 'break' ? LINES_BREAK : LINES_FOCUS
  const dark = !bg && night
  const say = party
    ? 'Xong hết các vòng rồi! Em tự hào về chị ghê 🎉'
    : !t.running
      ? left < phaseTotal(t)
        ? 'Tạm nghỉ xíu, sẵn sàng thì bấm tiếp nha'
        : t.subject
          ? `Hôm nay mình học ${t.subject} hả? Bấm bắt đầu nha 📚`
          : 'Chọn thời gian rồi bấm bắt đầu, em học cùng chị 📚'
      : lines[line % lines.length]

  return (
    <section
      className={`relative h-[340px] overflow-hidden rounded-[28px] shadow-sm ${bg ? '' : night ? 'study-night' : 'study-day'}`}
      style={bg ? { backgroundImage: `url(${bg})`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}
    >
      {!bg && <SceneDecor night={night} rain={m.studyOn && m.studyTrack === 'rain'} />}
      {bg && m.studyOn && m.studyTrack === 'rain' && <div className="study-rain pointer-events-none absolute top-[24%] left-[13%] h-[31%] w-[18%] opacity-70" aria-hidden />}
      {/* đồng hồ */}
      <div className="absolute inset-x-0 top-3 z-[2] flex flex-col items-center">
        <span className={`rounded-full px-3 py-1 text-[12px] font-extrabold ${dark ? 'bg-black/30 text-white' : 'bg-white/75 text-[#5b4a5e]'}`}>
          {t.phase === 'focus' ? `📚 Vòng ${Math.min(t.done + 1, t.rounds)}/${t.rounds}${t.subject ? ` · ${t.subject}` : ''}` : '☕ Giờ nghỉ'}
        </span>
        <span className={`mt-1 text-[56px] leading-none font-extrabold tabular-nums drop-shadow ${dark ? 'text-white' : 'text-[#5b4a5e]'}`}>
          {mm}:{ss}
        </span>
        <div className="mt-2 flex gap-1.5">
          {Array.from({ length: t.rounds }, (_, i) => (
            <span key={i} className={`text-[13px] ${i < t.done ? '' : 'opacity-35'}`}>
              🍅
            </span>
          ))}
        </div>
      </div>
      {/* lời Bông */}
      <div className="absolute right-3 bottom-[150px] left-[44%] z-[2]">
        <p key={say} className="pop-in rounded-2xl rounded-bl-sm border-2 border-[#f6b8cf] bg-white px-3 py-2 text-[12.5px] leading-snug font-bold text-[#5b4a5e] shadow-md">
          {say}
        </p>
      </div>
      {/* Bông */}
      <div className="absolute bottom-1 left-1 z-[1]">
        <StudyBong t={t} party={party} />
        {m.studyOn && t.running && (
          <span className="study-notes pointer-events-none absolute top-2 right-0 text-lg" aria-hidden>
            <i>♪</i>
            <i>♫</i>
            <i>♪</i>
          </span>
        )}
      </div>
      {/* thanh tiến độ */}
      <div className="absolute inset-x-0 bottom-0 z-[3] h-1.5 bg-black/10">
        <div className={`h-full ${t.phase === 'focus' ? 'bg-pink' : 'bg-ok'}`} style={{ width: `${pct * 100}%`, transition: 'width .5s linear' }} />
      </div>
    </section>
  )
}

/** Trang trí khi chưa có tranh nền: cửa sổ, đèn bàn, ly nước bốc khói, chồng sách. */
function SceneDecor({ night, rain }: { night: boolean; rain: boolean }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      <div className={`study-window absolute top-[104px] left-5 h-[78px] w-[92px] rounded-xl ${night ? 'is-night' : ''}`}>
        {night ? <span className="absolute top-3 right-4 text-xl">🌙</span> : <span className="absolute top-3 right-4 text-xl">☀️</span>}
        {night && (
          <>
            <span className="twinkle-slow absolute top-8 left-4 text-[10px]">✦</span>
            <span className="twinkle-slow absolute top-14 left-12 text-[8px]" style={{ animationDelay: '1s' }}>
              ✦
            </span>
          </>
        )}
        {rain && <div className="study-rain absolute inset-0 rounded-xl" />}
      </div>
      <div className="absolute right-0 bottom-0 left-0 h-[86px] rounded-t-[20px] bg-[#c99a73] shadow-[inset_0_6px_0_#b5835c]" />
      <div className={`study-lamp absolute bottom-[86px] left-[170px] text-[30px] ${night ? 'is-on' : ''}`}>💡</div>
      <div className="absolute bottom-[78px] right-[22px] text-[34px]">📚</div>
      <div className="absolute bottom-[80px] right-[76px] text-[28px]">
        ☕
        <span className="study-steam absolute -top-4 left-2 text-[14px]">〰</span>
      </div>
      <div className="absolute bottom-[82px] left-[196px] text-[22px]">🪴</div>
    </div>
  )
}

/** Bông ngồi học: có ảnh động thì chạy ảnh, chưa có thì dùng tư thế sẵn + nhún nhẹ. */
function StudyBong({ t, party }: { t: TimerState; party: boolean }) {
  const frames = useMemo(() => {
    const w = [1, 2, 3, 4].map((i) => art(`write-${i}`)).filter(Boolean)
    return { write: w, read: art('read'), sip: art('sip'), stretch: art('stretch'), nap: art('nap'), cheer: art('cheer'), wait: art('wait') }
  }, [])
  const [k, setK] = useState(0)
  const animate = t.running && t.phase === 'focus' && frames.write.length > 1
  useEffect(() => {
    if (!animate) return
    const id = setInterval(() => setK((x) => x + 1), 420)
    return () => clearInterval(id)
  }, [animate])

  // vòng chuyển động: viết ~10s → lật sách 3s → viết ~10s → uống nước 2.5s
  let src: string | undefined
  if (party) src = frames.cheer
  else if (t.phase === 'break') src = t.running ? frames.stretch : frames.wait
  else if (!t.running) src = frames.wait ?? frames.write[0]
  else if (frames.write.length) {
    const c = k % 60
    src = c >= 24 && c < 31 && frames.read ? frames.read : c >= 54 && frames.sip ? frames.sip : frames.write[k % frames.write.length]
  }
  if (src) return <img src={src} alt="Bông đang học" className="h-[148px] w-auto select-none drop-shadow-sm" draggable={false} />
  const pose = party ? 'happy-jump' : t.phase === 'break' ? 'drink-water' : 'study'
  return <Bong pose={pose} size={140} className={t.running ? (t.phase === 'focus' ? 'study-write' : 'bob') : ''} />
}

/* ---------- nút điều khiển ---------- */
function Controls({ t, fresh }: { t: TimerState; fresh: boolean }) {
  return (
    <div className="flex gap-2">
      {t.running ? (
        <button className="btn btn-soft flex-1" onClick={timer.pause}>
          ⏸ Tạm dừng
        </button>
      ) : (
        <button className="btn btn-primary flex-1" onClick={timer.start}>
          ▶ {fresh ? 'Bắt đầu học' : 'Tiếp tục'}
        </button>
      )}
      {!fresh && (
        <>
          <button className="btn btn-ghost" onClick={() => void timer.skip()} title="Bỏ qua phần này">
            ⏭
          </button>
          <button className="btn btn-ghost" onClick={() => void timer.stop()}>
            Dừng
          </button>
        </>
      )}
    </div>
  )
}

function Chips<T extends string | number>({ label, value, options, onPick, fmt }: { label: string; value: T; options: T[]; onPick: (v: T) => void; fmt?: (v: T) => string }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-extrabold text-ink-soft">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((o) => (
          <button
            key={o}
            className={`bounce rounded-full px-3 py-1.5 text-[13px] font-bold ${o === value ? 'bg-pink text-on-pink' : 'bg-pink-soft text-ink'}`}
            onClick={() => onPick(o)}
          >
            {fmt ? fmt(o) : o}
          </button>
        ))}
      </div>
    </div>
  )
}

function Setup({ t }: { t: TimerState }) {
  const subjects = useLiveQuery(async () => {
    const a = await db.timetable.toArray()
    const b = (await db.studySessions.orderBy('id').reverse().limit(40).toArray()).map((s) => s.subject ?? '')
    return [...new Set([...b, ...a.map((r) => r.subject)].filter(Boolean))].slice(0, 6)
  }, [])
  return (
    <div className="card grid gap-3 p-4">
      <Chips label="Học mỗi vòng" value={t.focusMin} options={[15, 25, 45, 50, 60, 90]} onPick={(v) => timer.config({ focusMin: v })} fmt={(v) => `${v} phút`} />
      <Chips label="Nghỉ giữa vòng" value={t.breakMin} options={[5, 10, 15]} onPick={(v) => timer.config({ breakMin: v })} fmt={(v) => `${v} phút`} />
      <Chips label="Số vòng" value={t.rounds} options={[1, 2, 3, 4, 6, 8]} onPick={(v) => timer.config({ rounds: v })} />
      <div>
        <p className="mb-1.5 text-[12px] font-extrabold text-ink-soft">Học môn gì (không bắt buộc)</p>
        <input className="field" value={t.subject} placeholder="Vd: Tiếng Đức, Toán…" maxLength={40} onChange={(e) => timer.config({ subject: e.target.value })} />
        {!!subjects?.length && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {subjects.map((s) => (
              <button key={s} className="bounce rounded-full bg-card px-2.5 py-1 text-[12px] font-bold shadow-sm" onClick={() => timer.config({ subject: s })}>
                {s}
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-[12px] text-ink-soft">
        Tổng: {fmtDuration(t.focusMin * t.rounds)} học + {fmtDuration(t.breakMin * Math.max(0, t.rounds - 1))} nghỉ
      </p>
    </div>
  )
}

function MusicRow() {
  const m = useMusic()
  return (
    <div className="card p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="font-extrabold">🎧 Nhạc không lời</p>
        <button className={`bounce rounded-full px-3 py-1 text-[12px] font-bold ${m.studyOn ? 'bg-pink text-on-pink' : 'bg-pink-soft'}`} onClick={() => music.setStudy({ studyOn: !m.studyOn })}>
          {m.studyOn ? '🔊 Đang bật' : '🔇 Đang tắt'}
        </button>
      </div>
      <div className="grid grid-cols-5 gap-1.5">
        {STUDY_TRACKS.map(([id, e, name]) => (
          <button
            key={id}
            className={`bounce flex flex-col items-center rounded-2xl py-2 text-[11px] font-bold ${m.studyOn && m.studyTrack === id ? 'bg-pink text-on-pink' : 'bg-pink-soft text-ink'}`}
            onClick={() => music.setStudy({ studyTrack: id, studyOn: true })}
          >
            <span className="text-xl">{e}</span>
            {name}
          </button>
        ))}
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={m.vol}
        aria-label="Âm lượng"
        className="mt-3 w-full accent-[var(--pink)]"
        onChange={(e) => music.setVol(Number(e.target.value))}
      />
    </div>
  )
}

/* ---------- tiến độ ---------- */
function Progress() {
  const [goal, setGoal] = useState(() => Number(localStorage.getItem(GOAL_KEY)) || 120)
  const data = useLiveQuery(async () => {
    const today = todayKey()
    const all = await db.studySessions.toArray()
    const by = new Map<string, number>()
    for (const s of all) by.set(s.date, (by.get(s.date) ?? 0) + s.minutes)
    const days = Array.from({ length: 7 }, (_, i) => shiftKey(today, i - 6)).map((d) => ({ d, m: by.get(d) ?? 0 }))
    let streak = 0
    for (let d = by.get(today) ? today : shiftKey(today, -1); by.get(d); d = shiftKey(d, -1)) streak++
    const subj = new Map<string, number>()
    for (const s of all.filter((x) => x.date === today)) subj.set(s.subject || 'Chưa ghi môn', (subj.get(s.subject || 'Chưa ghi môn') ?? 0) + s.minutes)
    return { today: by.get(today) ?? 0, days, streak, total: all.reduce((a, s) => a + s.minutes, 0), subj: [...subj.entries()].sort((a, b) => b[1] - a[1]) }
  }, [])
  if (!data) return null
  const p = Math.min(1, data.today / goal)
  const max = Math.max(goal, ...data.days.map((x) => x.m))
  const DOW = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
  return (
    <div className="card grid gap-4 p-4">
      <div>
        <div className="flex items-baseline justify-between">
          <p className="font-extrabold">📈 Hôm nay</p>
          <p className="text-[13px] font-bold">
            {fmtDuration(data.today) || '0 phút'} / {fmtDuration(goal)}
          </p>
        </div>
        <div className="mt-2 h-3 overflow-hidden rounded-full bg-pink-soft">
          <div className="h-full rounded-full bg-pink" style={{ width: `${p * 100}%`, transition: 'width .6s' }} />
        </div>
        <p className="mt-1.5 text-[12px] text-ink-soft">
          {p >= 1 ? 'Đủ mục tiêu hôm nay rồi! Học thêm là thưởng thêm đó 🌟' : data.today ? `Còn ${fmtDuration(goal - data.today)} nữa là đủ mục tiêu nha` : 'Một vòng đầu tiên thôi là đã tốt rồi'}
        </p>
        <div className="mt-2 flex items-center gap-1.5 text-[12px]">
          <span className="font-bold text-ink-soft">Mục tiêu mỗi ngày:</span>
          {[60, 120, 180, 240].map((g) => (
            <button
              key={g}
              className={`rounded-full px-2 py-0.5 font-bold ${g === goal ? 'bg-pink text-on-pink' : 'bg-pink-soft'}`}
              onClick={() => (setGoal(g), localStorage.setItem(GOAL_KEY, String(g)))}
            >
              {g / 60}h
            </button>
          ))}
        </div>
      </div>
      {!!data.subj.length && (
        <div className="grid gap-1 text-[13px]">
          {data.subj.map(([s, m]) => (
            <div key={s} className="flex justify-between">
              <span>📖 {s}</span>
              <span className="font-bold">{fmtDuration(m)}</span>
            </div>
          ))}
        </div>
      )}
      <div>
        <p className="mb-2 font-extrabold">🗓 7 ngày qua</p>
        <div className="flex h-[96px] items-end gap-2">
          {data.days.map(({ d, m }) => (
            <div key={d} className="flex flex-1 flex-col items-center gap-1">
              <span className="text-[10px] font-bold text-ink-soft">{m ? Math.round(m / 6) / 10 + 'h' : ''}</span>
              <div className={`w-full rounded-t-lg ${m >= goal ? 'bg-pink' : 'bg-pink/45'}`} style={{ height: `${Math.max(4, (m / max) * 64)}px` }} />
              <span className="text-[10px] font-bold">{DOW[new Date(d + 'T00:00').getDay()]}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-2xl bg-pink-soft py-2">
          <p className="text-[11px] font-bold text-ink-soft">Chuỗi ngày học</p>
          <p className="font-extrabold">🔥 {data.streak} ngày</p>
        </div>
        <div className="rounded-2xl bg-pink-soft py-2">
          <p className="text-[11px] font-bold text-ink-soft">Tổng cộng</p>
          <p className="font-extrabold">{fmtDuration(data.total) || '0'}</p>
        </div>
      </div>
    </div>
  )
}

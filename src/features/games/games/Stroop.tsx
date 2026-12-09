/** Màu chữ đánh lừa: chữ "XANH" mà tô màu đỏ → chọn màu của MỰC. Rèn tập trung, kiềm chế phản xạ. */
import { useState } from 'react'
import { CountIn, Hud, Intro, Result, TimeBar, buzz, rand, saveResult, sfx, shuffle, useCountdown, useGameStore } from '../kit'

const TOTAL = 45
const COLORS = [
  { name: 'ĐỎ', c: '#EF5B73' },
  { name: 'XANH', c: '#4F9EE8' },
  { name: 'VÀNG', c: '#F0B429' },
  { name: 'TÍM', c: '#9A72E0' },
  { name: 'LỤC', c: '#3FB37F' },
]

interface Q {
  word: number
  ink: number
  /** true = chọn theo nghĩa của chữ (đổi luật) */
  byWord: boolean
  order: number[]
}
function makeQ(score: number): Q {
  const ink = rand(0, COLORS.length - 1)
  let word = rand(0, COLORS.length - 1)
  if (Math.random() < 0.8) while (word === ink) word = rand(0, COLORS.length - 1)
  const byWord = score >= 8 && Math.random() < 0.3
  return { word, ink, byWord, order: shuffle(COLORS.map((_, i) => i)).slice(0, 4).concat() }
}
/** đảm bảo đáp án đúng nằm trong 4 nút */
function withAnswer(q: Q): Q {
  const ans = q.byWord ? q.word : q.ink
  if (q.order.includes(ans)) return q
  const order = [...q.order]
  order[rand(0, 3)] = ans
  return { ...q, order }
}

export default function Stroop() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'count' | 'play' | 'end'>('intro')
  const [q, setQ] = useState<Q>(() => withAnswer(makeQ(0)))
  const [score, setScore] = useState(0)
  const [miss, setMiss] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const [isBest, setIsBest] = useState(false)
  const timer = useCountdown(TOTAL, phase === 'play', () => {
    setIsBest(saveResult('stroop', 'stroop', score))
    setPhase('end')
  })

  const start = () => {
    setScore(0)
    setMiss(0)
    setQ(withAnswer(makeQ(0)))
    timer.reset()
    setPhase('count')
  }
  const pick = (i: number) => {
    const ans = q.byWord ? q.word : q.ink
    if (i === ans) {
      sfx.good()
      setScore((s) => s + 1)
      setFlash('ok')
      setQ(withAnswer(makeQ(score + 1)))
    } else {
      sfx.bad()
      buzz()
      setMiss((m) => m + 1)
      setFlash('bad')
    }
    setTimeout(() => setFlash(null), 280)
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="thinking"
        rules={
          <>
            Chọn <b>màu của mực</b>, đừng đọc chữ nha! Chữ{' '}
            <b style={{ color: COLORS[0].c }} className="font-extrabold">
              XANH
            </b>{' '}
            thì chọn <b>ĐỎ</b>.
            <br />
            Từ câu thứ 8, thỉnh thoảng Bông đổi luật thành <b>chọn theo nghĩa chữ</b>, nhìn kĩ dòng hướng dẫn nha 👀
          </>
        }
        onStart={start}
        best={store.best.stroop !== undefined ? `${store.best.stroop} câu` : undefined}
      />
    )
  if (phase === 'count') return <CountIn onDone={() => setPhase('play')} />
  if (phase === 'end')
    return (
      <Result
        score={`${score} câu`}
        detail={`${miss} lần bị chữ lừa`}
        isBest={isBest}
        best={`${store.best.stroop} câu`}
        good={score >= 18}
        onAgain={start}
      />
    )
  return (
    <div>
      <Hud
        items={[
          { label: 'Đúng', value: score, tone: 'ok' },
          { label: 'Bị lừa', value: miss, tone: 'warn' },
          { label: 'Còn', value: `${Math.ceil(timer.left)}s`, tone: 'lilac' },
        ]}
      />
      <TimeBar left={timer.left} total={TOTAL} />
      <div
        className={`card mb-4 flex h-[170px] flex-col items-center justify-center gap-2 transition-colors ${flash === 'bad' ? 'shake bg-warn-soft!' : flash === 'ok' ? 'bg-ok-soft!' : ''}`}
      >
        <p
          className={`rounded-full px-3 py-1 text-[13px] font-extrabold ${q.byWord ? 'bg-warn-soft text-ink' : 'bg-lilac-soft text-ink-soft'}`}
        >
          {q.byWord ? '🔄 Chọn theo NGHĨA của chữ' : '🎨 Chọn theo MÀU MỰC'}
        </p>
        <p key={`${q.word}-${q.ink}-${score}`} className="pop-in text-[56px] leading-none font-extrabold tracking-wide" style={{ color: COLORS[q.ink].c }}>
          {COLORS[q.word].name}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        {q.order.map((i) => (
          <button
            key={i}
            className="bounce card flex h-[70px] items-center justify-center gap-3 text-xl font-extrabold"
            onClick={() => pick(i)}
          >
            <span className="h-7 w-7 rounded-full shadow-inner" style={{ background: COLORS[i].c }} />
            {COLORS[i].name}
          </button>
        ))}
      </div>
    </div>
  )
}

/** Nhớ chỗ sao: vài ngôi sao hiện lên rồi biến mất, mình bấm lại đúng các ô đó. Rèn trí nhớ không gian. */
import { useEffect, useRef, useState } from 'react'
import { Hud, Intro, Result, buzz, saveResult, sfx, shuffle, useGameStore } from '../kit'

const LIVES = 3

function gridFor(k: number) {
  return k <= 4 ? 3 : k <= 7 ? 4 : k <= 11 ? 5 : 6
}

export default function StarSpots() {
  const store = useGameStore()
  const [phase, setPhase] = useState<'intro' | 'show' | 'input' | 'end'>('intro')
  const [k, setK] = useState(3)
  const [stars, setStars] = useState<Set<number>>(new Set())
  const [hits, setHits] = useState<Set<number>>(new Set())
  const [wrong, setWrong] = useState<Set<number>>(new Set())
  const [lives, setLives] = useState(LIVES)
  const [best, setBest] = useState(0)
  const [isBest, setIsBest] = useState(false)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const n = gridFor(k)

  const round = (count: number) => {
    const g = gridFor(count)
    setStars(new Set(shuffle(Array.from({ length: g * g }, (_, i) => i)).slice(0, count)))
    setHits(new Set())
    setWrong(new Set())
    setPhase('show')
    timers.current.push(window.setTimeout(() => setPhase('input'), 900 + count * 180))
  }

  const start = () => {
    setK(3)
    setLives(LIVES)
    setBest(0)
    round(3)
  }

  const finish = (b: number) => {
    setIsBest(b > 0 && saveResult('spot', 'spot', b))
    timers.current.push(window.setTimeout(() => setPhase('end'), 900))
  }

  const tap = (i: number) => {
    if (phase !== 'input' || hits.has(i) || wrong.has(i)) return
    if (stars.has(i)) {
      sfx.tap()
      const h = new Set(hits).add(i)
      setHits(h)
      if (h.size === stars.size) {
        sfx.good()
        const b = Math.max(best, k)
        setBest(b)
        setPhase('show') // khoá bấm trong lúc chuyển màn
        timers.current.push(window.setTimeout(() => {
          setK(k + 1)
          round(k + 1)
        }, 700))
      }
    } else {
      sfx.bad()
      buzz()
      setWrong(new Set(wrong).add(i))
      const l = lives - 1
      setLives(l)
      // lộ đáp án rồi chơi lại cùng số sao (hoặc hết lượt)
      setHits(new Set(stars))
      setPhase('show')
      if (l <= 0) finish(best)
      else timers.current.push(window.setTimeout(() => round(k), 1200))
    }
  }

  if (phase === 'intro')
    return (
      <Intro
        pose="star-cloud"
        rules={<>Mấy ngôi sao sẽ hiện lên một chút rồi trốn đi. Nhớ chỗ rồi bấm lại đúng các ô đó nha. Mỗi màn thêm 1 sao, mình có {LIVES} lượt nhầm 💫</>}
        onStart={start}
        best={store.best.spot !== undefined ? `${store.best.spot} sao` : undefined}
      />
    )
  if (phase === 'end')
    return (
      <Result
        score={`${best} sao`}
        detail="Số sao nhớ đúng nhiều nhất"
        isBest={isBest}
        best={store.best.spot !== undefined ? `${store.best.spot} sao` : undefined}
        good={best >= 7}
        onAgain={start}
      />
    )
  const showing = phase === 'show'
  return (
    <div>
      <Hud
        items={[
          { label: 'Số sao', value: k },
          { label: 'Đã tìm', value: `${hits.size}/${stars.size}`, tone: 'ok' },
          { label: 'Lượt', value: '♥'.repeat(lives) + '♡'.repeat(LIVES - lives), tone: 'warn' },
        ]}
      />
      <p className="mb-3 text-center font-extrabold text-ink-soft">{showing && !hits.size ? 'Nhớ kĩ nha… ✨' : phase === 'input' ? 'Sao nằm ở đâu ta?' : ' '}</p>
      <div
        className="mx-auto grid aspect-square w-full max-w-[360px] gap-2 rounded-[28px] p-3"
        style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, background: 'linear-gradient(160deg, #2E2552, #4B3B7A)' }}
      >
        {Array.from({ length: n * n }, (_, i) => {
          const star = stars.has(i)
          const visible = (showing && star && (!hits.size || hits.has(i))) || hits.has(i)
          return (
            <button
              key={`${k}-${i}`}
              className="grid place-items-center rounded-2xl transition-all duration-200"
              style={{
                background: wrong.has(i) ? '#FF8FA3' : visible ? 'rgba(255,224,130,0.25)' : 'rgba(255,255,255,0.08)',
                boxShadow: visible ? '0 0 18px rgba(255,214,102,0.55)' : 'none',
              }}
              onClick={() => tap(i)}
            >
              <span
                className="transition-all duration-200"
                style={{ fontSize: n >= 5 ? 24 : 32, opacity: visible || wrong.has(i) ? 1 : 0, transform: visible ? 'scale(1)' : 'scale(0.4)' }}
              >
                {wrong.has(i) ? '✕' : '⭐'}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import type { GameId } from './kit'

export interface GameInfo {
  id: GameId
  name: string
  emoji: string
  skill: string
  desc: string
  /** nền thẻ */
  bg: string
  /** đọc kỷ lục để hiện trên thẻ */
  best: (b: Partial<Record<string, number>>) => string | undefined
  C: LazyExoticComponent<ComponentType>
}

const first = (b: Partial<Record<string, number>>, keys: string[], fmt: (v: number) => string, low = false) => {
  const vs = keys.map((k) => b[k]).filter((v): v is number => v !== undefined)
  if (!vs.length) return undefined
  return fmt(low ? Math.min(...vs) : Math.max(...vs))
}

export const GAMES: GameInfo[] = [
  {
    id: 'pairs',
    name: 'Lật thẻ nhớ',
    emoji: '🎴',
    skill: 'Trí nhớ',
    desc: 'Lật thẻ, ghép cặp giống nhau',
    bg: 'linear-gradient(140deg, #FFD6E5, #FFC1D6 60%, #FFB0CB)',
    best: (b) => first(b, ['pairs-mid'], (v) => `${v} lượt`, true),
    C: lazy(() => import('./games/Pairs')),
  },
  {
    id: 'math',
    name: 'Tính nhanh',
    emoji: '🧮',
    skill: 'Tính nhẩm',
    desc: '60 giây, đúng càng nhiều càng giỏi',
    bg: 'linear-gradient(140deg, #FFE9B8, #FFD98F 60%, #FFC870)',
    best: (b) => first(b, ['math'], (v) => `${v} câu`),
    C: lazy(() => import('./games/QuickMath')),
  },
  {
    id: 'stroop',
    name: 'Màu chữ đánh lừa',
    emoji: '🎨',
    skill: 'Tập trung',
    desc: 'Chọn màu mực, đừng đọc chữ',
    bg: 'linear-gradient(140deg, #E2D6FF, #CDB8FF 60%, #B9A3F0)',
    best: (b) => first(b, ['stroop'], (v) => `${v} câu`),
    C: lazy(() => import('./games/Stroop')),
  },
  {
    id: 'simon',
    name: 'Vườn hoa nhớ nhạc',
    emoji: '🎵',
    skill: 'Trí nhớ',
    desc: 'Nhớ dãy hoa sáng và nốt nhạc',
    bg: 'linear-gradient(140deg, #D4F5E4, #B6EBD0 60%, #9FDFC0)',
    best: (b) => first(b, ['simon-four'], (v) => `${v} nốt`),
    C: lazy(() => import('./games/Melody')),
  },
  {
    id: 'schulte',
    name: 'Săn số',
    emoji: '🔢',
    skill: 'Tầm nhìn',
    desc: 'Bấm 1 → hết thật nhanh',
    bg: 'linear-gradient(140deg, #D3E9FF, #BBDCFF 60%, #A6CFFF)',
    best: (b) => first(b, ['schulte-5'], (v) => `${v.toFixed(1)}s`, true),
    C: lazy(() => import('./games/NumberHunt')),
  },
  {
    id: 'slide',
    name: 'Trượt ô',
    emoji: '🧩',
    skill: 'Logic',
    desc: 'Trượt ô về đúng thứ tự',
    bg: 'linear-gradient(140deg, #FFDCCB, #FFC7AE 60%, #FFB59A)',
    best: (b) => first(b, ['slide-3'], (v) => `${v} bước`, true),
    C: lazy(() => import('./games/Slide')),
  },
  {
    id: 'odd',
    name: 'Mắt tinh',
    emoji: '🔍',
    skill: 'Quan sát',
    desc: 'Tìm ô màu khác biệt',
    bg: 'linear-gradient(140deg, #FFE0F0, #F6CDEB 50%, #E3C7FF)',
    best: (b) => first(b, ['odd'], (v) => `màn ${v}`),
    C: lazy(() => import('./games/OddColor')),
  },
  {
    id: 'spot',
    name: 'Nhớ chỗ sao',
    emoji: '⭐',
    skill: 'Trí nhớ không gian',
    desc: 'Nhớ sao nằm ở ô nào',
    bg: 'linear-gradient(140deg, #4B3B7A, #5E4A93 60%, #7A62B0)',
    best: (b) => first(b, ['spot'], (v) => `${v} sao`),
    C: lazy(() => import('./games/StarSpots')),
  },
]

export const gameById = (id?: string) => GAMES.find((g) => g.id === id)

/** 3 game "bài tập não hôm nay": đổi mỗi ngày, mỗi ngày đủ kiểu kỹ năng khác nhau. */
export function dailyTrio(date: string): GameInfo[] {
  let h = 0
  for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const pool = [...GAMES]
  const out: GameInfo[] = []
  while (out.length < 3 && pool.length) {
    h = (h * 1103515245 + 12345) >>> 0
    const g = pool.splice(h % pool.length, 1)[0]
    if (out.some((x) => x.skill === g.skill)) continue
    out.push(g)
  }
  return out
}

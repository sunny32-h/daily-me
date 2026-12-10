/**
 * Nhạc nền tự tạo bằng Web Audio (không dùng file nhạc → không lo bản quyền, không tốn mạng).
 * Mỗi "bài" là một hàm soạn từng ô nhịp: hợp âm + giai điệu ngẫu nhiên theo thang âm ngũ cung,
 * nên nghe không bị lặp y hệt. Bài Noel dùng giai điệu Jingle Bells (bài dân gian, hết bản quyền).
 */
import { useSyncExternalStore } from 'react'

export type TrackId = 'auto' | 'dream' | 'lofi' | 'garden' | 'noel' | 'game' | 'rain' | 'piano' | 'brown' | 'grumpy' | 'tense'
export const TRACKS: { id: TrackId; name: string; emoji: string; desc: string }[] = [
  { id: 'auto', name: 'Tự chọn', emoji: '✨', desc: 'Bông chọn theo dịp lễ, theo tính khí của Bông; vào game thì nhạc vui' },
  { id: 'dream', name: 'Hộp nhạc mơ màng', emoji: '🎠', desc: 'Leng keng dịu dàng' },
  { id: 'lofi', name: 'Cà phê lofi', emoji: '☕', desc: 'Chill chill để học, làm việc' },
  { id: 'garden', name: 'Vườn sáng sớm', emoji: '🌼', desc: 'Tươi tắn, nhún nhảy' },
  { id: 'rain', name: 'Mưa đêm', emoji: '🌧️', desc: 'Tiếng mưa + piano nhẹ, dễ ngủ' },
  { id: 'piano', name: 'Piano học bài', emoji: '🎹', desc: 'Piano chậm, không trống, không lời' },
  { id: 'brown', name: 'Tiếng ồn nâu', emoji: '🤎', desc: 'Ù ù đều đều như quạt, che tiếng ồn để tập trung' },
  { id: 'noel', name: 'Giáng sinh', emoji: '🎄', desc: 'Leng keng chuông tuyết' },
  { id: 'game', name: 'Vui nhộn', emoji: '🎮', desc: 'Nhanh, rộn ràng' },
  { id: 'grumpy', name: 'Bông khó chịu', emoji: '😤', desc: 'Giọng thứ, nhấp nhổm bực bội' },
  { id: 'tense', name: 'Bông nổi giận', emoji: '💢', desc: 'Dồn dập, căng như dây đàn' },
]

/* ---------- trạng thái (lưu trên máy) ---------- */
export type StudyTrack = 'lofi' | 'rain' | 'piano' | 'dream' | 'brown'
interface State {
  on: boolean
  track: TrackId
  vol: number // 0..1
  /** bài riêng cho phòng học (không đổi theo tính khí Bông) */
  studyTrack: StudyTrack
  /** phòng học: có phát nhạc không (riêng với nhạc nền app) */
  studyOn: boolean
}
const KEY = 'dm-music'
function loadState(): State {
  try {
    return { on: true, track: 'auto', vol: 0.45, studyTrack: 'lofi', studyOn: true, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }
  } catch {
    return { on: true, track: 'auto', vol: 0.45, studyTrack: 'lofi', studyOn: true }
  }
}
let state = loadState()
/** bối cảnh hiện tại: trong game hay ngoài app; lễ hiện tại (để "Tự chọn") */
let scene: 'app' | 'game' | 'study' = 'app'
let holiday: string | null = null
let mood: 'hien' | 'kho-chiu' | 'gian' = 'hien'
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
function save(p: Partial<State>) {
  state = { ...state, ...p }
  localStorage.setItem(KEY, JSON.stringify(state))
  emit()
}
export const useMusic = () =>
  useSyncExternalStore(
    (cb) => {
      subs.add(cb)
      return () => subs.delete(cb)
    },
    () => state,
  )
/** bài đang thực sự phát (đã quy đổi "Tự chọn") */
export function resolvedTrack(): Exclude<TrackId, 'auto'> {
  if (scene === 'study') return state.studyTrack
  // Bông khó chịu / giận thì nhạc đổi theo cảm xúc, kể cả khi đang chọn bài khác (trừ lúc chơi game)
  if (scene !== 'game' && mood === 'gian') return 'tense'
  if (scene !== 'game' && mood === 'kho-chiu') return 'grumpy'
  if (state.track !== 'auto') return state.track
  if (scene === 'game') return 'game'
  if (holiday === 'noel') return 'noel'
  const h = new Date().getHours()
  return h >= 21 || h < 6 ? 'rain' : h < 11 ? 'garden' : h >= 13 && h < 18 ? 'lofi' : 'dream'
}

/* ---------- âm thanh ---------- */
let ctx: AudioContext | null = null
let bus: GainNode | null = null // mỗi lần phát tạo bus mới, tắt thì bỏ bus cũ
let wet: GainNode | null = null
let timer: number | null = null
let nextBar = 0
let bar = 0
let playing: Exclude<TrackId, 'auto'> | null = null
let rainNode: AudioBufferSourceNode | null = null

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

function makeImpulse(c: AudioContext, sec = 2.4) {
  const len = c.sampleRate * sec
  const buf = c.createBuffer(2, len, c.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  }
  return buf
}
let noiseBuf: AudioBuffer | null = null
function noise(c: AudioContext) {
  if (noiseBuf) return noiseBuf
  noiseBuf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate)
  const d = noiseBuf.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  return noiseBuf
}

function setupBus() {
  // iPhone: gạt nút im lặng là Web Audio câm luôn → xin phát kiểu "nhạc" để vẫn nghe được
  try {
    const nav = navigator as Navigator & { audioSession?: { type: string } }
    if (nav.audioSession) nav.audioSession.type = 'playback'
  } catch {
    /* trình duyệt cũ */
  }
  ctx ??= new AudioContext()
  const c = ctx
  const master = c.createGain()
  master.gain.value = 0
  master.gain.linearRampToValueAtTime(0.32 * state.vol, c.currentTime + 1.5)
  const tone = c.createBiquadFilter()
  tone.type = 'lowpass'
  tone.frequency.value = 5200
  const rev = c.createConvolver()
  rev.buffer = makeImpulse(c)
  const w = c.createGain()
  w.gain.value = 0.28
  tone.connect(master)
  w.connect(rev).connect(master)
  master.connect(c.destination)
  bus = tone
  wet = w
  // giữ tham chiếu master để chỉnh âm lượng / tắt dần
  ;(tone as GainNode & { _master?: GainNode })._master = master
}
const masterOf = () => (bus as (GainNode & { _master?: GainNode }) | null)?._master

/** một nốt: kiểu nhạc cụ đơn giản tổng hợp từ sóng */
type Inst = 'box' | 'bell' | 'pad' | 'bass' | 'pluck' | 'keys' | 'chip'
function note(inst: Inst, midi: number, t: number, dur: number, vel = 1) {
  if (!ctx || !bus || !wet) return
  const c = ctx
  const out = c.createGain()
  out.connect(bus)
  const send = c.createGain()
  send.gain.value = inst === 'bass' ? 0.05 : inst === 'pad' ? 0.5 : 0.35
  out.connect(send).connect(wet)
  const f = mtof(midi)
  const env = (a: number, peak: number, decay: number, sustain = 0, rel = 0.3) => {
    out.gain.setValueAtTime(0.0001, t)
    out.gain.linearRampToValueAtTime(peak * vel, t + a)
    out.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain * peak * vel), t + a + decay)
    if (sustain) {
      out.gain.setValueAtTime(sustain * peak * vel, t + dur)
      out.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel)
    }
  }
  const osc = (type: OscillatorType, freq: number, gain = 1, detune = 0) => {
    const o = c.createOscillator()
    o.type = type
    o.frequency.value = freq
    o.detune.value = detune
    const g = c.createGain()
    g.gain.value = gain
    o.connect(g).connect(out)
    o.start(t)
    o.stop(t + dur + 2.5)
    return o
  }
  switch (inst) {
    case 'box': // hộp nhạc: sine + bồi âm cao, tắt nhanh
      osc('sine', f, 1)
      osc('sine', f * 2, 0.35)
      osc('sine', f * 4.01, 0.08)
      env(0.004, 0.22, 1.6)
      break
    case 'bell': // chuông: bồi âm lệch → leng keng
      osc('sine', f, 1)
      osc('sine', f * 2.76, 0.45)
      osc('sine', f * 5.4, 0.2)
      env(0.002, 0.16, 2.2)
      break
    case 'pad': // nền êm
      osc('triangle', f, 0.6, -7)
      osc('triangle', f, 0.6, 7)
      osc('sine', f / 2, 0.4)
      env(0.9, 0.07, 0.6, 0.8, 1.4)
      break
    case 'bass':
      osc('sine', f, 1)
      osc('triangle', f, 0.25)
      env(0.01, 0.3, 0.35, 0.45, 0.15)
      break
    case 'pluck': // đàn gỗ (marimba)
      osc('triangle', f, 1)
      osc('sine', f * 4, 0.12)
      env(0.003, 0.24, 0.5)
      break
    case 'keys': {
      // đàn điện mềm, rung nhẹ
      const a = osc('sine', f, 1)
      osc('sine', f * 2, 0.18)
      const lfo = c.createOscillator()
      lfo.frequency.value = 4.5
      const lg = c.createGain()
      lg.gain.value = 3
      lfo.connect(lg).connect(a.detune)
      lfo.start(t)
      lfo.stop(t + dur + 2)
      env(0.01, 0.13, 0.8, 0.35, 0.6)
      break
    }
    case 'chip': {
      // 8-bit nhưng mềm: sóng vuông qua lọc
      const o = c.createOscillator()
      o.type = 'square'
      o.frequency.value = f
      const lp = c.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.value = 2200
      o.connect(lp).connect(out)
      o.start(t)
      o.stop(t + dur + 0.4)
      env(0.004, 0.07, 0.18, 0.4, 0.06)
      break
    }
  }
}
function drum(kind: 'kick' | 'hat' | 'shaker' | 'snap', t: number, vel = 1) {
  if (!ctx || !bus) return
  const c = ctx
  const g = c.createGain()
  g.connect(bus)
  if (kind === 'kick') {
    const o = c.createOscillator()
    o.frequency.setValueAtTime(120, t)
    o.frequency.exponentialRampToValueAtTime(42, t + 0.18)
    g.gain.setValueAtTime(0.35 * vel, t)
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3)
    o.connect(g)
    o.start(t)
    o.stop(t + 0.32)
    return
  }
  const s = c.createBufferSource()
  s.buffer = noise(c)
  const hp = c.createBiquadFilter()
  hp.type = kind === 'snap' ? 'bandpass' : 'highpass'
  hp.frequency.value = kind === 'hat' ? 8000 : kind === 'shaker' ? 6000 : 1800
  const len = kind === 'hat' ? 0.05 : kind === 'shaker' ? 0.09 : 0.12
  g.gain.setValueAtTime((kind === 'snap' ? 0.12 : 0.05) * vel, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + len)
  s.connect(hp).connect(g)
  s.start(t, Math.random())
  s.stop(t + len + 0.02)
}

/* ---------- soạn nhạc ---------- */
const PENTA = [0, 2, 4, 7, 9] // ngũ cung trưởng
let melodyPos = 4
/** chọn nốt giai điệu đi từng bước nhỏ trong thang ngũ cung quanh `root` */
function walk(root: number) {
  melodyPos += [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]
  melodyPos = Math.max(0, Math.min(9, melodyPos))
  return root + 12 * Math.floor(melodyPos / 5) + PENTA[melodyPos % 5]
}
const chance = (p: number) => Math.random() < p

interface Track {
  bpm: number
  /** soạn ô nhịp thứ `i` (4 phách) bắt đầu từ thời điểm `t`, mỗi phách dài `b` giây */
  bar: (i: number, t: number, b: number) => void
}

// hợp âm viết bằng số MIDI
const C = [60, 64, 67],
  Am = [57, 60, 64],
  F = [53, 57, 60],
  G = [55, 59, 62],
  Em = [52, 55, 59],
  D = [50, 54, 57]

const TRACK_DEFS: Record<Exclude<TrackId, 'auto'>, Track> = {
  dream: {
    bpm: 68,
    bar(i, t, b) {
      const prog = [C, Am, F, G, C, Em, F, G]
      const ch = prog[i % prog.length]
      note('pad', ch[0] - 12, t, b * 4)
      note('pad', ch[2] - 12, t, b * 4)
      note('bass', ch[0] - 24, t, b * 2)
      // rải hợp âm leng keng
      const arp = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2], ch[1], ch[0] + 12, ch[2]]
      arp.forEach((m, k) => note('box', m + 12, t + k * b * 0.5, b * 0.5, k % 2 ? 0.6 : 0.85))
      // giai điệu thưa
      for (let k = 0; k < 4; k++) if (chance(0.55)) note('bell', walk(72), t + k * b, b, 0.7)
    },
  },
  lofi: {
    bpm: 76,
    bar(i, t, b) {
      const prog = [
        [53, 57, 60, 64],
        [52, 55, 59, 62],
        [50, 53, 57, 60],
        [48, 52, 55, 59],
      ] // Fmaj7 Em7 Dm7 Cmaj7
      const ch = prog[i % 4]
      const sw = b * 0.08 // nhịp lắc lư (swing)
      ch.forEach((m) => note('keys', m, t, b * 1.6, 0.8))
      ch.forEach((m) => note('keys', m, t + b * 2.5 + sw, b * 1.2, 0.55))
      note('bass', ch[0] - 12, t, b * 1.5)
      note('bass', ch[2] - 12, t + b * 2, b * 1.2, 0.8)
      drum('kick', t)
      drum('kick', t + b * 2.5, 0.7)
      drum('snap', t + b, 0.8)
      drum('snap', t + b * 3, 0.8)
      for (let k = 0; k < 8; k++) drum('hat', t + k * b * 0.5 + (k % 2 ? sw : 0), k % 2 ? 0.5 : 0.8)
      if (i % 2) for (let k = 0; k < 3; k++) if (chance(0.5)) note('keys', walk(72), t + (k + 1) * b + sw, b * 0.8, 0.6)
    },
  },
  garden: {
    bpm: 100,
    bar(i, t, b) {
      const prog = [G, D, Em, C]
      const ch = prog[i % 4]
      note('bass', ch[0] - 12, t, b)
      note('bass', ch[0] - 12, t + b * 2, b)
      note('pad', ch[1], t, b * 4, 0.7)
      // đàn gỗ nhún nhảy
      const pat = [0, 2, 1, 2, 0, 2, 1, 2]
      pat.forEach((p, k) => note('pluck', ch[p] + 12, t + k * b * 0.5, b * 0.4, k % 2 ? 0.55 : 0.8))
      drum('shaker', t + b * 0.5)
      drum('shaker', t + b * 1.5)
      drum('shaker', t + b * 2.5)
      drum('shaker', t + b * 3.5)
      for (let k = 0; k < 4; k++) if (chance(0.6)) note('box', walk(79), t + k * b + (chance(0.3) ? b * 0.5 : 0), b * 0.5, 0.6)
    },
  },
  piano: {
    bpm: 58,
    bar(i, t, b) {
      // piano chậm: nốt trầm + rải hợp âm thưa, thỉnh thoảng 1 câu giai điệu
      const prog = [
        [48, 55, 64, 67],
        [45, 52, 60, 64],
        [41, 48, 57, 60],
        [43, 50, 59, 62],
      ] // C Am F G (mở rộng)
      const ch = prog[i % 4]
      note('keys', ch[0], t, b * 3.5, 0.7)
      ;[ch[1], ch[2], ch[3], ch[2]].forEach((m, k) => note('keys', m, t + b * (0.5 + k * 0.85), b * 2, 0.42))
      if (i % 2 === 1) for (let k = 0; k < 3; k++) if (chance(0.6)) note('keys', walk(72), t + b * (0.25 + k * 1.2), b * 1.4, 0.48)
    },
  },
  brown: {
    bpm: 60,
    bar(i, t, b) {
      // nền ồn nâu (startBrown), thêm một hợp âm rất khẽ mỗi 4 ô nhịp cho đỡ khô
      if (i % 4 === 0) [48, 55, 64].forEach((m) => note('pad', m, t, b * 8, 0.25))
    },
  },
  rain: {
    bpm: 60,
    bar(i, t, b) {
      const prog = [Am, F, C, G]
      const ch = prog[i % 4]
      note('pad', ch[0] - 12, t, b * 4, 0.8)
      note('keys', ch[0] - 12, t, b * 3, 0.6)
      ;[ch[0], ch[1], ch[2]].forEach((m, k) => note('keys', m + 12, t + b * (1 + k * 0.66), b * 2, 0.45))
      if (chance(0.6)) note('box', walk(72), t + b * 3, b, 0.4)
    },
  },
  noel: (() => {
    // Jingle Bells (James Lord Pierpont, 1857 — hết bản quyền): [nốt, số phách]
    const E = 76,
      Gh = 79,
      Cc = 72,
      Dd = 74,
      Ff = 77
    const A: [number, number][][] = [
      [[E, 1], [E, 1], [E, 2]],
      [[E, 1], [E, 1], [E, 2]],
      [[E, 1], [Gh, 1], [Cc, 1.5], [Dd, 0.5]],
      [[E, 4]],
      [[Ff, 1], [Ff, 1], [Ff, 1.5], [Ff, 0.5]],
      [[Ff, 1], [E, 1], [E, 1], [E, 0.5], [E, 0.5]],
    ]
    const tune: [number, number][][] = [
      ...A,
      [[E, 1], [Dd, 1], [Dd, 1], [E, 1]],
      [[Dd, 2], [Gh, 2]],
      ...A,
      [[Gh, 1], [Gh, 1], [Ff, 1], [Dd, 1]],
      [[Cc, 4]],
    ]
    const chords = [C, C, C, C, F, C, D, G, C, C, C, C, F, C, G, C]
    return {
      bpm: 116,
      bar(i: number, t: number, b: number) {
        const k = i % 32
        const ch = chords[k % 16]
        note('bass', ch[0] - 12, t, b)
        note('bass', ch[2] - 12, t + b * 2, b)
        ;[1, 3].forEach((p) => ch.forEach((m) => note('keys', m, t + b * p, b * 0.6, 0.35)))
        for (let s = 0; s < 8; s++) drum('shaker', t + s * b * 0.5, s % 2 ? 0.6 : 1)
        if (k < 16) {
          let at = 0
          for (const [m, d] of tune[k]) {
            note('bell', m, t + at * b, b * d, 0.8)
            note('box', m, t + at * b, b * d, 0.5)
            at += d
          }
        } else {
          // đoạn nghỉ: chuông rải nhẹ
          ch.forEach((m, s) => note('bell', m + 12, t + s * b * 0.66, b, 0.4))
        }
      },
    }
  })(),
  // Khó chịu: giọng thứ, pluck nảy cụt, bass nhấp nhổm
  grumpy: {
    bpm: 96,
    bar(i, t, b) {
      const prog = [
        [50, 53, 57],
        [45, 48, 52],
        [46, 50, 53],
        [45, 49, 52],
      ] // Dm Am Bb A
      const ch = prog[i % 4]
      note('pad', ch[0], t, b * 4, 0.5)
      for (let k = 0; k < 8; k++) if (k % 3 !== 2) note('bass', ch[0] - 12 + (k === 4 ? 7 : 0), t + k * b * 0.5, b * 0.3, 0.8)
      for (let k = 0; k < 4; k++) note('pluck', ch[k % 3] + 12, t + k * b + b * 0.5, b * 0.25, 0.65)
      drum('kick', t)
      drum('kick', t + b * 1.5, 0.6)
      drum('snap', t + b, 0.7)
      drum('snap', t + b * 3, 0.7)
      for (let k = 0; k < 8; k++) drum('hat', t + k * b * 0.5, k % 2 ? 0.35 : 0.6)
      // "hừ" — 2 nốt chạm nhau nửa cung
      if (i % 2 === 1) {
        note('keys', ch[2] + 12, t + b * 3, b * 0.4, 0.6)
        note('keys', ch[2] + 13, t + b * 3.5, b * 0.4, 0.6)
      }
    },
  },
  // Giận: dồn dập, ostinato trầm liên tục, hợp âm thứ, nốt chói tritone
  tense: {
    bpm: 138,
    bar(i, t, b) {
      const prog = [
        [45, 48, 52],
        [45, 48, 52],
        [41, 45, 48],
        [40, 44, 47],
      ] // Am Am F E
      const ch = prog[i % 4]
      for (let k = 0; k < 16; k++) note('bass', ch[0] - 12 + (k % 4 === 3 ? 1 : 0), t + k * b * 0.25, b * 0.2, k % 4 === 0 ? 1 : 0.7)
      note('pad', ch[0], t, b * 4, 0.6)
      note('pad', ch[2], t, b * 4, 0.5)
      note('pad', ch[0] + 6, t + b * 2, b * 2, 0.25) // tritone chói
      for (let k = 0; k < 4; k++) drum('kick', t + k * b, 1)
      drum('snap', t + b, 0.9)
      drum('snap', t + b * 3, 0.9)
      for (let k = 0; k < 16; k++) drum('hat', t + k * b * 0.25, k % 2 ? 0.35 : 0.65)
      if (i % 2 === 1) for (let k = 0; k < 4; k++) note('chip', ch[(k * 2) % 3] + 24, t + b * 2 + k * b * 0.25, b * 0.2, 0.45)
    },
  },
  game: {
    bpm: 128,
    bar(i, t, b) {
      const prog = [C, G, Am, F]
      const ch = prog[i % 4]
      for (let k = 0; k < 4; k++) note('bass', ch[0] - 12 + (k % 2 ? 12 : 0), t + k * b, b * 0.5, 0.8)
      const arp = [0, 1, 2, 1]
      for (let k = 0; k < 16; k++) note('chip', ch[arp[k % 4]] + 12, t + k * b * 0.25, b * 0.2, 0.5)
      drum('kick', t)
      drum('kick', t + b * 2)
      drum('snap', t + b, 0.7)
      drum('snap', t + b * 3, 0.7)
      for (let k = 0; k < 8; k++) drum('hat', t + k * b * 0.5, 0.5)
      if (i % 4 !== 3) for (let k = 0; k < 8; k++) if (chance(0.45)) note('chip', walk(72), t + k * b * 0.5, b * 0.45, 0.55)
    },
  },
}

function startRain() {
  if (!ctx || !bus) return
  const s = ctx.createBufferSource()
  s.buffer = noise(ctx)
  s.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 1400
  const g = ctx.createGain()
  g.gain.value = 0.06
  s.connect(lp).connect(g).connect(bus)
  s.start()
  rainNode = s
}

function startBrown() {
  if (!ctx || !bus) return
  const s = ctx.createBufferSource()
  s.buffer = noise(ctx)
  s.loop = true
  const lp = ctx.createBiquadFilter()
  lp.type = 'lowpass'
  lp.frequency.value = 320
  const g = ctx.createGain()
  g.gain.value = 0.5
  s.connect(lp).connect(g).connect(bus)
  s.start()
  rainNode = s
}

function tick() {
  if (!ctx || !playing) return
  const tr = TRACK_DEFS[playing]
  const b = 60 / tr.bpm
  while (nextBar < ctx.currentTime + 0.6) {
    tr.bar(bar, nextBar, b)
    nextBar += b * 4
    bar++
  }
}

function stopNow(fade = 0.8) {
  if (timer) clearInterval(timer)
  timer = null
  const m = masterOf()
  if (ctx && m) {
    m.gain.cancelScheduledValues(ctx.currentTime)
    m.gain.setValueAtTime(m.gain.value, ctx.currentTime)
    m.gain.linearRampToValueAtTime(0, ctx.currentTime + fade)
    const old = m
    setTimeout(() => old.disconnect(), fade * 1000 + 3000)
  }
  rainNode?.stop(ctx ? ctx.currentTime + fade : 0)
  rainNode = null
  bus = null
  wet = null
  playing = null
}

function startNow() {
  const id = resolvedTrack()
  if (playing === id) return
  if (playing) stopNow(0.6)
  setupBus()
  if (!ctx) return
  void ctx.resume()
  playing = id
  bar = 0
  melodyPos = 4
  nextBar = ctx.currentTime + 0.15
  if (id === 'rain') startRain()
  if (id === 'brown') startBrown()
  tick()
  timer = window.setInterval(tick, 120)
}

/** Gọi sau mỗi thay đổi: bật/tắt/đổi bài cho đúng trạng thái. */
function sync() {
  const want = (scene === 'study' ? state.studyOn : state.on) && !document.hidden && unlocked
  if (!want) {
    if (playing) stopNow()
    return
  }
  startNow()
}

/* ---------- điều khiển ---------- */
let unlocked = false // trình duyệt chỉ cho phát tiếng sau khi người dùng chạm vào trang
let inited = false
export function initMusic() {
  if (inited) return
  inited = true
  const unlock = () => {
    unlocked = true
    sync()
    if (playing || !state.on) {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }
  window.addEventListener('pointerdown', unlock)
  window.addEventListener('keydown', unlock)
  document.addEventListener('visibilitychange', sync)
}
export const music = {
  setOn(on: boolean) {
    unlocked = true // được gọi từ một cú chạm
    save({ on })
    sync()
  },
  setTrack(track: TrackId) {
    unlocked = true
    save({ track, on: true })
    if (playing) stopNow(0.5)
    sync()
  },
  setVol(vol: number) {
    save({ vol })
    const m = masterOf()
    if (ctx && m) m.gain.setTargetAtTime(0.32 * vol, ctx.currentTime, 0.1)
  },
  setScene(s: 'app' | 'game' | 'study') {
    if (scene === s) return
    scene = s
    emit()
    if (playing && playing !== resolvedTrack()) stopNow(0.6)
    sync()
  },
  /** phòng học: chọn bài / bật tắt (gọi từ cú chạm) */
  setStudy(p: { studyTrack?: StudyTrack; studyOn?: boolean }) {
    unlocked = true
    save(p)
    if (playing && playing !== resolvedTrack()) stopNow(0.5)
    sync()
  },
  setMood(m: 'hien' | 'kho-chiu' | 'gian') {
    if (mood === m) return
    const up = (m === 'gian' ? 2 : m === 'kho-chiu' ? 1 : 0) > (mood === 'gian' ? 2 : mood === 'kho-chiu' ? 1 : 0)
    mood = m
    emit()
    if (playing && playing !== resolvedTrack()) {
      stopNow(0.4)
      sync()
      // tiếng "đùng" khi Bông nổi cáu
      if (up && ctx && bus) {
        const t = ctx.currentTime + 0.2
        const low = m === 'gian' ? [33, 39, 45] : [38, 41, 45]
        low.forEach((x) => note('pad', x + 12, t, 1.6, 1))
        note('bass', low[0], t, 1.2, 1)
        drum('kick', t, 1)
        if (m === 'gian') drum('kick', t + 0.18, 0.9)
      }
    }
  },
  setHoliday(h: string | null) {
    if (holiday === h) return
    holiday = h
    if (state.track === 'auto' && playing && playing !== resolvedTrack()) {
      stopNow(0.6)
      sync()
    }
  },
}

/**
 * Bông chọn dáng theo lúc học: đầu giờ quyết tâm, giữa giờ chăm chỉ / vò đầu / tô bài, cuối giờ ngáp,
 * rên rỉ, nằm dài; học nhiều trong ngày thì "chăm" hẳn lên; khuya thì ngủ gật; giờ nghỉ thì trà sữa, vươn vai…
 * Ảnh ở src/assets/study/<tên>.png — thiếu ảnh nào thì bỏ dáng đó.
 */
import { useEffect, useState } from 'react'
import type { TimerState } from './studyTimer'

const ART = import.meta.glob('../../assets/study/*.png', { eager: true, import: 'default' }) as Record<string, string>
export const studyArt = (n: string) => ART[`../../assets/study/${n}.png`] as string | undefined
const has = (n: string) => !!studyArt(n)

/** câu Bông nói khi đang ở dáng đó */
export const POSE_LINES: Record<string, string[]> = {
  read: ['Lật trang mới nè chị 📖'],
  sip: ['Nhấp ngụm trà rồi học tiếp 🍵'],
  cram: ['Ôn tới đâu chắc tới đó nha chị 🗂️', 'Thẻ này em thuộc rồi, chị thì sao?'],
  diligent: ['Chế độ chăm chỉ: BẬT 💪', 'Em đeo băng đô học thật rồi nè'],
  confused: ['Bài này khó quá trời… 😵‍💫', 'Đọc lại đề lần nữa thử nha chị'],
  exhausted: ['Em… hết pin rồi… 🫠', 'Nằm xíu thôi, chút em dậy liền'],
  boba: ['Trà sữa giữa giờ là chân lý 🧋'],
  yawn: ['Oáp… buồn ngủ ghê 🥱', 'Ngáp xíu thôi chứ vẫn học nha'],
  whine: ['Huhu sao nhiều bài vậy chị ơi 😭', 'Em muốn đi chơi quá à…'],
  calm: ['Hít sâu… thở ra… mình làm được 🌿', 'Không sao, từng chút một thôi'],
  determined: ['Quyết tâm! Hôm nay phải xong bài này 🔥', 'Bắt đầu thôi, em sẵn sàng rồi!'],
  highlight: ['Tô vàng ý chính nè ✨'],
  laptop: ['Em gõ ghi chú cho chị nè ⌨️'],
  doze: ['Zzz… à em hông có ngủ đâu nha 😪'],
  eureka: ['À HÁ! Em hiểu rồi! 💡'],
  count: ['Một, hai, ba… để em tính lại 🧮'],
  snack: ['Ăn miếng bánh lấy sức nè 🍪'],
  'phone-no': ['Điện thoại úp xuống, tập trung thôi 📵'],
  proud: ['Nhìn nè, điểm tuyệt đối luôn! 💯'],
  cry: ['Huhuhu khó quá trời ơi 😭'],
  stretch: ['Đứng dậy vươn vai nào chị 🙆‍♀️'],
  wait: [],
  cheer: [],
}

export interface StudyCtx {
  t: TimerState
  pct: number
  todayMin: number
  goal: number
  party: boolean
}

const seeded = (n: number) => {
  const x = Math.sin(n * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

/** Trả về tên ảnh + có đang ở "dáng sự kiện" không (để Bông nói câu hợp dáng). */
export function useStudyPose(c: StudyCtx): { pic?: string; event?: string } {
  const { t, pct, todayMin, goal, party } = c
  const write = [1, 2, 3, 4].map((i) => `write-${i}`).filter(has)
  const [k, setK] = useState(0)
  const on = t.running || party
  useEffect(() => {
    if (!on) return
    const id = setInterval(() => setK((x) => x + 1), 420)
    return () => clearInterval(id)
  }, [on])

  if (party) {
    const p = ['cheer', 'proud'].filter(has)
    return { pic: p[Math.floor(k / 8) % Math.max(1, p.length)] }
  }
  if (!t.running) return { pic: has('wait') ? 'wait' : write[0] }

  const h = new Date().getHours()
  const late = h >= 22 || h < 5
  // mỗi "khúc" ~25 giây: 15 giây đầu viết bài, 10 giây sau làm một dáng khác
  const slot = Math.floor(k / 60)
  const inEvent = k % 60 >= 36
  const r = seeded(slot + Math.floor(t.endAt / 1000))

  if (t.phase === 'break') {
    const pool = ['stretch', 'boba', 'snack', 'sip', 'yawn', ...(late ? ['yawn', 'doze'] : [])].filter(has)
    const pic = pool[Math.floor(seeded(Math.floor(k / 24) + t.endAt) * pool.length)] ?? 'stretch'
    return { pic, event: pic }
  }

  if (!inEvent || !write.length) return { pic: write[k % Math.max(1, write.length)] }

  const pool: string[] = []
  const exam = /thi|ôn|kiểm tra|test|exam/i.test(t.subject)
  if (pct < 0.15) pool.push('determined', 'determined', 'phone-no', 'calm')
  else if (pct < 0.7) pool.push('read', 'sip', 'highlight', 'laptop', 'count', 'eureka', 'confused', 'confused', 'diligent', 'cram')
  else pool.push('yawn', 'whine', 'exhausted', 'calm', 'determined', 'confused', 'cry')
  if (exam) pool.push('cram', 'cram', 'highlight')
  if (todayMin >= goal || t.done >= 2) pool.push('diligent', 'diligent', 'exhausted') // học nhiều → chăm hẳn, mà cũng mệt
  if (late) pool.push('yawn', 'doze', 'doze', 'exhausted')
  const ok = pool.filter(has)
  if (!ok.length) return { pic: write[k % write.length] }
  const pic = ok[Math.floor(r * ok.length)]
  return { pic, event: pic }
}

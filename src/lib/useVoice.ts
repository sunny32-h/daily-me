import { useSettings } from '../db/settings'
import { voiceOf, type Voice } from './bong'

/** Cách Bông gọi người dùng (chị/anh/bạn + tên) để dùng trong câu chữ. */
export function useVoice(): Voice {
  const s = useSettings()
  return voiceOf({ name: s?.name ?? '', pronoun: s?.pronoun ?? 'chị' })
}

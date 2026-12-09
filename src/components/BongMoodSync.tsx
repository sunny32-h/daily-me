import { useEffect, useRef } from 'react'
import { toast } from './ui'
import { MOOD_INFO, useBongMood } from '../lib/bongMood'

/**
 * Áp tính khí của Bông lên cả app: đổi màu giao diện (html[data-bong-mood]), viền đỏ khi giận,
 * và báo nhỏ khi Bông đổi tính khí. Nhạc đổi theo trong MusicSync.
 */
export default function BongMoodSync() {
  const { mood, why } = useBongMood()
  const prev = useRef(mood)
  useEffect(() => {
    document.documentElement.dataset.bongMood = mood
    if (prev.current !== mood) {
      const up = (mood === 'gian' ? 2 : mood === 'kho-chiu' ? 1 : 0) > (prev.current === 'gian' ? 2 : prev.current === 'kho-chiu' ? 1 : 0)
      toast(
        mood === 'hien'
          ? 'Bông hết giận rồi nè 🐰♡'
          : `${MOOD_INFO[mood].emoji} ${up ? MOOD_INFO[mood].chip : 'Bông bớt giận rồi, còn hơi khó chịu thôi'}${why ? `: ${why}` : ''}`,
      )
      if (mood === 'gian') {
        document.body.classList.remove('rage-shake')
        void document.body.offsetWidth
        document.body.classList.add('rage-shake')
      }
      prev.current = mood
    }
  }, [mood, why])
  if (mood === 'hien') return null
  return <div aria-hidden className={`mood-vignette mood-vignette-${mood}`} />
}

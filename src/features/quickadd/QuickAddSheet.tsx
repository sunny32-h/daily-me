import { useState } from 'react'
import Emo from '../../components/Emo'
import { Sheet, toast } from '../../components/ui'
import { MoodSheet } from '../today/CheckInSheets'
import AddTaskSheet from '../tasks/AddTaskSheet'
import AddPhotoSheet from '../photos/AddPhotoSheet'
import { InboxQuickSheet } from '../plan/InboxTab'
import MoneySheet from '../money/MoneySheet'
import { addWater } from '../../db/days'
import { todayKey } from '../../lib/date'
import { useVoice } from '../../lib/useVoice'

type Sub = null | 'mood' | 'task' | 'photo' | 'inbox' | 'money'

export default function QuickAddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [sub, setSub] = useState<Sub>(null)
  const v = useVoice()

  const actions: { icon: string; label: string; bg: string; run: () => void }[] = [
    { icon: '📸', label: 'Chụp ảnh', bg: 'bg-pink-soft', run: () => setSub('photo') },
    { icon: '🌈', label: 'Ghi mood', bg: 'bg-lilac-soft', run: () => setSub('mood') },
    { icon: '💰', label: 'Ghi tiền', bg: 'bg-warn-soft', run: () => setSub('money') },
    { icon: '✅', label: 'Thêm việc', bg: 'bg-ok-soft', run: () => setSub('task') },
    { icon: '📥', label: 'Quăng vào Inbox', bg: 'bg-lilac-soft', run: () => setSub('inbox') },
    {
      icon: '💧',
      label: '+1 ly nước',
      bg: 'bg-pink-soft',
      run: async () => {
        const w = await addWater(todayKey())
        toast(w >= 8 ? `Đủ ${w}/8 ly rồi! ${v.P} giỏi quá 💧✨` : `Ực ực! ${w}/8 ly rồi nè 💧`)
      },
    },
  ]

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Thêm nhanh ✨">
        <div className="grid grid-cols-3 gap-3">
          {actions.map((a) => (
            <button
              key={a.label}
              className={`bounce flex flex-col items-center gap-2 rounded-3xl px-2 py-4 ${a.bg}`}
              onClick={() => {
                onClose()
                a.run()
              }}
            >
              <Emo e={a.icon} size={40} />
              <span className="text-center text-sm leading-tight font-extrabold">{a.label}</span>
            </button>
          ))}
        </div>
      </Sheet>
      <MoodSheet open={sub === 'mood'} onClose={() => setSub(null)} />
      <AddTaskSheet open={sub === 'task'} onClose={() => setSub(null)} />
      <AddPhotoSheet open={sub === 'photo'} onClose={() => setSub(null)} />
      <InboxQuickSheet open={sub === 'inbox'} onClose={() => setSub(null)} />
      <MoneySheet open={sub === 'money'} onClose={() => setSub(null)} />
    </>
  )
}

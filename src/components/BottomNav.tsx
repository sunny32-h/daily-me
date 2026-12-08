import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { IconHome, IconMemory, IconMore, IconPlan, IconPlus } from './icons'
import QuickAddSheet from '../features/quickadd/QuickAddSheet'

const items = [
  { to: '/', label: 'Hôm nay', Icon: IconHome },
  { to: '/sap-xep', label: 'Sắp xếp', Icon: IconPlan },
  null,
  { to: '/ky-niem', label: 'Kỷ niệm', Icon: IconMemory },
  { to: '/khac', label: 'Khác', Icon: IconMore },
]

export default function BottomNav() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card-solid/90 backdrop-blur-md safe-bottom"
        aria-label="Điều hướng chính"
      >
        <div className="mx-auto grid h-[68px] max-w-[480px] grid-cols-5 items-center">
          {items.map((it) =>
            it ? (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.to === '/'}
                className={({ isActive }) =>
                  `bounce flex flex-col items-center gap-0.5 text-[12px] font-bold ${isActive ? 'text-pink' : 'text-ink-soft'}`
                }
              >
                <it.Icon />
                {it.label}
              </NavLink>
            ) : (
              <div key="plus" className="flex justify-center">
                <button
                  aria-label="Thêm nhanh"
                  onClick={() => setOpen(true)}
                  className="bounce -mt-7 flex h-[60px] w-[60px] items-center justify-center rounded-full bg-pink text-on-pink shadow-[0_8px_20px_rgba(242,141,178,.45)] ring-4 ring-[var(--bg-from)]"
                >
                  <IconPlus width={28} height={28} />
                </button>
              </div>
            ),
          )}
        </div>
      </nav>
      <QuickAddSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}

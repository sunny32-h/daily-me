import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { IconHome, IconMemory, IconMore, IconPlan, IconPlus } from './icons'
import { iconPic } from './Emo'
import QuickAddSheet from '../features/quickadd/QuickAddSheet'

const navFail = new Set<string>()

const items = [
  { to: '/', label: 'Hôm nay', Icon: IconHome, pic: iconPic('home') },
  { to: '/sap-xep', label: 'Sắp xếp', Icon: IconPlan, pic: iconPic('plan') },
  null,
  { to: '/ky-niem', label: 'Kỷ niệm', Icon: IconMemory, pic: iconPic('memory') },
  { to: '/khac', label: 'Khác', Icon: IconMore, pic: iconPic('more') },
]

export default function BottomNav() {
  const [open, setOpen] = useState(false)
  const [, setTick] = useState(0)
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
                {({ isActive }) => (
                  <>
                    {it.pic && !navFail.has(it.pic) ? (
                      <img
                        src={it.pic}
                        alt=""
                        aria-hidden
                        draggable={false}
                        onError={() => {
                          navFail.add(it.pic!)
                          setTick((t) => t + 1)
                        }}
                        className={`h-[30px] w-[30px] object-contain transition-all duration-200 ${isActive ? 'scale-110 -translate-y-0.5' : 'opacity-60 grayscale-[35%]'}`}
                      />
                    ) : (
                      <it.Icon />
                    )}
                    {it.label}
                  </>
                )}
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

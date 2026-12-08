import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { addMonths, format } from 'date-fns'
import { Bar as RBar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, XAxis, YAxis } from 'recharts'
import { db, type FixedBill, type SavingsGoal, type Transaction } from '../../db/db'
import { addTx, dueDate, totals, useBudget, useMonthTx } from '../../db/money'
import { fmtMoney, monthKey, parseMoney, shortMoney } from '../../lib/money'
import { fromKey, prettyDate, todayKey } from '../../lib/date'
import { MOODS } from '../../lib/mood'
import { Bar, BongSays, Confirm, Empty, MoodFace, Sheet, SubPage, Tabs, toast } from '../../components/ui'
import { axisStyle, CHART_COLORS } from '../../lib/chart'
import { useVoice } from '../../lib/useVoice'
import MoneySheet, { catIcon } from './MoneySheet'
import BongLive from '../bong/BongLive'

type Tab = 'so' | 'ngan-sach' | 'co-dinh' | 'heo-dat' | 'thong-ke'

export default function MoneyPage() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'so'
  const [month, setMonth] = useState(monthKey(new Date()))
  const monthDate = fromKey(`${month}-01`)
  const isNow = month === monthKey(new Date())

  const nav = (
    <div className="mb-3 flex items-center justify-between">
      <button className="rounded-full px-3 py-1 text-xl" aria-label="Tháng trước" onClick={() => setMonth(monthKey(addMonths(monthDate, -1)))}>
        ‹
      </button>
      <span className="font-extrabold">{isNow ? 'Tháng này' : `Tháng ${format(monthDate, 'M/yyyy')}`}</span>
      <button className="rounded-full px-3 py-1 text-xl disabled:opacity-30" aria-label="Tháng sau" disabled={isNow} onClick={() => setMonth(monthKey(addMonths(monthDate, 1)))}>
        ›
      </button>
    </div>
  )

  return (
    <SubPage title="Tiền 💰">
      <div className="mb-3">
        <BongLive page="money" pose="piggy-bank" size={64}>
          Ghi lại từng khoản nhỏ là em giúp mình giữ heo đất mập ú nha 🐷
        </BongLive>
      </div>
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={[
          { id: 'so', label: '📒 Sổ' },
          { id: 'ngan-sach', label: '🎯 Ngân sách' },
          { id: 'co-dinh', label: '🧾 Cố định' },
          { id: 'heo-dat', label: '🐷 Heo đất' },
          { id: 'thong-ke', label: '📊 Thống kê' },
        ]}
      />
      {tab === 'so' && (
        <>
          {nav}
          <Ledger month={month} />
        </>
      )}
      {tab === 'ngan-sach' && (
        <>
          {nav}
          <BudgetTab month={month} />
        </>
      )}
      {tab === 'co-dinh' && <BillsTab />}
      {tab === 'heo-dat' && <SavingsTab />}
      {tab === 'thong-ke' && (
        <>
          {nav}
          <StatsTab month={month} />
        </>
      )}
    </SubPage>
  )
}

/* ---------------- Sổ thu chi ---------------- */
function Ledger({ month }: { month: string }) {
  const txs = useMonthTx(month)
  const [edit, setEdit] = useState<Transaction | 'new' | null>(null)
  const v = useVoice()
  const { inc, out } = totals(txs ?? [])
  const byDay = useMemo(() => {
    const m = new Map<string, Transaction[]>()
    for (const t of txs ?? []) m.set(t.date, [...(m.get(t.date) ?? []), t])
    return [...m.entries()]
  }, [txs])
  return (
    <div className="grid gap-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="card px-2 py-3">
          <p className="text-[11px] font-bold text-ink-soft">Thu</p>
          <p className="text-[15px] font-extrabold text-[#4fae86]">{shortMoney(inc)}</p>
        </div>
        <div className="card px-2 py-3">
          <p className="text-[11px] font-bold text-ink-soft">Chi</p>
          <p className="text-[15px] font-extrabold">{shortMoney(out)}</p>
        </div>
        <div className="card px-2 py-3">
          <p className="text-[11px] font-bold text-ink-soft">Còn</p>
          <p className="text-[15px] font-extrabold">{shortMoney(inc - out)}</p>
        </div>
      </div>
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Ghi khoản mới
      </button>
      {txs?.length === 0 && <Empty pose="piggy-bank" title="Tháng này chưa ghi khoản nào" sub={`Ghi ngay lúc vừa trả tiền là dễ nhớ nhất đó ${v.p}`} />}
      {byDay.map(([d, list]) => (
        <section key={d} className="card px-4 py-3">
          <div className="flex justify-between text-sm font-extrabold text-ink-soft">
            <span>{d === todayKey() ? 'Hôm nay' : prettyDate(d)}</span>
            <span>−{shortMoney(totals(list).out)}</span>
          </div>
          <ul className="divide-y divide-line">
            {list.map((t) => (
              <li key={t.id}>
                <button className="flex w-full items-center gap-3 py-2.5 text-left" onClick={() => setEdit(t)}>
                  <span className="text-2xl">{catIcon(t.category)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-bold">{t.note || t.category}</span>
                    {t.note && <span className="text-xs text-ink-soft">{t.category}</span>}
                  </span>
                  <span className={`shrink-0 font-extrabold ${t.type === 'in' ? 'text-[#4fae86]' : ''}`}>
                    {t.type === 'in' ? '+' : '−'}
                    {fmtMoney(t.amount)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <MoneySheet open={!!edit} tx={edit === 'new' ? null : edit} onClose={() => setEdit(null)} />
    </div>
  )
}

/* ---------------- Ngân sách ---------------- */
function BudgetTab({ month }: { month: string }) {
  const budget = useBudget(month)
  const txs = useMonthTx(month)
  const [editing, setEditing] = useState(false)
  const [raw, setRaw] = useState('')
  const v = useVoice()
  const { out } = totals(txs ?? [])
  const byCat = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of txs ?? []) if (t.type === 'out') m.set(t.category, (m.get(t.category) ?? 0) + t.amount)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [txs])
  if (budget === undefined) return null
  const ratio = budget ? out / budget : 0
  const left = (budget ?? 0) - out
  return (
    <div className="grid gap-3">
      {budget ? (
        <section className="card p-4">
          <div className="flex items-baseline justify-between">
            <h3 className="font-extrabold">Còn lại</h3>
            <button className="text-sm font-bold text-pink" onClick={() => (setRaw(String(budget)), setEditing(true))}>
              Sửa
            </button>
          </div>
          <p className="text-3xl font-extrabold">{fmtMoney(Math.max(0, left))}</p>
          <p className="mb-2 text-sm text-ink-soft">
            Đã tiêu {fmtMoney(out)} / {fmtMoney(budget)}
          </p>
          <Bar value={ratio} color={ratio >= 0.8 ? 'var(--warn)' : 'var(--pink)'} />
          {ratio >= 0.8 && (
            <p className="mt-3 rounded-2xl bg-warn-soft px-3 py-2 text-sm font-semibold">
              {ratio >= 1
                ? `Tháng này hơi quá tay xíu rồi nè ${v.p}. Không sao, tháng sau mình làm lại nha 🐷`
                : `Đã tới ${Math.round(ratio * 100)}% ngân sách rồi đó ${v.p}, mình chậm lại một chút nha 🐷`}
            </p>
          )}
        </section>
      ) : (
        <Empty pose="piggy-bank" title="Chưa đặt ngân sách tháng" sub="Đặt một con số để em giúp canh chừng nha" />
      )}
      {!budget && (
        <button className="btn btn-primary" onClick={() => (setRaw(''), setEditing(true))}>
          Đặt ngân sách
        </button>
      )}
      {byCat.length > 0 && (
        <section className="card p-4">
          <h3 className="mb-2 font-extrabold">Theo danh mục</h3>
          <div className="grid gap-2.5">
            {byCat.map(([c, n]) => (
              <div key={c}>
                <div className="flex justify-between text-[15px]">
                  <span className="font-bold">
                    {catIcon(c)} {c}
                  </span>
                  <span>{fmtMoney(n)}</span>
                </div>
                <div className="mt-1">
                  <Bar value={out ? n / out : 0} color="var(--lilac)" />
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <Sheet open={editing} onClose={() => setEditing(false)} title="Ngân sách tháng 🎯">
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const n = parseMoney(raw)
            if (!n) return
            await db.budgets.put({ month, amount: n })
            localStorage.removeItem(`dm-budget80-${month}`)
            toast('Đặt rồi nè, em canh giúp cho 🐷')
            setEditing(false)
          }}
        >
          <input className="field text-center text-3xl font-extrabold" inputMode="decimal" placeholder="vd: 5tr" value={raw} onChange={(e) => setRaw(e.target.value)} autoFocus />
          <p className="h-5 text-center text-sm font-bold text-ink-soft">{parseMoney(raw) ? fmtMoney(parseMoney(raw)) : ''}</p>
          <p className="text-center text-xs text-ink-soft">Áp dụng cho tháng này và các tháng sau (tới khi {v.p} đổi).</p>
          <button className="btn btn-primary">Lưu</button>
        </form>
      </Sheet>
    </div>
  )
}

/* ---------------- Khoản cố định ---------------- */
function BillsTab() {
  const bills = useLiveQuery(async () => (await db.fixedBills.toArray()).sort((a, b) => a.dayOfMonth - b.dayOfMonth), [])
  const [edit, setEdit] = useState<FixedBill | 'new' | null>(null)
  const mk = monthKey(new Date())
  const total = (bills ?? []).reduce((a, b) => a + b.amount, 0)
  return (
    <div className="grid gap-3">
      <BongSays pose="piggy-bank" size={64}>
        Tiền trọ, 4G, Claude Pro… mỗi tháng em nhắc trước 3 ngày nha. Tổng: <b>{fmtMoney(total)}</b>/tháng.
      </BongSays>
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Thêm khoản cố định
      </button>
      {bills?.length === 0 && <Empty pose="thinking" title="Chưa có khoản cố định nào" />}
      {bills && bills.length > 0 && (
        <ul className="card divide-y divide-line px-4">
          {bills.map((b) => {
            const paid = b.lastPaidMonth === mk
            const due = dueDate(b)
            const soon = !paid && due <= format(new Date(Date.now() + 3 * 864e5), 'yyyy-MM-dd')
            return (
              <li key={b.id} className="flex items-center gap-3 py-3">
                <button className="min-w-0 flex-1 text-left" onClick={() => setEdit(b)}>
                  <span className="block truncate font-bold">{b.name}</span>
                  <span className={`text-sm ${soon ? 'font-bold text-[#d9824e]' : 'text-ink-soft'}`}>
                    {fmtMoney(b.amount)} · ngày {b.dayOfMonth} hằng tháng{soon ? ' · sắp tới hạn' : ''}
                  </span>
                </button>
                <button
                  className="chip shrink-0"
                  aria-pressed={paid}
                  onClick={async () => {
                    if (paid) {
                      await db.fixedBills.update(b.id!, { lastPaidMonth: undefined })
                      return
                    }
                    await db.fixedBills.update(b.id!, { lastPaidMonth: mk })
                    await addTx({ type: 'out', amount: b.amount, category: 'Hoá đơn', note: b.name, date: todayKey() })
                    toast(`Trả ${b.name} xong rồi, em ghi vào sổ luôn nha 🧾`)
                  }}
                >
                  {paid ? '✓ Đã trả' : 'Trả rồi'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <BillSheet bill={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

function BillSheet({ bill, onClose }: { bill: FixedBill | 'new' | null; onClose: () => void }) {
  const b = bill && bill !== 'new' ? bill : null
  const [name, setName] = useState('')
  const [raw, setRaw] = useState('')
  const [day, setDay] = useState(5)
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!bill) return
    setName(b?.name ?? '')
    setRaw(b ? String(b.amount) : '')
    setDay(b?.dayOfMonth ?? 5)
  }, [bill]) // eslint-disable-line react-hooks/exhaustive-deps
  const amount = parseMoney(raw)
  return (
    <>
      <Sheet open={!!bill} onClose={onClose} title={b ? 'Sửa khoản cố định' : 'Khoản cố định mới'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!name.trim() || !amount) return
            const data = { name: name.trim(), amount, dayOfMonth: day }
            if (b) await db.fixedBills.update(b.id!, data)
            else await db.fixedBills.add(data)
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Tên (vd: Tiền trọ)" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus={!b} />
          <input className="field" inputMode="decimal" placeholder="Số tiền (vd: 2,5tr)" value={raw} onChange={(e) => setRaw(e.target.value)} />
          <p className="-mt-2 h-4 text-sm font-bold text-ink-soft">{amount ? fmtMoney(amount) : ''}</p>
          <label className="text-sm font-bold text-ink-soft">
            Ngày trả hằng tháng
            <select className="field mt-1 font-bold" value={day} onChange={(e) => setDay(Number(e.target.value))}>
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Ngày {d}
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" disabled={!name.trim() || !amount}>
            Lưu
          </button>
          {b && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá khoản này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá khoản cố định này?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.fixedBills.delete(b!.id!)
          onClose()
        }}
      />
    </>
  )
}

/* ---------------- Heo đất ---------------- */
function SavingsTab() {
  const goals = useLiveQuery(() => db.savingsGoals.toArray(), [])
  const [edit, setEdit] = useState<SavingsGoal | 'new' | null>(null)
  const [deposit, setDeposit] = useState<SavingsGoal | null>(null)
  const [raw, setRaw] = useState('')
  const v = useVoice()
  return (
    <div className="grid gap-3">
      <BongSays pose="piggy-bank" size={64}>
        Heo đất của em nè! Bỏ heo từng chút, đi du lịch, mua máy mới hay quỹ đầu tư đều được hết {v.p} ơi 🐷
      </BongSays>
      <button className="btn btn-primary" onClick={() => setEdit('new')}>
        + Mục tiêu tiết kiệm mới
      </button>
      {goals?.length === 0 && <Empty pose="piggy-bank" title="Chưa có heo đất nào" />}
      {goals?.map((g) => {
        const r = g.target ? g.saved / g.target : 0
        return (
          <section key={g.id} className="card p-4">
            <button className="flex w-full items-center gap-3 text-left" onClick={() => setEdit(g)}>
              <span className="text-3xl">{g.icon ?? '🐷'}</span>
              <span className="flex-1">
                <span className="block font-extrabold">{g.name}</span>
                <span className="text-sm text-ink-soft">
                  {fmtMoney(g.saved)} / {fmtMoney(g.target)}
                </span>
              </span>
              <span className="font-extrabold text-pink">{Math.round(r * 100)}%</span>
            </button>
            <div className="mt-2">
              <Bar value={r} color={r >= 1 ? 'var(--ok)' : 'var(--pink)'} />
            </div>
            {r >= 1 ? (
              <p className="mt-2 text-center font-bold">🎉 Đủ rồi! {v.P} giỏi quá trời luôn</p>
            ) : (
              <button className="btn btn-soft mt-3 w-full !py-2 text-sm" onClick={() => (setRaw(''), setDeposit(g))}>
                🪙 Bỏ heo
              </button>
            )}
          </section>
        )
      })}
      <Sheet open={!!deposit} onClose={() => setDeposit(null)} title={`Bỏ vào “${deposit?.name}”`}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const n = parseMoney(raw)
            if (!n || !deposit) return
            await db.savingsGoals.update(deposit.id!, {
              saved: deposit.saved + n,
              deposits: [...(deposit.deposits ?? []), { date: todayKey(), amount: n }],
            })
            toast(`Ủn ỉn! Thêm ${fmtMoney(n)} rồi 🐷✨`)
            setDeposit(null)
          }}
        >
          <input className="field text-center text-3xl font-extrabold" inputMode="decimal" placeholder="vd: 200k" value={raw} onChange={(e) => setRaw(e.target.value)} autoFocus />
          <p className="h-5 text-center text-sm font-bold text-ink-soft">{parseMoney(raw) ? fmtMoney(parseMoney(raw)) : ''}</p>
          <button className="btn btn-primary">Bỏ heo</button>
        </form>
      </Sheet>
      <GoalSheet goal={edit} onClose={() => setEdit(null)} />
    </div>
  )
}

const GOAL_ICONS = ['🐷', '✈️', '💻', '📱', '🏠', '📈', '🎓', '💍', '🎁', '🛵']

function GoalSheet({ goal, onClose }: { goal: SavingsGoal | 'new' | null; onClose: () => void }) {
  const g = goal && goal !== 'new' ? goal : null
  const [name, setName] = useState('')
  const [icon, setIcon] = useState('🐷')
  const [raw, setRaw] = useState('')
  const [saved, setSaved] = useState('')
  const [del, setDel] = useState(false)
  useEffect(() => {
    if (!goal) return
    setName(g?.name ?? '')
    setIcon(g?.icon ?? '🐷')
    setRaw(g ? String(g.target) : '')
    setSaved(g ? String(g.saved) : '')
  }, [goal]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Sheet open={!!goal} onClose={onClose} title={g ? 'Sửa heo đất' : 'Heo đất mới 🐷'}>
        <form
          className="grid gap-3"
          onSubmit={async (e) => {
            e.preventDefault()
            const target = parseMoney(raw)
            if (!name.trim() || !target) return
            const data = { name: name.trim(), icon, target, saved: parseMoney(saved) }
            if (g) await db.savingsGoals.update(g.id!, data)
            else await db.savingsGoals.add({ ...data, deposits: [] })
            onClose()
          }}
        >
          <input className="field font-bold" placeholder="Để dành cho… (vd: Đi Đà Lạt, Quỹ đầu tư)" value={name} onChange={(e) => setName(e.target.value)} maxLength={40} autoFocus={!g} />
          <div className="flex flex-wrap gap-2">
            {GOAL_ICONS.map((i) => (
              <button key={i} type="button" aria-pressed={icon === i} className={`h-10 w-10 rounded-2xl text-xl ${icon === i ? 'bg-pink' : 'bg-pink-soft'}`} onClick={() => setIcon(i)}>
                {i}
              </button>
            ))}
          </div>
          <label className="text-sm font-bold text-ink-soft">
            Mục tiêu
            <input className="field mt-1" inputMode="decimal" placeholder="vd: 10tr" value={raw} onChange={(e) => setRaw(e.target.value)} />
          </label>
          <label className="text-sm font-bold text-ink-soft">
            Đã có sẵn
            <input className="field mt-1" inputMode="decimal" placeholder="0" value={saved} onChange={(e) => setSaved(e.target.value)} />
          </label>
          <button className="btn btn-primary" disabled={!name.trim() || !parseMoney(raw)}>
            Lưu
          </button>
          {g && (
            <button type="button" className="btn btn-ghost" onClick={() => setDel(true)}>
              Xoá heo đất này
            </button>
          )}
        </form>
      </Sheet>
      <Confirm
        open={del}
        title="Xoá heo đất này?"
        okText="Xoá"
        danger
        onCancel={() => setDel(false)}
        onOk={async () => {
          setDel(false)
          await db.savingsGoals.delete(g!.id!)
          onClose()
        }}
      />
    </>
  )
}

/* ---------------- Thống kê ---------------- */
function StatsTab({ month }: { month: string }) {
  const txs = useMonthTx(month)
  const prevMonth = monthKey(addMonths(fromKey(`${month}-01`), -1))
  const prev = useMonthTx(prevMonth)
  const v = useVoice()
  const outs = (txs ?? []).filter((t) => t.type === 'out')
  const byCat = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of outs) m.set(t.category, (m.get(t.category) ?? 0) + t.amount)
    return [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value)
  }, [txs]) // eslint-disable-line react-hooks/exhaustive-deps
  const prevByCat = useMemo(() => {
    const m = new Map<string, number>()
    for (const t of prev ?? []) if (t.type === 'out') m.set(t.category, (m.get(t.category) ?? 0) + t.amount)
    return m
  }, [prev])
  const byMood = useMemo(
    () =>
      [...MOODS]
        .sort((a, b) => a.value - b.value)
        .map((m) => {
          const list = outs.filter((t) => t.moodAtTime === m.value)
          return { mood: m.value, label: m.label, total: list.reduce((a, t) => a + t.amount, 0), n: list.length, color: m.color }
        }),
    [txs], // eslint-disable-line react-hooks/exhaustive-deps
  )
  if (!txs || !prev) return null
  const out = totals(txs).out
  const prevOut = totals(prev).out
  if (!outs.length) return <Empty pose="piggy-bank" title="Tháng này chưa có khoản chi nào để thống kê" />
  const diff = out - prevOut
  const topMood = byMood.filter((m) => m.n > 0).sort((a, b) => b.total / b.n - a.total / a.n)[0]
  return (
    <div className="grid gap-3">
      <section className="card p-4">
        <h3 className="font-extrabold">Chi theo danh mục</h3>
        <div className="flex items-center gap-3">
          <div className="h-40 w-40 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={byCat} dataKey="value" innerRadius={38} outerRadius={70} paddingAngle={2} stroke="none" isAnimationActive={false}>
                  {byCat.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="grid flex-1 gap-1 text-sm">
            {byCat.map((c, i) => (
              <li key={c.name} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                <span className="flex-1 truncate font-bold">{c.name}</span>
                <span className="text-ink-soft">{Math.round((c.value / out) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="card p-4">
        <h3 className="font-extrabold">So với tháng trước</h3>
        <p className="mt-1 text-[15px]">
          Tổng chi <b>{fmtMoney(out)}</b>
          {prevOut > 0 && (
            <>
              {' '}
              —{' '}
              <span className={diff > 0 ? 'font-bold text-[#d9824e]' : 'font-bold text-[#4fae86]'}>
                {diff > 0 ? 'nhiều hơn' : 'ít hơn'} {fmtMoney(Math.abs(diff))}
              </span>
            </>
          )}
        </p>
        {prevOut > 0 && (
          <ul className="mt-2 grid gap-1 text-sm">
            {byCat.map((c) => {
              const p = prevByCat.get(c.name) ?? 0
              const d = c.value - p
              return (
                <li key={c.name} className="flex justify-between">
                  <span>
                    {catIcon(c.name)} {c.name}
                  </span>
                  <span className={d > 0 ? 'text-[#d9824e]' : 'text-[#4fae86]'}>
                    {d > 0 ? '▲' : d < 0 ? '▼' : '='} {shortMoney(Math.abs(d))}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section className="card p-4">
        <h3 className="font-extrabold">Chi tiêu theo mood</h3>
        <p className="text-sm text-ink-soft">Tổng tiền chi vào những ngày có mood đó</p>
        <div className="mt-2 h-40">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={byMood} margin={{ top: 6, right: 4, bottom: 0, left: -18 }}>
              <XAxis dataKey="label" tick={{ ...axisStyle, fontSize: 10 }} axisLine={false} tickLine={false} interval={0} />
              <YAxis tick={axisStyle} axisLine={false} tickLine={false} tickFormatter={shortMoney} />
              <RBar dataKey="total" radius={[8, 8, 8, 8]} maxBarSize={30} isAnimationActive={false}>
                {byMood.map((m) => (
                  <Cell key={m.mood} fill={m.color} />
                ))}
              </RBar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        {topMood && (
          <p className="mt-2 flex items-center gap-2 rounded-2xl bg-lilac-soft px-3 py-2 text-sm">
            <MoodFace mood={topMood.mood} size={26} />
            <span>
              Ngày <b>{topMood.label.toLowerCase()}</b> {v.p} hay chi nhiều nhất mỗi lần (~{shortMoney(topMood.total / topMood.n)}). Chỉ để mình biết thôi nha ♡
            </span>
          </p>
        )}
      </section>
    </div>
  )
}

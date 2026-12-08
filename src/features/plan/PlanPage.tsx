import { useSearchParams } from 'react-router-dom'
import { ComingSoon, PageTitle, Tabs } from '../../components/ui'

type Tab = 'lich' | 'viec' | 'thoi-quen' | 'inbox' | 'hoc-tap'

export default function PlanPage() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'lich'
  const labels: Record<Tab, [string, string, number]> = {
    lich: ['📅 Lịch', 'Lịch ngày/tuần/tháng', 2],
    viec: ['✅ Việc', 'Danh sách việc đầy đủ', 2],
    'thoi-quen': ['🔥 Thói quen', 'Thói quen và chuỗi', 2],
    inbox: ['📥 Inbox', 'Inbox / Brain dump', 2],
    'hoc-tap': ['📚 Học tập', 'Góc học tập', 3],
  }
  return (
    <div className="pop-in">
      <PageTitle>Sắp xếp</PageTitle>
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={(Object.keys(labels) as Tab[]).map((id) => ({ id, label: labels[id][0] }))}
      />
      <ComingSoon what={labels[tab][1]} batch={labels[tab][2]} />
    </div>
  )
}

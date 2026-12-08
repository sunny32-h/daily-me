import { useSearchParams } from 'react-router-dom'
import { PageTitle, Tabs } from '../../components/ui'
import CalendarTab from './CalendarTab'
import TasksTab from './TasksTab'
import HabitsTab from './HabitsTab'
import InboxTab from './InboxTab'
import StudyTab from '../study/StudyTab'

type Tab = 'lich' | 'viec' | 'thoi-quen' | 'inbox' | 'hoc-tap'

export default function PlanPage() {
  const [sp, setSp] = useSearchParams()
  const tab = (sp.get('tab') as Tab) || 'lich'
  return (
    <div className="pop-in">
      <PageTitle>Sắp xếp</PageTitle>
      <Tabs<Tab>
        value={tab}
        onChange={(t) => setSp({ tab: t }, { replace: true })}
        tabs={[
          { id: 'lich', label: '📅 Lịch' },
          { id: 'viec', label: '✅ Việc' },
          { id: 'thoi-quen', label: '🔥 Thói quen' },
          { id: 'inbox', label: '📥 Inbox' },
          { id: 'hoc-tap', label: '📚 Học tập' },
        ]}
      />
      {tab === 'lich' && <CalendarTab />}
      {tab === 'viec' && <TasksTab />}
      {tab === 'thoi-quen' && <HabitsTab />}
      {tab === 'inbox' && <InboxTab />}
      {tab === 'hoc-tap' && <StudyTab />}
    </div>
  )
}

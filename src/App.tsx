import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useSettings } from './db/settings'
import { useTheme } from './lib/theme'
import Onboarding from './features/onboarding/Onboarding'
import BottomNav from './components/BottomNav'
import { ToastHost } from './components/ui'
import TodayPage from './features/today/TodayPage'
import PlanPage from './features/plan/PlanPage'
import MemoriesPage from './features/memories/MemoriesPage'
import MorePage from './features/more/MorePage'
import SettingsPage from './features/settings/SettingsPage'
import JournalEntryPage from './features/journal/JournalEntryPage'
import SelfCarePage from './features/selfcare/SelfCarePage'
import Bong from './components/Bong'
import Reminders from './features/reminders/Reminders'

export default function App() {
  const settings = useSettings()
  useTheme(settings?.theme)

  if (!settings)
    return (
      <div className="flex min-h-dvh items-center justify-center">
        <Bong pose="hello" size={90} className="bob" />
      </div>
    )

  if (!settings.onboarded) return <Onboarding onDone={() => {}} />

  return (
    <HashRouter>
      <ToastHost />
      <Reminders />
      <main className="safe-top mx-auto min-h-dvh max-w-[480px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <Routes>
          <Route path="/" element={<TodayPage settings={settings} />} />
          <Route path="/sap-xep" element={<PlanPage />} />
          <Route path="/ky-niem" element={<MemoriesPage />} />
          <Route path="/nhat-ky/:date" element={<JournalEntryPage settings={settings} />} />
          <Route path="/khac" element={<MorePage />} />
          <Route path="/self-care" element={<SelfCarePage />} />
          <Route path="/cai-dat" element={<SettingsPage settings={settings} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <BottomNav />
    </HashRouter>
  )
}

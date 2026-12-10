import HolidayLayer, { useHolidaySync } from './features/holiday/HolidayLayer'
import { MusicSync } from './components/MusicButton'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { useSettings } from './db/settings'
import { useTheme } from './lib/theme'
import Onboarding from './features/onboarding/Onboarding'
import BottomNav from './components/BottomNav'
import { ToastHost } from './components/ui'
import AutoFiledNotice from './components/AutoFiledNotice'
import BongMoodSync from './components/BongMoodSync'
import { BongLookSync } from './lib/bongLook'
import { StudyTimerSync } from './features/study/studyTimer'
import StudyPill from './features/study/StudyPill'
import TodayPage from './features/today/TodayPage'
import PlanPage from './features/plan/PlanPage'
import MemoriesPage from './features/memories/MemoriesPage'
import MorePage from './features/more/MorePage'
import SettingsPage from './features/settings/SettingsPage'
import JournalEntryPage from './features/journal/JournalEntryPage'
import SelfCarePage from './features/selfcare/SelfCarePage'
import Bong from './components/Bong'
import Reminders from './features/reminders/Reminders'
import { lazy, Suspense, useEffect } from 'react'
import { startSync } from './sync/sync'
import ImportPage from './features/health/ImportPage'
import BadgeWatcher from './features/achievements/BadgeWatcher'

// Các trang có biểu đồ tải riêng để mở app nhanh hơn
const HealthPage = lazy(() => import('./features/health/HealthPage'))
const StepsGuide = lazy(() => import('./features/health/StepsGuide'))
const GymPage = lazy(() => import('./features/gym/GymPage'))
const MealsPage = lazy(() => import('./features/meals/MealsPage'))
const StudyRoom = lazy(() => import('./features/study/StudyRoom'))
const PeriodPage = lazy(() => import('./features/period/PeriodPage'))
const BodyDiaryPage = lazy(() => import('./features/body/BodyDiaryPage'))
const MoneyPage = lazy(() => import('./features/money/MoneyPage'))
const MediaPage = lazy(() => import('./features/media/MediaPage'))
const GoalsPage = lazy(() => import('./features/goals/GoalsPage'))
const PeoplePage = lazy(() => import('./features/people/PeoplePage'))
const AchievementsPage = lazy(() => import('./features/achievements/AchievementsPage'))
const ChatPage = lazy(() => import('./features/bong/ChatPage'))
const SummaryPage = lazy(() => import('./features/bong/SummaryPage'))
const NewsPage = lazy(() => import('./features/news/NewsPage'))
const PicksPage = lazy(() => import('./features/picks/PicksPage'))
const AskPage = lazy(() => import('./features/ask/AskPage'))
const GamesPage = lazy(() => import('./features/games/GamesPage'))
const GamePage = lazy(() => import('./features/games/GamePage'))

export default function App() {
  const settings = useSettings()
  useTheme(settings?.theme)
  useHolidaySync(settings)
  useEffect(() => startSync(), [])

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
      <AutoFiledNotice />
      <BongMoodSync />
      <BongLookSync />
      <StudyTimerSync />
      <StudyPill />
      <HolidayLayer />
      <MusicSync />
      <Reminders />
      <BadgeWatcher />
      <main className="safe-top mx-auto min-h-dvh max-w-[480px] px-4 pb-[calc(96px+env(safe-area-inset-bottom))]">
        <Suspense
          fallback={
            <div className="flex justify-center pt-24">
              <Bong pose="hello" size={72} className="bob" />
            </div>
          }
        >
        <Routes>
          <Route path="/" element={<TodayPage settings={settings} />} />
          <Route path="/sap-xep" element={<PlanPage />} />
          <Route path="/ky-niem" element={<MemoriesPage />} />
          <Route path="/nhat-ky/:date" element={<JournalEntryPage settings={settings} />} />
          <Route path="/khac" element={<MorePage />} />
          <Route path="/self-care" element={<SelfCarePage />} />
          <Route path="/cai-dat" element={<SettingsPage settings={settings} />} />
          <Route path="/suc-khoe" element={<HealthPage />} />
          <Route path="/buoc-chan" element={<StepsGuide />} />
          <Route path="/import" element={<ImportPage />} />
          <Route path="/gym" element={<GymPage />} />
          <Route path="/kinh-nguyet" element={<PeriodPage />} />
          <Route path="/body-diary" element={<BodyDiaryPage />} />
          <Route path="/tien" element={<MoneyPage />} />
          <Route path="/sach-phim" element={<MediaPage />} />
          <Route path="/muc-tieu" element={<GoalsPage />} />
          <Route path="/nguoi-quen" element={<PeoplePage />} />
          <Route path="/thanh-tich" element={<AchievementsPage />} />
          <Route path="/bong" element={<ChatPage />} />
          <Route path="/tong-ket" element={<SummaryPage />} />
          <Route path="/tin-tuc" element={<NewsPage />} />
          <Route path="/goi-y" element={<PicksPage />} />
          <Route path="/bong-hoi" element={<AskPage />} />
          <Route path="/an-uong" element={<MealsPage />} />
          <Route path="/hoc-cung-bong" element={<StudyRoom />} />
          <Route path="/tro-choi" element={<GamesPage />} />
          <Route path="/tro-choi/:id" element={<GamePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        </Suspense>
      </main>
      <BottomNav />
    </HashRouter>
  )
}

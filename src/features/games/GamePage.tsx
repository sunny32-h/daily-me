/** Trang chơi một trò: /tro-choi/:id */
import { Suspense } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { SubPage } from '../../components/ui'
import { gameById } from './catalog'

export default function GamePage() {
  const { id } = useParams()
  const g = gameById(id)
  if (!g) return <Navigate to="/tro-choi" replace />
  return (
    <SubPage title={`${g.emoji} ${g.name}`} back="/tro-choi">
      <Suspense fallback={<div className="h-[320px]" />}>
        {/* key: đổi trò là làm mới hoàn toàn */}
        <g.C key={g.id} />
      </Suspense>
    </SubPage>
  )
}

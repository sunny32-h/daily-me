import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App'
import { applyTheme } from './lib/theme'
import type { ThemeMode } from './db/settings'

// Đặt theme ngay từ đầu để không bị chớp trắng khi đang ở chế độ tối.
try {
  applyTheme((localStorage.getItem('dm-theme') as ThemeMode) || 'system')
} catch {
  applyTheme('system')
}

// Xin trình duyệt giữ dữ liệu lâu dài, hạn chế bị tự xoá.
navigator.storage?.persist?.().catch(() => {})

registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

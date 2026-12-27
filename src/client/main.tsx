import { MotionConfig } from 'motion/react'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import { Crash } from '@/components/Crash'
import { Toaster } from '@/components/ui/sonner'
import { applyTheme } from '@/lib/theme'
import { LocalApp, OnlineApp } from './screens/App'
import { Packs } from './screens/Packs'
import './index.css'

applyTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
    <MotionConfig reducedMotion="user">
    <BrowserRouter>
      <Routes>
        <Route path="/r/:code/*" element={<OnlineApp />} />
        <Route path="/packs" element={<Packs />} />
        <Route path="*" element={<LocalApp />} />
      </Routes>
    </BrowserRouter>
    </MotionConfig>
    </Crash>
    <Toaster position="top-center" richColors />
  </StrictMode>,
)

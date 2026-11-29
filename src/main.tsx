import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { DialogsProvider } from '@/components/Dialogs'
import { repo } from '@/data'
import { syncSharedTrips } from '@/data/sharedTrips'
import './index.css'
import App from './App.tsx'

// artifact 版:沙箱裡的網址不能拿來路由,改用記憶體路由
// 一般版:basename 跟著 base(GitHub Pages 在 /<repo>/ 子路徑下)
const isArtifact = import.meta.env.MODE === 'artifact'
const Router = isArtifact ? MemoryRouter : BrowserRouter

// 一般版:把網站上公開的行程帶進本機(artifact 版資料在雲端,不需要)
if (!isArtifact) void syncSharedTrips(repo, import.meta.env.BASE_URL)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router basename={isArtifact ? undefined : import.meta.env.BASE_URL}>
      <DialogsProvider>
        <App />
      </DialogsProvider>
    </Router>
  </StrictMode>,
)

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, MemoryRouter } from 'react-router-dom'
import { DialogsProvider } from '@/components/Dialogs'
import './index.css'
import App from './App.tsx'

// artifact 版:沙箱裡的網址不能拿來路由,改用記憶體路由
// 一般版:basename 跟著 base(GitHub Pages 在 /<repo>/ 子路徑下)
const isArtifact = import.meta.env.MODE === 'artifact'
const Router = isArtifact ? MemoryRouter : BrowserRouter

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router basename={isArtifact ? undefined : import.meta.env.BASE_URL}>
      <DialogsProvider>
        <App />
      </DialogsProvider>
    </Router>
  </StrictMode>,
)

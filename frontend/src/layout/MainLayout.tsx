import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import Navbar from './Navbar'
import Sidebar from './Sidebar'
import AppFooter from './AppFooter'
import { FloatingChatButton } from '@/components/chatbot/FloatingChatButton'

export default function MainLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground transition-colors duration-200">
      <Navbar onOpenMobileSidebar={() => setMobileSidebarOpen(true)} />

      <div className="flex flex-1 min-h-0">
        <Sidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
          mobileOpen={mobileSidebarOpen}
          onCloseMobile={() => setMobileSidebarOpen(false)}
        />

        <div className="flex-1 flex flex-col min-w-0">
          <main className="flex-1 min-w-0 overflow-y-auto">
            <Outlet />
          </main>
          <AppFooter />
        </div>
      </div>

      <FloatingChatButton />
    </div>
  )
}

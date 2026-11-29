import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  LayoutDashboard,
  MapPin,
  Users,
  Home,
  Calendar,
  MessageSquare,
  Trophy,
  Bell,
  User,
  Settings,
  Shield,
  Wind,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
  X,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'

interface SidebarProps {
  collapsed: boolean
  onToggleCollapse: () => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

interface NavGroup {
  id: string
  label: string
  items: {
    label: string
    path: string
    icon: React.ComponentType<{ className?: string }>
  }[]
}

export default function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const location = useLocation()
  const { user } = useAuthStore()

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    monitoring: true,
    household: true,
    community: false,
    account: false,
  })

  const toggleGroup = (id: string) => {
    setOpenGroups((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  const navGroups: NavGroup[] = [
    {
      id: 'monitoring',
      label: 'Air Monitoring',
      items: [
        { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
        { label: 'Pollution Map', path: '/map', icon: MapPin },
      ],
    },
    {
      id: 'household',
      label: 'Household & Care',
      items: [
        { label: 'Family Protection', path: '/family', icon: Users },
        { label: 'Indoor Guide', path: '/indoor', icon: Home },
        { label: 'Daily Planner', path: '/planner', icon: Calendar },
        { label: 'Air Assistant', path: '/chat', icon: MessageSquare },
      ],
    },
    {
      id: 'community',
      label: 'Goals & Alerts',
      items: [
        { label: 'Challenges', path: '/challenges', icon: Trophy },
        { label: 'Notifications', path: '/notifications', icon: Bell },
      ],
    },
    {
      id: 'account',
      label: 'Account',
      items: [
        { label: 'My Profile', path: '/profile', icon: User },
        { label: 'Preferences', path: '/settings', icon: Settings },
        ...(user?.role === 'ADMIN'
          ? [{ label: 'Admin Console', path: '/admin', icon: Shield }]
          : []),
        { label: 'Home Overview', path: '/', icon: Wind },
      ],
    },
  ]

  const renderLinks = (isCollapsedDesktop: boolean) => (
    <div className="flex-1 overflow-y-auto px-2.5 py-4 space-y-3">
      {navGroups.map((group) => {
        const isGroupOpen = openGroups[group.id] ?? true
        const hasActiveChild = group.items.some((item) => location.pathname === item.path)

        return (
          <div key={group.id} className="space-y-1">
            {!isCollapsedDesktop && (
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground rounded-md transition-colors"
              >
                <span className={hasActiveChild ? 'text-brand-green-700 dark:text-brand-green-400' : ''}>
                  {group.label}
                </span>
                {isGroupOpen || hasActiveChild ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5" />
                )}
              </button>
            )}

            {(isCollapsedDesktop || isGroupOpen || hasActiveChild) && (
              <div className={`space-y-0.5 ${!isCollapsedDesktop ? 'pl-1' : ''}`}>
                {group.items.map((item) => {
                  const Icon = item.icon
                  const isActive = location.pathname === item.path
                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      onClick={onCloseMobile}
                      title={isCollapsedDesktop ? item.label : undefined}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                        isCollapsedDesktop ? 'justify-center px-2' : ''
                      } ${
                        isActive
                          ? 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-950/60 dark:text-brand-green-300 font-semibold shadow-xs'
                          : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-brand-green-600 dark:text-brand-green-400' : ''
                        }`}
                      />
                      {!isCollapsedDesktop && <span className="truncate">{item.label}</span>}
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-border bg-card/80 backdrop-blur-sm transition-all duration-200 sticky top-14 h-[calc(100vh-3.5rem)] ${
          collapsed ? 'w-16' : 'w-60'
        }`}
      >
        {renderLinks(collapsed)}

        <div className="p-2.5 border-t border-border flex items-center justify-between gap-2">
          {!collapsed && user && (
            <Link
              to="/profile"
              className="flex items-center gap-2 min-w-0 flex-1 px-1.5 py-1 rounded-lg hover:bg-muted/60 transition-colors"
            >
              <div className="w-7 h-7 rounded-full bg-brand-green-100 dark:bg-brand-green-900 text-brand-green-800 dark:text-brand-green-200 flex items-center justify-center font-bold text-xs shrink-0">
                {user.fullName?.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground truncate">{user.fullName}</p>
                <p className="text-[10px] text-muted-foreground truncate">Manage account</p>
              </div>
            </Link>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors mx-auto"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-68 max-w-[82vw] bg-card border-r border-border h-full flex flex-col shadow-xl">
            <div className="flex items-center justify-between px-4 h-14 border-b border-border">
              <span className="font-bold text-base text-brand-green-800 dark:text-brand-green-400">
                Navigation
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-muted-foreground hover:bg-muted"
                aria-label="Close navigation menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderLinks(false)}
          </aside>
        </div>
      )}
    </>
  )
}

import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  User,
  Bell,
  Settings,
  LogOut,
  Shield,
  LayoutDashboard,
  ChevronDown,
} from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/authApi'
import { notificationApi } from '@/api/notificationApi'
import ThemeToggle from '@/components/common/ThemeToggle'

interface ProfileMenuProps {
  showDashboardLink?: boolean
}

export default function ProfileMenu({ showDashboardLink = false }: ProfileMenuProps) {
  const { user, refreshToken, logout, isAuthenticated } = useAuthStore()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [unreadCount, setUnreadCount] = useState(0)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isAuthenticated) return
    let mounted = true
    const loadCount = async () => {
      try {
        const count = await notificationApi.getUnreadCount()
        if (mounted) setUnreadCount(count || 0)
      } catch {
        if (mounted) setUnreadCount(0)
      }
    }
    loadCount()
    const timer = setInterval(loadCount, 60000)
    return () => {
      mounted = false
      clearInterval(timer)
    }
  }, [isAuthenticated])

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    if (open) document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const handleLogout = async () => {
    setOpen(false)
    try {
      await authApi.logout(refreshToken || undefined)
    } catch {
      // Clear local session regardless
    } finally {
      logout()
      navigate('/')
    }
  }

  if (!user) return null

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full border border-border bg-card hover:bg-muted/70 transition-colors"
        aria-expanded={open}
        aria-label="Open profile menu"
      >
        <div className="relative w-8 h-8 rounded-full bg-brand-green-700 text-white flex items-center justify-center font-bold text-xs shrink-0">
          {user.fullName?.charAt(0).toUpperCase() || 'U'}
          {unreadCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-card" />
          )}
        </div>
        <span className="hidden sm:inline text-xs font-semibold text-foreground max-w-[120px] truncate">
          {user.fullName?.split(' ')[0] || 'Profile'}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 rounded-2xl bg-card border border-border shadow-xl z-50 overflow-hidden py-1.5">
          <div className="px-4 py-2.5 border-b border-border/70">
            <p className="text-sm font-semibold text-foreground truncate">{user.fullName}</p>
            <p className="text-[11px] text-muted-foreground truncate">{user.email}</p>
          </div>

          <div className="py-1">
            {showDashboardLink && (
              <Link
                to="/dashboard"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
              >
                <LayoutDashboard className="w-4 h-4 text-brand-green-600" />
                Dashboard
              </Link>
            )}

            <Link
              to="/profile"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
            >
              <User className="w-4 h-4 text-brand-green-600" />
              Profile & Account
            </Link>

            <Link
              to="/notifications"
              onClick={() => setOpen(false)}
              className="flex items-center justify-between px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
            >
              <span className="flex items-center gap-2.5">
                <Bell className="w-4 h-4 text-amber-500" />
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/settings"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
            >
              <Settings className="w-4 h-4 text-muted-foreground" />
              Preferences
            </Link>

            {user.role === 'ADMIN' && (
              <Link
                to="/admin"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/70 transition-colors"
              >
                <Shield className="w-4 h-4 text-sky-600" />
                Admin Console
              </Link>
            )}
          </div>

          <div className="px-3 py-1.5 border-t border-border/70 flex items-center justify-between">
            <span className="text-[11px] font-medium text-muted-foreground pl-1">Appearance</span>
            <ThemeToggle showLabel={true} className="!p-1.5 !rounded-lg" />
          </div>

          <div className="pt-1 border-t border-border/70">
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-destructive hover:bg-destructive/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

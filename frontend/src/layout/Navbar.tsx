import { Link } from 'react-router-dom'
import { Wind, Menu } from 'lucide-react'
import ProfileMenu from '@/components/common/ProfileMenu'

interface NavbarProps {
  onOpenMobileSidebar?: () => void
}

export default function Navbar({ onOpenMobileSidebar }: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 bg-card/90 backdrop-blur-md border-b border-border transition-colors h-14">
      <div className="h-full px-4 sm:px-6 flex items-center justify-between gap-4">
        {/* Left: Mobile Sidebar Toggle + Logo & App Name */}
        <div className="flex items-center gap-3 min-w-0">
          {onOpenMobileSidebar && (
            <button
              type="button"
              onClick={onOpenMobileSidebar}
              className="lg:hidden p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
              aria-label="Open navigation sidebar"
            >
              <Menu className="w-5 h-5" />
            </button>
          )}

          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-green-700 to-brand-green-500 flex items-center justify-center text-white shadow-xs group-hover:scale-105 transition-transform shrink-0">
              <Wind className="w-4 h-4" />
            </div>
            <div className="leading-tight">
              <span className="font-bold text-lg tracking-tight text-brand-green-800 dark:text-brand-green-400">
                Saans<span className="text-brand-sky-500">Saathi</span>
              </span>
            </div>
          </Link>
        </div>

        {/* Rightmost corner: Profile option */}
        <div className="flex items-center">
          <ProfileMenu />
        </div>
      </div>
    </header>
  )
}

import { Link } from 'react-router-dom'
import { Wind, Info } from 'lucide-react'
import { useState } from 'react'
import { useAuthStore } from '@/store/authStore'

const CURRENT_YEAR = new Date().getFullYear()

export default function AppFooter() {
  const [showNotice, setShowNotice] = useState(false)
  const { isAuthenticated } = useAuthStore()

  return (
    <footer className="border-t border-border bg-card/60 backdrop-blur-sm transition-colors mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-2">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-2 flex-wrap justify-center">
            <Wind className="w-4 h-4 text-brand-green-600 shrink-0" />
            <span className="font-semibold text-foreground">SaansSaathi</span>
            <span>© {CURRENT_YEAR}</span>
            <span className="text-border">|</span>
            <button
              type="button"
              onClick={() => setShowNotice((prev) => !prev)}
              className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
            >
              <Info className="w-3.5 h-3.5" />
              <span>Health Notice</span>
            </button>
          </div>

          <div className="flex items-center gap-4 flex-wrap justify-center">
            <Link to="/" className="hover:text-foreground transition-colors">
              Home
            </Link>
            {isAuthenticated && (
              <Link to="/profile" className="hover:text-foreground transition-colors">
                Profile
              </Link>
            )}
            <Link to="/about" className="hover:text-foreground transition-colors">
              About
            </Link>
            <Link to="/privacy" className="hover:text-foreground transition-colors">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground transition-colors">
              Terms
            </Link>
          </div>
        </div>

        {showNotice && (
          <p className="text-[11px] text-muted-foreground bg-muted/50 border border-border rounded-lg px-3 py-2 leading-relaxed">
            SaansSaathi follows India CPCB NAQI and WHO thresholds for environmental awareness only and does not provide medical advice. Live telemetry via Open-Meteo & OpenStreetMap.
          </p>
        )}
      </div>
    </footer>
  )
}

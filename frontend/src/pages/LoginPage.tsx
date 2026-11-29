import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Wind, Lock, Mail, ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import { authApi } from '@/api/authApi'
import { useAuthStore } from '@/store/authStore'
import ThemeToggle from '@/components/common/ThemeToggle'
import BackButton from '@/components/common/BackButton'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.')
      return
    }

    setIsSubmitting(true)
    try {
      const authData = await authApi.login({ email: email.trim(), password })
      setAuth(authData.user, authData.accessToken, authData.refreshToken)
      toast.success(`Welcome back, ${authData.user.fullName}!`)
      navigate('/dashboard')
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Sign in failed. Verify your registered email and password, or enroll a new account.'
      setErrorMsg(msg)
      toast.error(msg)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-background text-foreground px-4 py-12 relative transition-colors bg-cover bg-center"
      style={{ backgroundImage: "url('/images/bg-auth-breeze.jpg')" }}
    >
      <div className="absolute inset-0 bg-background/75 dark:bg-slate-950/85 backdrop-blur-[2px]" />

      <div className="absolute top-6 left-6 z-10">
        <BackButton variant="outline" />
      </div>
      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle />
      </div>

      <div className="relative z-10 max-w-4xl w-full grid grid-cols-1 md:grid-cols-12 bg-card/95 backdrop-blur-md rounded-3xl border border-border shadow-xl overflow-hidden">
        {/* Left Informational Poster Side */}
        <div className="hidden md:flex md:col-span-5 flex-col justify-between p-6 bg-emerald-950 text-white relative overflow-hidden">
          <img
            src="/images/poster-family-protection.jpg"
            alt="Protected Indian Household"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="relative z-10 space-y-2">
            <Link
              to="/"
              className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300 hover:bg-emerald-500/30 transition-colors"
              title="Go to Homepage"
            >
              <Wind className="w-5 h-5" />
            </Link>
            <h3 className="text-lg font-bold tracking-tight">
              <Link to="/" className="hover:underline">SaansSaathi</Link>
            </h3>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              Sign in with your enrolled account to access personalized household protection matrices, indoor assessments, and live atmospheric advisories.
            </p>
          </div>
          <div className="relative z-10 pt-6 border-t border-white/15 flex items-center gap-2 text-[11px] text-emerald-200">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>Your real home & family details stay securely in your profile</span>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="md:col-span-7 p-8 sm:p-10 space-y-6">
          <div className="text-center md:text-left">
            <Link
              to="/"
              className="md:hidden w-12 h-12 mx-auto rounded-xl bg-gradient-to-tr from-brand-green-700 to-brand-green-500 flex items-center justify-center text-white shadow-md mb-3"
              title="Go to Homepage"
            >
              <Wind className="w-7 h-7" />
            </Link>
            <h2 className="text-2xl font-bold tracking-tight">Sign in to SaansSaathi</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Access your enrolled household protection dashboard
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3 top-3 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3 top-3 text-muted-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  required
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-brand-green-600 hover:bg-brand-green-700 disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-brand-green-600/20 flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Authenticating...
                </>
              ) : (
                <>
                  Sign In <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="text-center md:text-left text-xs text-muted-foreground pt-4 border-t border-border">
            New to SaansSaathi?{' '}
            <Link to="/register" className="text-brand-green-600 font-semibold hover:underline">
              Enroll your household now
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Wind, Lock, Mail, User, MapPin, Phone, ArrowRight, Loader2, ShieldCheck } from 'lucide-react'
import { authApi } from '@/api/authApi'
import { useAuthStore } from '@/store/authStore'
import ThemeToggle from '@/components/common/ThemeToggle'
import BackButton from '@/components/common/BackButton'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { setAuth } = useAuthStore()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [city, setCity] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg(null)
    if (!fullName.trim() || !email.trim() || !password) {
      setErrorMsg('Please fill in your name, email address, and password.')
      return
    }

    setIsSubmitting(true)
    try {
      const authData = await authApi.register({
        fullName: fullName.trim(),
        email: email.trim(),
        password,
        city: city.trim() || undefined,
        phone: phone.trim() || undefined,
      })

      setAuth(authData.user, authData.accessToken, authData.refreshToken, true)
      toast.success('Enrollment successful! Let us set up your real location and household.')
      navigate('/onboarding', { state: { initialCity: city.trim() } })
    } catch (err: any) {
      const msg =
        err?.response?.data?.message ||
        'Registration failed. Ensure your email is valid and password has at least 8 characters.'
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
            src="/images/poster-clean-air-room.jpg"
            alt="Clean Air Household Refuge"
            className="absolute inset-0 w-full h-full object-cover opacity-35"
          />
          <div className="relative z-10 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-300">
              <Wind className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold tracking-tight">Enroll Your Household</h3>
            <p className="text-xs text-emerald-100/80 leading-relaxed">
              No pre-filled profiles or fake averages. Enter your real details once to unlock neighborhood telemetry, custom family precautions, and clean air schedules.
            </p>
          </div>
          <div className="relative z-10 pt-6 border-t border-white/15 flex items-center gap-2 text-[11px] text-emerald-200">
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-400" />
            <span>Step 1 of 2: Account Registration</span>
          </div>
        </div>

        {/* Right Enrollment Form */}
        <div className="md:col-span-7 p-8 sm:p-10 space-y-5">
          <div className="text-center md:text-left">
            <div className="md:hidden w-12 h-12 mx-auto rounded-xl bg-gradient-to-tr from-brand-green-700 to-brand-green-500 flex items-center justify-center text-white shadow-md mb-3">
              <Wind className="w-7 h-7" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">Create Your Account</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Enroll with your details to protect your family from air pollution
            </p>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 font-medium">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Full Name *
              </label>
              <div className="relative">
                <User className="w-5 h-5 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                  minLength={2}
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Your City / Town
                </label>
                <div className="relative">
                  <MapPin className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <input
                    type="text"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="e.g., Nashik, Delhi, Pune"
                    disabled={isSubmitting}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                  Phone (Optional)
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    disabled={isSubmitting}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase mb-1">
                Password *
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3 top-2.5 text-muted-foreground" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  required
                  minLength={8}
                  disabled={isSubmitting}
                  className="w-full pl-10 pr-4 py-2 rounded-lg border border-border bg-background focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-3 rounded-xl bg-brand-green-600 hover:bg-brand-green-700 disabled:opacity-60 text-white font-bold text-sm shadow-md shadow-brand-green-600/20 flex items-center justify-center gap-2 transition-all mt-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Creating Account...
                </>
              ) : (
                <>
                  Enroll &amp; Continue <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="text-center md:text-left text-xs text-muted-foreground pt-3 border-t border-border">
            Already enrolled?{' '}
            <Link to="/login" className="text-brand-green-600 font-semibold hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

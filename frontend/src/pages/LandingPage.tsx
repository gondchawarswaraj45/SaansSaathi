import { useState, useEffect, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import WindAnimation from '@/components/common/WindAnimation'
import ThemeToggle from '@/components/common/ThemeToggle'
import ProfileMenu from '@/components/common/ProfileMenu'
import AppFooter from '@/layout/AppFooter'
import { airQualityApi, type CityInfo } from '@/api/airQualityApi'
import { getAqiCategory } from '@/utils/aqi'
import { useAuthStore } from '@/store/authStore'
import {
  Wind,
  Users,
  Home,
  Calendar,
  MapPin,
  MessageSquare,
  Bell,
  Lock,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  AlertTriangle,
  Activity,
  Thermometer,
  Droplets,
  X,
  Navigation,
  Crosshair,
  Search,
  Loader2,
  ShieldCheck,
} from 'lucide-react'

interface LiveCityTelemetry {
  city: string
  stationName: string
  aqi: number | null
  category: string
  color: string
  dominantPollutant: string
  pm25: number | null
  pm10: number | null
  temp: number | null
  humidity: number | null
  advisory: string
  isLive: boolean
}

type InfoTab = 'inversion' | 'indoor' | 'features'

export default function LandingPage() {
  const navigate = useNavigate()
  const { isAuthenticated } = useAuthStore()

  const [cities, setCities] = useState<CityInfo[]>([])
  const [selectedCity, setSelectedCity] = useState<string>('')
  const [citySearchInput, setCitySearchInput] = useState<string>('')
  const [telemetry, setTelemetry] = useState<LiveCityTelemetry>({
    city: 'Detecting location…',
    stationName: 'Connecting to monitoring stations…',
    aqi: null,
    category: 'Syncing',
    color: '#64748B',
    dominantPollutant: '—',
    pm25: null,
    pm10: null,
    temp: null,
    humidity: null,
    advisory: 'Allow location access or pick any city to check real-time CPCB air quality.',
    isLive: false,
  })
  const [loadingCity, setLoadingCity] = useState(true)
  const [locationStatus, setLocationStatus] = useState<
    'PROMPT' | 'LOCATING' | 'GRANTED' | 'DENIED' | 'UNSUPPORTED'
  >('PROMPT')
  const [showLocationBanner, setShowLocationBanner] = useState(true)
  const [activeInfoTab, setActiveInfoTab] = useState<InfoTab>('inversion')
  const [openFaq, setOpenFaq] = useState<number | null>(0)
  const [lockedModalFeature, setLockedModalFeature] = useState<string | null>(null)

  const syncTelemetry = useCallback(
    async (params: { city?: string; lat?: number; lng?: number; displayCity?: string }) => {
      setLoadingCity(true)
      try {
        const d = await airQualityApi.getCurrent({
          city: params.city,
          lat: params.lat,
          lng: params.lng,
        })
        const aqiVal = d.aqi ?? 0
        const catInfo = getAqiCategory(aqiVal)
        const pm25Item = d.pollutants?.find((p) => p.code === 'PM2.5')
        const pm10Item = d.pollutants?.find((p) => p.code === 'PM10')

        setTelemetry({
          city: params.displayCity || d.locationName || params.city || 'Current Location',
          stationName: d.stationName || 'Live Atmospheric Grid',
          aqi: aqiVal,
          category: catInfo.label,
          color: catInfo.color,
          dominantPollutant: d.dominantPollutant || 'PM2.5',
          pm25: pm25Item ? pm25Item.value : null,
          pm10: pm10Item ? pm10Item.value : null,
          temp: d.weather?.temperature ?? null,
          humidity: d.weather?.humidity ?? null,
          advisory: catInfo.summary,
          isLive: d.isLive,
        })
      } catch {
        setTelemetry((prev) => ({
          ...prev,
          city: params.displayCity || params.city || 'Unavailable',
          stationName: 'Live telemetry momentarily unavailable',
          advisory: 'Could not reach atmospheric monitoring feed right now. Try selecting a city or refreshing.',
        }))
      } finally {
        setLoadingCity(false)
      }
    },
    []
  )

  const requestLocation = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setLocationStatus('UNSUPPORTED')
      return
    }
    setLocationStatus('LOCATING')
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords
        setLocationStatus('GRANTED')
        setShowLocationBanner(false)
        const resolvedName = await airQualityApi.reverseGeocode(latitude, longitude)
        const label = resolvedName || `Location (${latitude.toFixed(2)}, ${longitude.toFixed(2)})`
        setSelectedCity(label)
        await syncTelemetry({
          lat: latitude,
          lng: longitude,
          city: resolvedName || undefined,
          displayCity: label,
        })
      },
      () => {
        setLocationStatus('DENIED')
      },
      { timeout: 10000, maximumAge: 300000, enableHighAccuracy: true }
    )
  }, [syncTelemetry])

  // Load city catalog dynamically from backend and fetch initial telemetry without hardcoded defaults
  useEffect(() => {
    let active = true
    async function initLanding() {
      try {
        const catalog = await airQualityApi.getCities().catch(() => [])
        if (!active) return
        setCities(catalog || [])

        if (catalog && catalog.length > 0) {
          const initial = catalog[0]
          setSelectedCity(initial.name)
          await syncTelemetry({
            city: initial.name,
            lat: initial.latitude,
            lng: initial.longitude,
            displayCity: initial.name,
          })
        } else {
          await syncTelemetry({})
        }
      } catch {
        if (active) setLoadingCity(false)
      }
    }
    initLanding()
    return () => {
      active = false
    }
  }, [syncTelemetry])

  const handleCitySelect = (cityName: string) => {
    if (!cityName) return
    setLocationStatus('PROMPT')
    setSelectedCity(cityName)
    const matched = cities.find((c) => c.name === cityName)
    syncTelemetry({
      city: cityName,
      lat: matched?.latitude,
      lng: matched?.longitude,
      displayCity: cityName,
    })
  }

  const handleCitySearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (!citySearchInput.trim()) return
    const query = citySearchInput.trim()
    setLocationStatus('PROMPT')
    setSelectedCity(query)
    syncTelemetry({ city: query, displayCity: query })
  }

  const faqs = [
    {
      q: 'Why does morning smog peak between 6:00 AM and 10:00 AM?',
      a: 'Overnight ground cooling forms a cold air inversion layer trapped beneath warmer air aloft. Emissions from vehicles and dust stay near breathing height until midday sun warms the surface.',
    },
    {
      q: 'How does SaansSaathi compute AQI values?',
      a: 'All values follow the Central Pollution Control Board (CPCB) NAQI piecewise linear sub-index method across PM2.5, PM10, NO2, SO2, CO, and O3 concentrations.',
    },
    {
      q: 'What unlocks when I create an account?',
      a: 'Enrolling lets you save home locations, add real family health profiles, receive custom risk limits, run indoor ventilation audits, view the interactive station map, and follow hourly diurnal schedules.',
    },
  ]

  const memberFeatures = [
    {
      title: 'Family Health Matrix',
      desc: 'Add household members, age groups, and respiratory or cardiac sensitivities for tailored thresholds.',
      icon: Users,
      path: '/family',
    },
    {
      title: 'Diurnal Routine Planner',
      desc: 'Plan errands, school commutes, and exercise outside inversion peaks.',
      icon: Calendar,
      path: '/planner',
    },
    {
      title: 'Indoor Air Audit',
      desc: 'Evaluate cooking fuel, ventilation, and room volume to cut indoor smoke.',
      icon: Home,
      path: '/indoor',
    },
    {
      title: 'Geospatial Station Map',
      desc: 'Explore CPCB monitoring pins across Indian cities with station-level pollutants.',
      icon: MapPin,
      path: '/map',
    },
    {
      title: 'Air Quality Assistant',
      desc: 'Ask environmental questions grounded in live readings and your household profile.',
      icon: MessageSquare,
      path: '/chat',
    },
    {
      title: 'Briefings & Alerts',
      desc: 'Track custom threshold alerts and daily morning air briefings.',
      icon: Bell,
      path: '/notifications',
    },
  ]

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground font-sans antialiased">
      {/* Minimal Header: Logo & Name left, Account / Profile rightmost */}
      <header className="sticky top-0 z-30 bg-card/90 backdrop-blur-md border-b border-border h-14">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-brand-green-700 to-brand-green-500 flex items-center justify-center text-white shadow-xs">
              <Wind className="w-4 h-4" />
            </div>
            <span className="font-bold text-lg tracking-tight text-brand-green-800 dark:text-brand-green-400">
              Saans<span className="text-brand-sky-500">Saathi</span>
            </span>
          </Link>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <ProfileMenu showDashboardLink={true} />
            ) : (
              <>
                <ThemeToggle className="!p-1.5" />
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-border hover:bg-muted transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-brand-green-700 hover:bg-brand-green-800 text-white transition-colors"
                >
                  Create Account
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero with Wind Animation */}
        <section className="relative overflow-hidden border-b border-border bg-card/40 py-10 sm:py-14">
          <WindAnimation className="opacity-50 dark:opacity-30" />

          <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-green-50 dark:bg-brand-green-950/60 border border-brand-green-200 dark:border-brand-green-800 text-brand-green-800 dark:text-brand-green-300 text-xs font-semibold">
                <ShieldCheck className="w-3.5 h-3.5" />
                CPCB &amp; WHO Air Quality Guidance
              </div>

              <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight">
                Practical air quality protection for every member of your home.
              </h1>

              <p className="text-sm text-muted-foreground max-w-xl leading-relaxed">
                Check live outdoor pollution anywhere right below, or sign in to add your real family profiles, home ventilation details, and personalized daily schedules.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                {isAuthenticated ? (
                  <Link
                    to="/dashboard"
                    className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-brand-green-700 hover:bg-brand-green-800 text-white inline-flex items-center gap-2 transition-colors"
                  >
                    Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <>
                    <Link
                      to="/register"
                      className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-brand-green-700 hover:bg-brand-green-800 text-white inline-flex items-center gap-2 transition-colors"
                    >
                      Create Free Account <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    <Link
                      to="/login"
                      className="px-5 py-2.5 rounded-xl text-xs font-semibold border border-border bg-card hover:bg-muted transition-colors"
                    >
                      Sign In
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-border shadow-md">
                <img
                  src="/images/hero-clean-air.jpg"
                  alt="Fresh morning air across a tree-lined urban neighborhood"
                  className="w-full h-56 sm:h-64 object-cover"
                />
              </div>
            </div>
          </div>
        </section>

        {/* Compact Location Access Prompt */}
        {showLocationBanner && (
          <div className="bg-brand-green-50/70 dark:bg-brand-green-950/30 border-b border-border px-4 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-foreground/90">
                <Navigation className="w-4 h-4 text-brand-green-600 shrink-0" />
                <span>Share location access to load live air quality for your exact neighborhood.</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {locationStatus === 'GRANTED' ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-green-700 text-white font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> GPS Active
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={requestLocation}
                    disabled={locationStatus === 'LOCATING'}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-brand-green-700 hover:bg-brand-green-800 text-white font-semibold transition-colors"
                  >
                    <Crosshair className={`w-3.5 h-3.5 ${locationStatus === 'LOCATING' ? 'animate-spin' : ''}`} />
                    {locationStatus === 'LOCATING' ? 'Locating…' : 'Use My Location'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowLocationBanner(false)}
                  className="p-1 rounded-md text-muted-foreground hover:text-foreground"
                  aria-label="Dismiss location prompt"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Limited Public Telemetry Preview */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-brand-green-700 dark:text-brand-green-400">
                <Activity className="w-3.5 h-3.5" /> Public Air Preview
              </div>
              <h2 className="text-xl font-bold mt-0.5">Live City Air Quality Check</h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {cities.length > 0 && (
                <select
                  value={cities.some((c) => c.name === selectedCity) ? selectedCity : ''}
                  onChange={(e) => handleCitySelect(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium focus:outline-none"
                  aria-label="Select catalog city"
                >
                  <option value="" disabled>
                    Choose city…
                  </option>
                  {cities.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}

              <form onSubmit={handleCitySearch} className="relative flex items-center">
                <Search className="w-3.5 h-3.5 absolute left-2.5 text-muted-foreground" />
                <input
                  type="text"
                  value={citySearchInput}
                  onChange={(e) => setCitySearchInput(e.target.value)}
                  placeholder="Search city…"
                  className="pl-7 pr-3 py-1.5 rounded-lg border border-border bg-card text-xs w-40 focus:outline-none focus:ring-2 focus:ring-brand-green-500/40"
                />
              </form>

              <button
                type="button"
                onClick={requestLocation}
                disabled={locationStatus === 'LOCATING'}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold transition-colors"
              >
                <Crosshair className={`w-3.5 h-3.5 text-brand-green-600 ${locationStatus === 'LOCATING' ? 'animate-spin' : ''}`} />
                GPS
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 flex items-center gap-4">
                <div
                  className="w-20 h-20 rounded-2xl flex flex-col items-center justify-center text-white shrink-0 font-mono"
                  style={{ backgroundColor: telemetry.color }}
                >
                  {loadingCity && telemetry.aqi === null ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <span className="text-2xl font-extrabold leading-none">{telemetry.aqi ?? '—'}</span>
                  )}
                  <span className="text-[9px] uppercase tracking-wider mt-1 font-sans">CPCB AQI</span>
                </div>

                <div className="min-w-0 space-y-1">
                  <span
                    className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white"
                    style={{ backgroundColor: telemetry.color }}
                  >
                    {telemetry.category}
                  </span>
                  <h3 className="font-bold text-base truncate">{telemetry.city}</h3>
                  <p className="text-xs text-muted-foreground flex items-center gap-1 truncate">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    {telemetry.stationName}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-4 grid grid-cols-2 gap-2.5 text-xs">
                <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">PM2.5</span>
                  <span className="font-mono font-bold">{telemetry.pm25 ?? '—'} µg/m³</span>
                </div>
                <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                  <span className="text-[11px] text-muted-foreground block">PM10</span>
                  <span className="font-mono font-bold">{telemetry.pm10 ?? '—'} µg/m³</span>
                </div>
                <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Thermometer className="w-3 h-3" /> Temp
                  </span>
                  <span className="font-mono font-bold">{telemetry.temp ?? '—'} °C</span>
                </div>
                <div className="p-2.5 rounded-xl bg-muted/50 border border-border/60">
                  <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                    <Droplets className="w-3 h-3" /> Humidity
                  </span>
                  <span className="font-mono font-bold">{telemetry.humidity ?? '—'} %</span>
                </div>
              </div>

              <div className="lg:col-span-4 p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs space-y-1.5">
                <div className="font-bold flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> Public Advisory
                </div>
                <p className="text-[11px] text-foreground/85 leading-relaxed">{telemetry.advisory}</p>
                <div className="text-[10px] text-muted-foreground pt-1 border-t border-amber-500/20 flex justify-between">
                  <span>Dominant: {telemetry.dominantPollutant}</span>
                  <span>Live feed: {telemetry.isLive ? 'Active' : 'Syncing'}</span>
                </div>
              </div>
            </div>

            {!isAuthenticated && (
              <div className="pt-3 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>
                  Public preview includes ambient index only. Sign in for family risk thresholds, hourly trends, and home audits.
                </span>
                <Link
                  to="/login"
                  className="font-semibold text-brand-green-700 dark:text-brand-green-400 hover:underline inline-flex items-center gap-1 shrink-0"
                >
                  Sign In for Full Access <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </div>
        </section>

        {/* Nested Information & Protection Guides (Clean Tabbed Workspace) */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pb-14 space-y-6">
          <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
            {[
              { id: 'inversion' as InfoTab, label: 'How Smog Works & CPCB Scale' },
              { id: 'indoor' as InfoTab, label: 'Protection Guides & FAQ' },
              { id: 'features' as InfoTab, label: 'Member Capabilities' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveInfoTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  activeInfoTab === tab.id
                    ? 'bg-brand-green-700 text-white shadow-xs'
                    : 'bg-card border border-border text-muted-foreground hover:text-foreground'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeInfoTab === 'inversion' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
                <div className="lg:col-span-7 rounded-2xl overflow-hidden border border-border bg-card">
                  <img
                    src="/images/poster-inversion-smog.jpg"
                    alt="Morning atmospheric temperature inversion vs afternoon dispersion"
                    className="w-full h-56 sm:h-64 object-cover"
                  />
                </div>
                <div className="lg:col-span-5 space-y-3 text-xs">
                  <h3 className="text-base font-bold">Daily Smog Timing Window</h3>
                  <div className="p-3 rounded-xl bg-card border border-border space-y-1">
                    <div className="font-bold text-rose-600 dark:text-rose-400">06:00 AM – 10:00 AM · Peak Trapping</div>
                    <p className="text-muted-foreground">Cold surface air traps exhaust and dust near ground level. Keep windows closed.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-card border border-border space-y-1">
                    <div className="font-bold text-emerald-700 dark:text-emerald-400">01:00 PM – 03:30 PM · Safe Ventilation</div>
                    <p className="text-muted-foreground">Daytime warmth lifts the inversion lid. Ideal time for brief cross-ventilation.</p>
                  </div>
                  <div className="p-3 rounded-xl bg-card border border-border space-y-1">
                    <div className="font-bold text-amber-600 dark:text-amber-400">06:00 PM – 10:00 PM · Evening Accumulation</div>
                    <p className="text-muted-foreground">Evening rush hour and cooling air raise particulates again.</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
                {[
                  { range: '0 – 50', name: 'Good', color: '#55A630' },
                  { range: '51 – 100', name: 'Satisfactory', color: '#80B918' },
                  { range: '101 – 200', name: 'Moderate', color: '#FFB703' },
                  { range: '201 – 300', name: 'Poor', color: '#FB8500' },
                  { range: '301 – 400', name: 'Very Poor', color: '#D90429' },
                  { range: '401+', name: 'Severe', color: '#6B0504' },
                ].map((tier) => (
                  <div key={tier.name} className="p-3 rounded-xl bg-card border border-border space-y-1">
                    <div className="h-1.5 rounded-full" style={{ backgroundColor: tier.color }} />
                    <div className="font-bold">{tier.range}</div>
                    <div className="text-[11px] font-semibold" style={{ color: tier.color }}>
                      {tier.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeInfoTab === 'indoor' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {[
                  {
                    img: '/images/poster-clean-air-room.jpg',
                    title: 'Clean Air Room',
                    desc: 'Seal door gaps, avoid incense smoke indoors, and filter one primary bedroom cleanly.',
                  },
                  {
                    img: '/images/poster-family-protection.jpg',
                    title: 'Household Care',
                    desc: 'Track separate exposure thresholds for children, older adults, and sensitive individuals.',
                  },
                  {
                    img: '/images/poster-outdoor-commute.jpg',
                    title: 'N95 Commute Shield',
                    desc: 'Use fitted N95/FFP2 respirators during travel when outdoor AQI exceeds 200.',
                  },
                ].map((card) => (
                  <div key={card.title} className="rounded-2xl overflow-hidden bg-card border border-border">
                    <img src={card.img} alt={card.title} className="w-full h-40 object-cover" />
                    <div className="p-4 space-y-1">
                      <h3 className="text-sm font-bold">{card.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{card.desc}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2.5">
                {faqs.map((faq, idx) => (
                  <div key={idx} className="rounded-xl border border-border bg-card overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                      className="w-full p-3.5 text-left text-xs font-semibold flex items-center justify-between gap-4"
                    >
                      <span>{faq.q}</span>
                      {openFaq === idx ? (
                        <ChevronUp className="w-4 h-4 text-brand-green-600 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                    </button>
                    {openFaq === idx && (
                      <div className="px-3.5 pb-3.5 text-xs text-muted-foreground border-t border-border/60 pt-2">
                        {faq.a}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeInfoTab === 'features' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {memberFeatures.map((feat) => {
                const Icon = feat.icon
                return (
                  <button
                    key={feat.title}
                    type="button"
                    onClick={() => {
                      if (isAuthenticated) navigate(feat.path)
                      else setLockedModalFeature(feat.title)
                    }}
                    className="p-5 rounded-2xl bg-card border border-border hover:border-brand-green-500/40 text-left space-y-2 transition-colors flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="w-9 h-9 rounded-xl bg-brand-green-50 dark:bg-brand-green-950/60 text-brand-green-700 dark:text-brand-green-400 flex items-center justify-center">
                          <Icon className="w-4 h-4" />
                        </div>
                        {!isAuthenticated && <Lock className="w-3.5 h-3.5 text-amber-500" />}
                      </div>
                      <h3 className="text-sm font-bold">{feat.title}</h3>
                      <p className="text-xs text-muted-foreground leading-relaxed">{feat.desc}</p>
                    </div>
                    <span className="text-[11px] font-semibold text-brand-green-700 dark:text-brand-green-400 pt-2 inline-flex items-center gap-1">
                      {isAuthenticated ? 'Open Module' : 'Sign In to Access'} <ArrowRight className="w-3 h-3" />
                    </span>
                  </button>
                )
              })}
            </div>
          )}
        </section>
      </main>

      <AppFooter />

      {lockedModalFeature && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="w-full max-w-md p-6 rounded-2xl bg-card border border-border shadow-xl space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <Lock className="w-5 h-5 text-amber-500" />
                <div>
                  <h3 className="font-bold text-sm">Sign In Required</h3>
                  <p className="text-xs text-muted-foreground">{lockedModalFeature}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLockedModalFeature(null)}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              Enroll or sign in to save real household members, locations, and personalized routines in your account.
            </p>

            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setLockedModalFeature(null)
                  navigate('/login')
                }}
                className="flex-1 py-2 rounded-xl text-xs font-semibold bg-brand-green-700 hover:bg-brand-green-800 text-white transition-colors"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setLockedModalFeature(null)
                  navigate('/register')
                }}
                className="flex-1 py-2 rounded-xl text-xs font-semibold border border-border hover:bg-muted transition-colors"
              >
                Create Account
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

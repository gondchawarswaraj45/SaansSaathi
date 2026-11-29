import { useState, useEffect, useCallback } from 'react'
import { Link } from 'react-router-dom'
import { AIRecommendationCard } from '@/components/dashboard/AIRecommendationCard'
import {
  AlertTriangle,
  Users,
  MessageSquare,
  RefreshCw,
  MapPin,
  Clock,
  Thermometer,
  Droplets,
  Navigation,
  Info,
  Search,
  Crosshair,
  BookmarkCheck,
  Loader2,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
} from 'recharts'
import toast from 'react-hot-toast'
import { getAqiCategory } from '@/utils/aqi'
import { airQualityApi, type HourlyAqiPoint } from '@/api/airQualityApi'
import { locationApi, type UserLocation } from '@/api/locationApi'
import { familyApi } from '@/api/familyApi'
import { indoorApi } from '@/api/indoorApi'
import type { AqiData } from '@/types'

type DashboardTab = 'analytics' | 'guidance'

export default function DashboardPage() {
  const [aqiData, setAqiData] = useState<AqiData | null>(null)
  const [trendData, setTrendData] = useState<HourlyAqiPoint[]>([])
  const [savedLocations, setSavedLocations] = useState<UserLocation[]>([])
  const [activeLocationLabel, setActiveLocationLabel] = useState<string>('')
  const [cityQuery, setCityQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [memberCount, setMemberCount] = useState<number>(0)
  const [hasHomeAssessment, setHasHomeAssessment] = useState<boolean>(true)
  const [gpsCoords, setGpsCoords] = useState<{ lat: number; lng: number } | null>(null)

  const [showLocationTools, setShowLocationTools] = useState(false)
  const [showSetupItems, setShowSetupItems] = useState(false)
  const [activeTab, setActiveTab] = useState<DashboardTab>('analytics')

  const fetchTelemetry = useCallback(
    async (params: { city?: string; lat?: number; lng?: number; label?: string }) => {
      setIsRefreshing(true)
      try {
        const [current, history] = await Promise.all([
          airQualityApi.getCurrent({ city: params.city, lat: params.lat, lng: params.lng }),
          airQualityApi.getHourlyHistory({ city: params.city, lat: params.lat, lng: params.lng }),
        ])
        if (current) {
          setAqiData(current)
          setActiveLocationLabel(params.label || current.locationName)
        }
        if (history) setTrendData(history)
      } catch (err) {
        console.error('Failed to fetch live telemetry', err)
        toast.error('Could not sync live telemetry. Please try again.')
      } finally {
        setIsLoading(false)
        setIsRefreshing(false)
      }
    },
    []
  )

  useEffect(() => {
    async function initDashboard() {
      setIsLoading(true)
      try {
        const [locs, members, assessment] = await Promise.all([
          locationApi.getLocations().catch(() => []),
          familyApi.getMembers().catch(() => []),
          indoorApi.getLatestAssessment().catch(() => null),
        ])
        setSavedLocations(locs || [])
        setMemberCount((members || []).length)
        setHasHomeAssessment(!!assessment)

        const primary = locs?.find((l) => l.primary || l.isPrimary) || locs?.[0]
        if (primary) {
          setGpsCoords({ lat: primary.latitude, lng: primary.longitude })
          await fetchTelemetry({
            city: primary.name,
            lat: primary.latitude,
            lng: primary.longitude,
            label: primary.areaName || primary.name,
          })
        } else if ('geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(
            async (pos) => {
              const { latitude, longitude } = pos.coords
              setGpsCoords({ lat: latitude, lng: longitude })
              const resolved = await airQualityApi.reverseGeocode(latitude, longitude)
              await fetchTelemetry({
                lat: latitude,
                lng: longitude,
                city: resolved || undefined,
                label: resolved || 'Current Location',
              })
            },
            async () => {
              await fetchTelemetry({})
            },
            { timeout: 6000 }
          )
        } else {
          await fetchTelemetry({})
        }
      } catch {
        await fetchTelemetry({})
      }
    }
    initDashboard()
  }, [fetchTelemetry])

  const handleCitySearch = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cityQuery.trim()) return
    setGpsCoords(null)
    await fetchTelemetry({ city: cityQuery.trim(), label: cityQuery.trim() })
    setShowLocationTools(false)
  }

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Geolocation is not supported in your browser')
      return
    }
    setIsRefreshing(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        setGpsCoords({ lat: latitude, lng: longitude })
        const label = await airQualityApi.reverseGeocode(latitude, longitude)
        await fetchTelemetry({
          lat: latitude,
          lng: longitude,
          city: label || undefined,
          label: label || 'Current Location',
        })
        setShowLocationTools(false)
        toast.success('Updated to current GPS location')
      },
      (err) => {
        setIsRefreshing(false)
        toast.error('Location access denied: ' + err.message)
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  const handleSaveAsPrimaryHome = async () => {
    if (!aqiData) return
    try {
      await locationApi.addLocation({
        name: aqiData.locationName || activeLocationLabel || 'Home',
        areaName: activeLocationLabel || aqiData.locationName,
        latitude: aqiData.latitude,
        longitude: aqiData.longitude,
        isPrimary: true,
      })
      const locs = await locationApi.getLocations()
      setSavedLocations(locs || [])
      toast.success(`${activeLocationLabel || aqiData.locationName} saved as primary home location`)
    } catch {
      toast.error('Could not save location pin')
    }
  }

  const aqiValue = aqiData?.aqi ?? 0
  const categoryInfo = getAqiCategory(aqiValue)
  const dominantPollutant = aqiData?.dominantPollutant ?? 'PM2.5'
  const pollutants = aqiData?.pollutants ?? []
  const missingSetupCount =
    (savedLocations.length === 0 ? 1 : 0) + (memberCount === 0 ? 1 : 0) + (!hasHomeAssessment ? 1 : 0)

  if (isLoading && !aqiData) {
    return (
      <div className="page-container py-20 flex flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="w-8 h-8 animate-spin text-brand-green-600" />
        <p className="text-sm font-medium">Loading live telemetry for your location…</p>
      </div>
    )
  }

  return (
    <div className="page-container space-y-6 animate-fade-in pb-10">
      {/* Compact Header with Nested Location Switcher */}
      <div className="space-y-3 pb-3 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-brand-green-100 text-brand-green-800 dark:bg-brand-green-950 dark:text-brand-green-300 shrink-0">
              <MapPin className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-bold tracking-tight truncate">
                  {activeLocationLabel || aqiData?.locationName || 'Location Overview'}
                </h1>
                {aqiData?.isLive && (
                  <span className="inline-flex items-center text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    <span className="live-dot" /> LIVE
                  </span>
                )}
              </div>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5 truncate">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {aqiData?.stationName} • Updated {aqiData?.updatedAt || 'just now'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowLocationTools((prev) => !prev)}
              className="px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-brand-green-600" />
              Location
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showLocationTools ? 'rotate-180' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() =>
                fetchTelemetry({
                  city: aqiData?.locationName,
                  lat: gpsCoords?.lat ?? aqiData?.latitude,
                  lng: gpsCoords?.lng ?? aqiData?.longitude,
                  label: activeLocationLabel,
                })
              }
              className="p-2 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground transition-colors"
              title="Refresh telemetry"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-brand-green-600' : ''}`} />
            </button>
          </div>
        </div>

        {/* Collapsible Location Controls Drawer */}
        {showLocationTools && (
          <div className="p-3.5 rounded-2xl bg-card border border-border flex flex-wrap items-center gap-2.5 text-xs">
            {savedLocations.length > 0 && (
              <select
                value={activeLocationLabel}
                onChange={(e) => {
                  const chosen = savedLocations.find((l) => (l.areaName || l.name) === e.target.value)
                  if (chosen) {
                    fetchTelemetry({
                      city: chosen.name,
                      lat: chosen.latitude,
                      lng: chosen.longitude,
                      label: chosen.areaName || chosen.name,
                    })
                    setShowLocationTools(false)
                  }
                }}
                className="px-3 py-1.5 rounded-lg border border-border bg-background font-medium focus:outline-none"
              >
                {savedLocations.map((loc) => (
                  <option key={loc.id} value={loc.areaName || loc.name}>
                    {loc.primary || loc.isPrimary ? '★ ' : ''}
                    {loc.areaName || loc.name}
                  </option>
                ))}
              </select>
            )}

            <form onSubmit={handleCitySearch} className="relative flex items-center flex-1 min-w-[180px] max-w-xs">
              <Search className="w-3.5 h-3.5 absolute left-2.5 text-muted-foreground" />
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Search any city or town…"
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-brand-green-500/40"
              />
            </form>

            <button
              type="button"
              onClick={handleUseGps}
              className="px-3 py-1.5 rounded-lg border border-border bg-background hover:bg-muted font-semibold inline-flex items-center gap-1.5"
            >
              <Crosshair className="w-3.5 h-3.5 text-brand-green-600" /> Use GPS
            </button>

            {aqiData && (
              <button
                type="button"
                onClick={handleSaveAsPrimaryHome}
                className="px-3 py-1.5 rounded-lg bg-brand-green-700 hover:bg-brand-green-800 text-white font-semibold inline-flex items-center gap-1.5"
              >
                <BookmarkCheck className="w-3.5 h-3.5" /> Save as Primary
              </button>
            )}
          </div>
        )}
      </div>

      {/* Collapsible Household Setup Bar */}
      {missingSetupCount > 0 && (
        <div className="rounded-2xl border border-border bg-card overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setShowSetupItems((prev) => !prev)}
            className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-muted/40 transition-colors"
          >
            <span className="font-semibold text-foreground">
              Finish household setup ({missingSetupCount} item{missingSetupCount > 1 ? 's' : ''} remaining)
            </span>
            <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform ${showSetupItems ? 'rotate-180' : ''}`} />
          </button>

          {showSetupItems && (
            <div className="px-4 pb-3 pt-1 border-t border-border grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {savedLocations.length === 0 && (
                <button
                  type="button"
                  onClick={handleSaveAsPrimaryHome}
                  className="p-2.5 rounded-xl bg-muted/50 hover:bg-muted text-left font-medium text-brand-green-700 dark:text-brand-green-400"
                >
                  Save current location as Primary →
                </button>
              )}
              {memberCount === 0 && (
                <Link
                  to="/family"
                  className="p-2.5 rounded-xl bg-muted/50 hover:bg-muted font-medium text-brand-green-700 dark:text-brand-green-400"
                >
                  Enroll family profiles →
                </Link>
              )}
              {!hasHomeAssessment && (
                <Link
                  to="/indoor"
                  className="p-2.5 rounded-xl bg-muted/50 hover:bg-muted font-medium text-brand-green-700 dark:text-brand-green-400"
                >
                  Run indoor ventilation check →
                </Link>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hero AQI Gauge + Precautionary Advisory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              CPCB Air Quality Index
            </span>
            <span
              className="text-xs font-bold px-2.5 py-1 rounded-full text-white uppercase tracking-wider"
              style={{ backgroundColor: categoryInfo.color }}
            >
              {categoryInfo.label}
            </span>
          </div>

          <div className="flex items-center gap-5">
            <div
              className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl flex flex-col items-center justify-center text-white shrink-0"
              style={{
                backgroundColor: categoryInfo.color,
                boxShadow: `0 10px 24px -8px ${categoryInfo.color}66`,
              }}
            >
              <span className="font-mono text-4xl sm:text-5xl font-black tracking-tighter">
                {aqiValue}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-widest opacity-90 mt-1">
                CPCB AQI
              </span>
            </div>

            <div className="space-y-1 flex-1 min-w-0">
              <div className="text-xs font-semibold text-muted-foreground">Dominant Pollutant</div>
              <div className="text-2xl font-black text-foreground">{dominantPollutant}</div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Computed via official CPCB piecewise linear sub-indices.
              </p>
            </div>
          </div>

          <div className="pt-3 border-t border-border grid grid-cols-3 gap-2 text-center text-xs text-muted-foreground">
            <div className="flex items-center justify-center gap-1.5">
              <Thermometer className="w-4 h-4 text-amber-500" />
              <span>{aqiData?.weather?.temperature ?? '—'}°C</span>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <Droplets className="w-4 h-4 text-brand-sky-500" />
              <span>{aqiData?.weather?.humidity ?? '—'}%</span>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <Navigation className="w-4 h-4 text-brand-green-600 rotate-45" />
              <span>{aqiData?.weather?.windSpeed ?? '—'} km/h</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-aqi-poor" />
              <h2 className="text-base font-bold">Precautionary Advisory</h2>
            </div>
            <span className="text-[11px] text-muted-foreground">CPCB &amp; WHO Guidelines</span>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs sm:text-sm">
            <p className="font-semibold text-amber-900 dark:text-amber-200">{categoryInfo.summary}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Wind speed ({aqiData?.weather?.windSpeed ?? 0} km/h) and humidity ({aqiData?.weather?.humidity ?? 0}%) drive near-surface dispersion.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-muted/50 space-y-1">
              <span className="font-bold text-foreground block">Face Mask</span>
              <p className="text-muted-foreground">{categoryInfo.advisories.mask}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted/50 space-y-1">
              <span className="font-bold text-foreground block">Outdoor Activity</span>
              <p className="text-muted-foreground">{categoryInfo.advisories.outdoor}</p>
            </div>
            <div className="p-3 rounded-xl bg-muted/50 space-y-1">
              <span className="font-bold text-foreground block">Ventilation</span>
              <p className="text-muted-foreground">{categoryInfo.advisories.indoor}</p>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-between gap-3 flex-wrap text-xs">
            <Link
              to="/family"
              className="inline-flex items-center gap-1.5 font-semibold text-brand-green-700 dark:text-brand-green-400 hover:underline"
            >
              <Users className="w-4 h-4" /> Family Profiles ({memberCount})
            </Link>
            <Link
              to="/chat"
              className="px-3.5 py-1.5 rounded-xl bg-brand-green-700 hover:bg-brand-green-800 text-white font-semibold inline-flex items-center gap-1.5 transition-colors"
            >
              <MessageSquare className="w-3.5 h-3.5" /> Ask Air Assistant
            </Link>
          </div>
        </div>
      </div>

      {/* Nested Tabs for Charts / Pollutants vs Tailored Protocols */}
      <div className="space-y-4">
        <div className="flex items-center gap-2 border-b border-border pb-2">
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'analytics'
                ? 'bg-brand-green-700 text-white'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            }`}
          >
            24-Hour Curve &amp; Pollutants
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guidance')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
              activeTab === 'guidance'
                ? 'bg-brand-green-700 text-white'
                : 'text-muted-foreground hover:text-foreground hover:bg-muted/60'
            }`}
          >
            Daily Guidance &amp; Protocol
          </button>
        </div>

        {activeTab === 'analytics' && (
          <div className="space-y-5">
            <div className="p-5 sm:p-6 rounded-2xl bg-card border border-border shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold">24-Hour Diurnal Pollution Curve</h2>
                  <p className="text-xs text-muted-foreground">
                    Hourly CPCB particulate progression for {activeLocationLabel || aqiData?.locationName}.
                  </p>
                </div>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-aqi-poor inline-block" /> Poor (200)
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-xs bg-aqi-verypoor inline-block" /> Very Poor (300)
                  </span>
                </div>
              </div>

              <div className="h-60 w-full">
                {trendData.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="aqiGradient" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#E76F51" stopOpacity={0.55} />
                          <stop offset="95%" stopColor="#E76F51" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <XAxis dataKey="time" stroke="currentColor" opacity={0.6} tick={{ fontSize: 11, fill: 'currentColor' }} />
                      <YAxis domain={[0, 'auto']} stroke="currentColor" opacity={0.6} tick={{ fontSize: 11, fill: 'currentColor' }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#1E293B',
                          color: '#fff',
                          borderRadius: '10px',
                          border: 'none',
                          fontSize: '12px',
                        }}
                      />
                      <ReferenceLine y={200} stroke="#E76F51" strokeDasharray="3 3" />
                      <ReferenceLine y={300} stroke="#D62828" strokeDasharray="3 3" />
                      <Area
                        type="monotone"
                        dataKey="aqi"
                        stroke="#E76F51"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#aqiGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-muted-foreground">
                    Hourly chart data unavailable for this location right now.
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Criteria Pollutants Breakdown</h2>
                <span className="text-[11px] text-muted-foreground flex items-center gap-1">
                  <Info className="w-3.5 h-3.5" /> CPCB 24-hr standards
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {pollutants.map((item) => {
                  const isExceeded = item.value > item.safeLimit
                  const pct = Math.min(100, Math.round((item.value / item.safeLimit) * 100))
                  return (
                    <div
                      key={item.code}
                      className="p-3.5 rounded-2xl bg-card border border-border flex flex-col justify-between space-y-2"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-xs font-bold">{item.code}</span>
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                              isExceeded
                                ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                            }`}
                          >
                            {isExceeded ? 'Elevated' : 'Normal'}
                          </span>
                        </div>
                        <div className="mt-1.5 text-lg font-black font-mono">
                          {item.value}{' '}
                          <span className="text-[10px] font-normal text-muted-foreground">{item.unit}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${isExceeded ? 'bg-aqi-poor' : 'bg-aqi-good'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="flex justify-between text-[10px] text-muted-foreground">
                          <span>Safe: {item.safeLimit}</span>
                          <span>{pct}%</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'guidance' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
            <div className="lg:col-span-8">
              <AIRecommendationCard currentAqi={aqiValue} city={activeLocationLabel || aqiData?.locationName} />
            </div>
            <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-border bg-card relative min-h-[180px] flex items-end">
              <img
                src={aqiValue > 200 ? '/images/poster-outdoor-commute.jpg' : '/images/poster-clean-air-room.jpg'}
                alt="Visual advisory protocol"
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="relative z-10 w-full p-4 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-transparent text-white">
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300 block">
                  Recommended Focus
                </span>
                <p className="text-xs font-semibold">
                  {aqiValue > 200
                    ? 'Wear a well-fitted N95 respirator during outdoor travel today.'
                    : 'Cross-ventilate rooms briefly during warm afternoon dispersion.'}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

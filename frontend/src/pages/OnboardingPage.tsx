import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Users, MapPin, CheckCircle, ArrowRight, Crosshair, Loader2, HeartPulse } from 'lucide-react'
import toast from 'react-hot-toast'
import ThemeToggle from '@/components/common/ThemeToggle'
import BackButton from '@/components/common/BackButton'
import { airQualityApi, type CityInfo } from '@/api/airQualityApi'
import { locationApi } from '@/api/locationApi'
import { familyApi } from '@/api/familyApi'
import { useAuthStore } from '@/store/authStore'

export default function OnboardingPage() {
  const navigate = useNavigate()
  const routerLocation = useLocation()
  const { user, completeOnboarding } = useAuthStore()
  const initialCity = (routerLocation.state as { initialCity?: string } | null)?.initialCity || ''

  const [step, setStep] = useState(1)
  const [cities, setCities] = useState<CityInfo[]>([])
  const [cityInput, setCityInput] = useState(initialCity)
  const [areaName, setAreaName] = useState('')
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null)
  const [selectedCityId, setSelectedCityId] = useState<number | undefined>(undefined)
  const [locating, setLocating] = useState(false)

  // Step 2: Real Household & First Member Details
  const [familyName, setFamilyName] = useState('')
  const [addSelfAsMember, setAddSelfAsMember] = useState(true)
  const [ageGroup, setAgeGroup] = useState<'CHILD' | 'ADULT' | 'SENIOR'>('ADULT')
  const [sensitivity, setSensitivity] = useState<'NONE' | 'RESPIRATORY' | 'CARDIOVASCULAR' | 'BOTH'>('NONE')
  const [outdoorHours, setOutdoorHours] = useState(2)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    airQualityApi.getCities().then((list) => {
      if (list) setCities(list)
    }).catch(() => {})
  }, [])

  const handleUseGps = () => {
    if (!('geolocation' in navigator)) {
      toast.error('Geolocation is not supported in your browser.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        setCoords({ lat: latitude, lng: longitude })
        const label = await airQualityApi.reverseGeocode(latitude, longitude)
        if (label) {
          setAreaName(label)
          setCityInput(label.split(',').pop()?.trim() || label)
        } else {
          setAreaName(`GPS (${latitude.toFixed(3)}, ${longitude.toFixed(3)})`)
        }
        setSelectedCityId(undefined)
        toast.success('Current location detected!')
        setLocating(false)
      },
      (err) => {
        toast.error('Unable to read GPS location: ' + err.message)
        setLocating(false)
      },
      { timeout: 10000, enableHighAccuracy: true }
    )
  }

  const handleSelectPresetCity = (c: CityInfo) => {
    setCityInput(c.name)
    setAreaName(`${c.name}, ${c.state}`)
    setCoords({ lat: c.latitude, lng: c.longitude })
    setSelectedCityId(c.id)
  }

  const handleNextStep = async () => {
    if (!cityInput.trim() && !coords) {
      toast.error('Please detect your GPS location or enter/select your city.')
      return
    }

    // Resolve coordinates via live geocoding if user typed a custom town without selecting a preset
    if (!coords && cityInput.trim()) {
      setLocating(true)
      try {
        const matched = cities.find((c) => c.name.toLowerCase() === cityInput.trim().toLowerCase())
        if (matched) {
          setCoords({ lat: matched.latitude, lng: matched.longitude })
          setSelectedCityId(matched.id)
          if (!areaName) setAreaName(`${matched.name}, ${matched.state}`)
        } else {
          const aq = await airQualityApi.getCurrent({ city: cityInput.trim() })
          if (aq && aq.latitude && aq.longitude) {
            setCoords({ lat: aq.latitude, lng: aq.longitude })
            if (!areaName) setAreaName(aq.locationName || cityInput.trim())
          }
        }
      } catch {
        // Fallback: user can still proceed if backend resolved or let them pick
      } finally {
        setLocating(false)
      }
    }
    setStep(2)
  }

  const handleFinish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!familyName.trim()) {
      toast.error('Please enter your household or family group name.')
      return
    }

    setSaving(true)
    try {
      // 1. Save real primary location
      if (coords) {
        await locationApi.addLocation({
          name: cityInput.trim() || areaName.trim() || 'Home',
          areaName: areaName.trim() || cityInput.trim() || 'Primary Residence',
          latitude: coords.lat,
          longitude: coords.lng,
          cityId: selectedCityId,
          isPrimary: true,
        })
      }

      // 2. Save real household group name
      await familyApi.saveGroup(familyName.trim())

      // 3. Optionally enroll primary user profile into Family Protection Matrix
      if (addSelfAsMember && user?.fullName) {
        await familyApi.addMember({
          name: `${user.fullName} (Self)`,
          ageGroup,
          sensitiveCategory: sensitivity,
          dailyOutdoorHours: outdoorHours,
          exercisePreference: 'OUTDOOR',
        })
      }

      completeOnboarding()
      toast.success('Household setup saved! Loading your live dashboard…')
      navigate('/dashboard')
    } catch (err) {
      console.error('Onboarding save failed', err)
      toast.error('Could not save your onboarding details. Please check your connection.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="min-h-screen bg-background text-foreground flex items-center justify-center px-4 py-12 relative transition-colors bg-cover bg-center"
      style={{ backgroundImage: "url('/images/bg-auth-breeze.jpg')" }}
    >
      <div className="absolute inset-0 bg-background/75 dark:bg-slate-950/85 backdrop-blur-[2px]" />

      <div className="absolute top-6 left-6 z-10">
        <BackButton variant="outline" />
      </div>
      <div className="absolute top-6 right-6 z-10">
        <ThemeToggle />
      </div>

      <div className="relative z-10 max-w-2xl w-full bg-card/95 backdrop-blur-md border border-border rounded-3xl overflow-hidden shadow-xl">
        {/* Clean Poster Banner Header */}
        <div className="h-32 sm:h-36 w-full relative overflow-hidden bg-emerald-950">
          <img
            src="/images/hero-clean-air.jpg"
            alt="Clean Air Home Setup"
            className="w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent flex flex-col justify-end p-5 sm:px-8 text-white">
            <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              Household Onboarding
            </span>
            <h1 className="text-lg sm:text-xl font-bold">
              Personalize Your Live Telemetry &amp; Family Protection
            </h1>
          </div>
        </div>

        <div className="p-6 sm:p-8">
          {/* Progress bar */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                  step >= 1 ? 'bg-brand-green-600 text-white' : 'bg-muted text-muted-foreground'
                }`}
              >
                1
              </div>
              <span className="text-xs font-semibold">Real Location</span>
            </div>
            <div className="h-0.5 flex-1 mx-4 bg-border" />
            <div className="flex items-center gap-2">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${
                  step >= 2 ? 'bg-brand-green-600 text-white' : 'bg-muted text-muted-foreground'
                }`}
              >
                2
              </div>
              <span className="text-xs font-semibold">Household Details</span>
            </div>
          </div>

          {step === 1 ? (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold">Set Your Primary Home Location</h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Detect your GPS location or enter your real city so we fetch accurate ambient pollution readings for your neighborhood.
                </p>
              </div>

              <button
                type="button"
                onClick={handleUseGps}
                disabled={locating}
                className="w-full p-3.5 rounded-xl border border-brand-green-500/40 bg-brand-green-500/10 hover:bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-300 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {locating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Detecting exact GPS coordinates…
                  </>
                ) : (
                  <>
                    <Crosshair className="w-4 h-4" /> Detect My Current GPS Location
                  </>
                )}
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">
                    City / Town Name *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 absolute left-3 top-3 text-muted-foreground" />
                    <input
                      type="text"
                      value={cityInput}
                      onChange={(e) => {
                        setCityInput(e.target.value)
                        setCoords(null)
                        setSelectedCityId(undefined)
                      }}
                      placeholder="e.g., Pune, Delhi, Nagpur"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:ring-2 focus:ring-brand-green-600 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">
                    Locality / Area
                  </label>
                  <input
                    type="text"
                    value={areaName}
                    onChange={(e) => setAreaName(e.target.value)}
                    placeholder="e.g., Sector 14, Kothrud"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:ring-2 focus:ring-brand-green-600 focus:outline-none"
                  />
                </div>
              </div>

              {coords && (
                <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 shrink-0" />
                  <span>
                    Coordinates pinned: <strong>{coords.lat.toFixed(4)}, {coords.lng.toFixed(4)}</strong>
                  </span>
                </div>
              )}

              {cities.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[11px] font-semibold text-muted-foreground uppercase block">
                    Quick Pick from Indian Cities
                  </span>
                  <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                    {cities.slice(0, 14).map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleSelectPresetCity(c)}
                        className={`px-2.5 py-1 rounded-lg text-xs border transition-colors cursor-pointer ${
                          selectedCityId === c.id
                            ? 'bg-brand-green-600 text-white border-brand-green-600 font-semibold'
                            : 'bg-background border-border text-muted-foreground hover:bg-muted'
                        }`}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleNextStep}
                disabled={locating}
                className="w-full py-3.5 rounded-xl bg-brand-green-600 text-white font-bold flex items-center justify-center gap-2 hover:bg-brand-green-700 transition-colors shadow-md cursor-pointer"
              >
                Continue to Household Setup <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleFinish} className="space-y-5">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand-green-600" /> Household &amp; Personal Profile
                </h2>
                <p className="text-xs text-muted-foreground mt-1">
                  Enter your family or residence name and initial health sensitivity profile. You can add more members anytime.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase mb-1">
                  Household / Family Name *
                </label>
                <input
                  type="text"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  placeholder="Enter your family or residence name"
                  required
                  className="w-full px-4 py-2.5 rounded-xl border border-border bg-background text-foreground focus:ring-2 focus:ring-brand-green-600 focus:outline-none text-sm"
                />
              </div>

              <div className="p-4 rounded-2xl border border-border bg-muted/20 space-y-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <span className="text-xs font-bold text-foreground flex items-center gap-2">
                    <HeartPulse className="w-4 h-4 text-brand-green-600" />
                    Enroll myself ({user?.fullName || 'Primary Member'}) in Protection Matrix
                  </span>
                  <input
                    type="checkbox"
                    checked={addSelfAsMember}
                    onChange={(e) => setAddSelfAsMember(e.target.checked)}
                    className="w-4 h-4 accent-brand-green-600 rounded"
                  />
                </label>

                {addSelfAsMember && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/60">
                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground uppercase block mb-1">
                        Age Group
                      </label>
                      <select
                        value={ageGroup}
                        onChange={(e) => setAgeGroup(e.target.value as any)}
                        className="w-full px-2.5 py-2 rounded-lg border border-border bg-background text-xs"
                      >
                        <option value="CHILD">Child (&lt; 14 yrs)</option>
                        <option value="ADULT">Adult (15–59 yrs)</option>
                        <option value="SENIOR">Senior (60+ yrs)</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground uppercase block mb-1">
                        Health Sensitivity
                      </label>
                      <select
                        value={sensitivity}
                        onChange={(e) => setSensitivity(e.target.value as any)}
                        className="w-full px-2.5 py-2 rounded-lg border border-border bg-background text-xs"
                      >
                        <option value="NONE">None reported</option>
                        <option value="RESPIRATORY">Asthma / Respiratory</option>
                        <option value="CARDIOVASCULAR">Cardiac / BP</option>
                        <option value="BOTH">Respiratory + Cardiac</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-muted-foreground uppercase block mb-1">
                        Outdoor Hrs/Day
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={16}
                        value={outdoorHours}
                        onChange={(e) => setOutdoorHours(Number(e.target.value))}
                        className="w-full px-2.5 py-2 rounded-lg border border-border bg-background text-xs"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-5 py-3 rounded-xl border border-border text-xs font-bold hover:bg-muted transition-colors cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-3 rounded-xl bg-brand-green-600 text-white font-bold flex items-center justify-center gap-2 hover:bg-brand-green-700 transition-colors shadow-md cursor-pointer disabled:opacity-60"
                >
                  {saving ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" /> Saving Details...
                    </>
                  ) : (
                    <>
                      Save &amp; Launch Dashboard <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

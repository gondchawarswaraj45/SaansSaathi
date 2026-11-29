import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  User,
  MapPin,
  Lock,
  Trash2,
  Save,
  Plus,
  LocateFixed,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '@/store/authStore'
import { authApi } from '@/api/authApi'
import { locationApi, type UserLocation } from '@/api/locationApi'
import { airQualityApi, type CityInfo } from '@/api/airQualityApi'
import BackButton from '@/components/common/BackButton'

type ProfileTab = 'account' | 'locations' | 'security' | 'danger'

export default function ProfilePage() {
  const { user, setAuth, logout } = useAuthStore()
  const navigate = useNavigate()

  const [activeTab, setActiveTab] = useState<ProfileTab>('account')

  // Account fields
  const [fullName, setFullName] = useState(user?.fullName || '')
  const [email, setEmail] = useState(user?.email || '')
  const [phone, setPhone] = useState(user?.phone || '')
  const [savingProfile, setSavingProfile] = useState(false)

  // Locations state
  const [locations, setLocations] = useState<UserLocation[]>([])
  const [cities, setCities] = useState<CityInfo[]>([])
  const [loadingLocations, setLoadingLocations] = useState(false)
  const [newLocName, setNewLocName] = useState('')
  const [selectedCityId, setSelectedCityId] = useState<string>('')
  const [addingLocation, setAddingLocation] = useState(false)

  // Security state
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPassword, setSavingPassword] = useState(false)

  // Delete state
  const [deletePassword, setDeletePassword] = useState('')
  const [confirmDeleteChecked, setConfirmDeleteChecked] = useState(false)
  const [deletingAccount, setDeletingAccount] = useState(false)

  useEffect(() => {
    setFullName(user?.fullName || '')
    setEmail(user?.email || '')
    setPhone(user?.phone || '')
  }, [user])

  const loadLocationsData = async () => {
    setLoadingLocations(true)
    try {
      const [locs, catalog] = await Promise.all([
        locationApi.getLocations(),
        airQualityApi.getCities().catch(() => []),
      ])
      setLocations(locs || [])
      setCities(catalog || [])
    } catch {
      toast.error('Could not load saved locations')
    } finally {
      setLoadingLocations(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'locations') {
      loadLocationsData()
    }
  }, [activeTab])

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!fullName.trim() || !email.trim()) {
      toast.error('Full name and email are required')
      return
    }
    setSavingProfile(true)
    try {
      const res = await authApi.updateProfile({
        fullName: fullName.trim(),
        email: email.trim(),
        phone: phone.trim() || undefined,
      })
      setAuth(res.user, res.accessToken, res.refreshToken)
      toast.success('Profile updated successfully')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update profile')
    } finally {
      setSavingProfile(false)
    }
  }

  const handleAddCityLocation = async (e: React.FormEvent) => {
    e.preventDefault()
    const chosenCity = cities.find((c) => String(c.id) === selectedCityId)
    if (!chosenCity) {
      toast.error('Please select a city or use GPS detection')
      return
    }
    setAddingLocation(true)
    try {
      await locationApi.addLocation({
        name: newLocName.trim() || `${chosenCity.name} Residence`,
        areaName: chosenCity.state,
        latitude: chosenCity.latitude,
        longitude: chosenCity.longitude,
        cityId: chosenCity.id,
        isPrimary: locations.length === 0,
      })
      setNewLocName('')
      setSelectedCityId('')
      await loadLocationsData()
      toast.success(`Added ${chosenCity.name}`)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not save location')
    } finally {
      setAddingLocation(false)
    }
  }

  const handlePinCurrentGps = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported in this browser')
      return
    }
    setAddingLocation(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resolved = await airQualityApi.reverseGeocode(pos.coords.latitude, pos.coords.longitude)
          const live = await airQualityApi.getCurrent({
            city: resolved || undefined,
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          })
          await locationApi.addLocation({
            name: resolved || live.locationName || 'Current Location',
            areaName: live.stationName || 'GPS Coordinates',
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            isPrimary: locations.length === 0,
          })
          await loadLocationsData()
          toast.success('GPS location pinned')
        } catch {
          toast.error('Could not resolve GPS coordinates')
        } finally {
          setAddingLocation(false)
        }
      },
      () => {
        setAddingLocation(false)
        toast.error('Location permission denied')
      },
      { timeout: 10000 }
    )
  }

  const handleDeleteLocation = async (id: number) => {
    try {
      await locationApi.deleteLocation(id)
      setLocations((prev) => prev.filter((loc) => loc.id !== id))
      toast.success('Location removed')
    } catch {
      toast.error('Failed to remove location')
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) {
      toast.error('New password must be at least 8 characters')
      return
    }
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match')
      return
    }
    setSavingPassword(true)
    try {
      await authApi.changePassword({ currentPassword, newPassword })
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
      toast.success('Password updated successfully')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update password')
    } finally {
      setSavingPassword(false)
    }
  }

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!confirmDeleteChecked || !deletePassword) {
      toast.error('Please confirm deletion and enter your password')
      return
    }
    setDeletingAccount(true)
    try {
      await authApi.deleteAccount(deletePassword)
      logout()
      toast.success('Account deleted permanently')
      navigate('/')
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Incorrect password or deletion failed')
    } finally {
      setDeletingAccount(false)
    }
  }

  const tabs: { id: ProfileTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'account', label: 'Account Details', icon: User },
    { id: 'locations', label: 'Saved Locations', icon: MapPin },
    { id: 'security', label: 'Password', icon: Lock },
    { id: 'danger', label: 'Delete Account', icon: Trash2 },
  ]

  return (
    <div className="page-container max-w-4xl space-y-6 animate-fade-in">
      <BackButton />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-brand-green-700 text-white flex items-center justify-center font-bold text-lg shadow-xs shrink-0">
            {user?.fullName?.charAt(0).toUpperCase() || 'U'}
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">{user?.fullName || 'Your Account'}</h1>
            <p className="text-xs text-muted-foreground flex items-center gap-2 mt-0.5">
              <span>{user?.email}</span>
              <span>•</span>
              <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-3.5 h-3.5" /> {user?.role || 'USER'}
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Nested Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? tab.id === 'danger'
                    ? 'bg-destructive/10 text-destructive border border-destructive/30'
                    : 'bg-brand-green-50 text-brand-green-700 dark:bg-brand-green-950/60 dark:text-brand-green-300 border border-brand-green-200 dark:border-brand-green-800'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/60 border border-transparent'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'account' && (
        <form onSubmit={handleSaveProfile} className="bg-card border border-border rounded-2xl p-6 space-y-5 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-foreground">Personal Details</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Update your name, contact email, or mobile number.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-brand-green-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-brand-green-500/40"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Phone Number (Optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98XXXXXXXX"
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-brand-green-500/40"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-green-700 hover:bg-brand-green-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              {savingProfile ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'locations' && (
        <div className="space-y-5">
          <div className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold text-foreground">Saved Locations</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Manage pinned cities or GPS coordinates for personalized monitoring.
                </p>
              </div>
              <button
                type="button"
                onClick={handlePinCurrentGps}
                disabled={addingLocation}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold transition-colors self-start sm:self-auto"
              >
                <LocateFixed className="w-4 h-4 text-brand-green-600" />
                Use Current GPS
              </button>
            </div>

            {loadingLocations ? (
              <p className="text-xs text-muted-foreground py-4">Loading saved locations…</p>
            ) : locations.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 border border-dashed border-border rounded-xl text-center">
                No saved locations yet. Add a city below or pin your current GPS location.
              </p>
            ) : (
              <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
                {locations.map((loc) => (
                  <div key={loc.id} className="flex items-center justify-between gap-3 px-4 py-3 bg-background/50">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-foreground flex items-center gap-2 truncate">
                        {loc.name}
                        {(loc.primary || loc.isPrimary) && (
                          <span className="px-2 py-0.5 rounded-full bg-brand-green-100 dark:bg-brand-green-950 text-brand-green-700 dark:text-brand-green-300 text-[10px] font-bold">
                            Primary
                          </span>
                        )}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {loc.city?.name || loc.areaName || 'Pinned coordinates'} ({loc.latitude.toFixed(3)}, {loc.longitude.toFixed(3)})
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteLocation(loc.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors shrink-0"
                      title="Remove location"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleAddCityLocation} className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border">
              <select
                value={selectedCityId}
                onChange={(e) => setSelectedCityId(e.target.value)}
                className="px-3 py-2 rounded-xl border border-border bg-background text-xs"
              >
                <option value="">Select catalog city…</option>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}, {c.state}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={newLocName}
                onChange={(e) => setNewLocName(e.target.value)}
                placeholder="Label (e.g. Home, Office)"
                className="px-3 py-2 rounded-xl border border-border bg-background text-xs"
              />

              <button
                type="submit"
                disabled={addingLocation || !selectedCityId}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-brand-green-700 hover:bg-brand-green-800 text-white text-xs font-semibold transition-colors disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                Add Location
              </button>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <form onSubmit={handleChangePassword} className="bg-card border border-border rounded-2xl p-6 space-y-4 shadow-xs">
          <div>
            <h2 className="text-base font-bold text-foreground">Change Password</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Use at least 8 characters to keep your account protected.
            </p>
          </div>

          <div className="space-y-3 max-w-md">
            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Current Password
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-brand-green-700 hover:bg-brand-green-800 text-white text-xs font-semibold transition-colors disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              {savingPassword ? 'Updating…' : 'Update Password'}
            </button>
          </div>
        </form>
      )}

      {activeTab === 'danger' && (
        <form
          onSubmit={handleDeleteAccount}
          className="bg-card border border-destructive/30 rounded-2xl p-6 space-y-4 shadow-xs"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-bold text-destructive">Delete Account Permanently</h2>
              <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                This action permanently deletes your account, family members, indoor assessments, daily routines, saved locations, notifications, and chat history. This cannot be undone.
              </p>
            </div>
          </div>

          <div className="space-y-3 max-w-md pt-2">
            <label className="flex items-center gap-2.5 text-xs text-foreground cursor-pointer select-none">
              <input
                type="checkbox"
                checked={confirmDeleteChecked}
                onChange={(e) => setConfirmDeleteChecked(e.target.checked)}
                className="rounded border-border text-destructive focus:ring-destructive"
              />
              I understand that all my saved data will be permanently erased.
            </label>

            <div className="space-y-1">
              <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Confirm Password
              </label>
              <input
                type="password"
                required
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password to confirm"
                className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={deletingAccount || !confirmDeleteChecked || !deletePassword}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-destructive hover:bg-destructive/90 text-white text-xs font-semibold transition-colors disabled:opacity-50"
            >
              <Trash2 className="w-4 h-4" />
              {deletingAccount ? 'Deleting…' : 'Permanently Delete Account'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

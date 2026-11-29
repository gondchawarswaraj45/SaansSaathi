import { useState, useEffect } from 'react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import {
  Compass,
  Navigation,
  Info,
  Search,
  RefreshCw,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { mapApi, type MapStation } from '@/api/mapApi'
import { airQualityApi, type CityInfo } from '@/api/airQualityApi'
import { MapLegend } from '@/components/map/MapLegend'
import { StationPopupContent } from '@/components/map/StationPopupContent'
import BackButton from '@/components/common/BackButton'

// Helper component to programmatically pan/zoom map when city changes
function ChangeMapView({ coords, zoom }: { coords: [number, number]; zoom: number }) {
  const map = useMap()
  useEffect(() => {
    map.flyTo(coords, zoom, { duration: 1.5 })
  }, [coords, zoom, map])
  return null
}

const INDIA_OVERVIEW_CENTER: [number, number] = [22.5, 78.9]
const INDIA_OVERVIEW_ZOOM = 5

export default function MapPage() {
  const [stations, setStations] = useState<MapStation[]>([])
  const [cities, setCities] = useState<CityInfo[]>([])
  const [selectedCity, setSelectedCity] = useState('ALL')
  const [riskFilter, setRiskFilter] = useState<'ALL' | 'HIGH' | 'LOW'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [isLoading, setIsLoading] = useState(true)

  const [mapCenter, setMapCenter] = useState<[number, number]>(INDIA_OVERVIEW_CENTER)
  const [mapZoom, setMapZoom] = useState<number>(INDIA_OVERVIEW_ZOOM)
  const [userLocation, setUserLocation] = useState<[number, number] | null>(null)

  useEffect(() => {
    loadInitialData()
  }, [])

  const loadInitialData = async () => {
    setIsLoading(true)
    try {
      const [stationList, cityList] = await Promise.all([
        mapApi.getStations(),
        airQualityApi.getCities().catch(() => []),
      ])
      setStations(stationList || [])
      setCities(cityList || [])
    } catch (err) {
      console.error('Failed to load stations', err)
      toast.error('Could not fetch live monitoring stations')
    } finally {
      setIsLoading(false)
    }
  }

  const loadStations = async (city?: string) => {
    setIsLoading(true)
    try {
      const data = await mapApi.getStations(city)
      setStations(data || [])
    } catch (err) {
      console.error('Failed to load stations', err)
      toast.error('Could not fetch live monitoring stations')
    } finally {
      setIsLoading(false)
    }
  }

  const handleCityChange = (cityKey: string) => {
    setSelectedCity(cityKey)
    if (cityKey === 'ALL') {
      setMapCenter(INDIA_OVERVIEW_CENTER)
      setMapZoom(INDIA_OVERVIEW_ZOOM)
      return
    }
    const cityMatch = cities.find((c) => c.name === cityKey)
    if (cityMatch) {
      setMapCenter([cityMatch.latitude, cityMatch.longitude])
      setMapZoom(11)
      return
    }
    const stationMatch = stations.find((s) => s.cityName === cityKey)
    if (stationMatch) {
      setMapCenter([stationMatch.latitude, stationMatch.longitude])
      setMapZoom(11)
    }
  }

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      toast.error('Geolocation is not supported by your browser')
      return
    }

    toast.loading('Detecting your GPS coordinates...', { id: 'geo' })
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        toast.dismiss('geo')
        const lat = pos.coords.latitude
        const lng = pos.coords.longitude
        setUserLocation([lat, lng])
        setMapCenter([lat, lng])
        setMapZoom(13)
        toast.success('Centered map at your location!')
      },
      (err) => {
        toast.dismiss('geo')
        toast.error('Could not retrieve your location: ' + err.message)
      },
      { timeout: 10000 }
    )
  }

  // Create custom circular colored divIcon for Leaflet
  const createAqiIcon = (aqi: number, colorHex: string) => {
    return L.divIcon({
      className: 'custom-aqi-icon-wrapper',
      html: `
        <div style="
          background-color: ${colorHex};
          color: #ffffff;
          width: 44px;
          height: 44px;
          border-radius: 50%;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-weight: 800;
          font-size: 13px;
          border: 3px solid #ffffff;
          box-shadow: 0 4px 14px rgba(0,0,0,0.4);
          cursor: pointer;
          transition: transform 0.2s ease;
        ">
          <span style="line-height: 1;">${aqi}</span>
          <span style="font-size: 7px; font-family: sans-serif; font-weight: 700; opacity: 0.9; letter-spacing: 0.5px; text-transform: uppercase;">AQI</span>
        </div>
      `,
      iconSize: [44, 44],
      iconAnchor: [22, 22],
      popupAnchor: [0, -24],
    })
  }

  // User GPS Pin Icon
  const userPinIcon = L.divIcon({
    className: 'custom-user-pin',
    html: `
      <div style="
        background-color: #2563EB;
        color: #ffffff;
        width: 38px;
        height: 38px;
        border-radius: 50%;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 3px solid #ffffff;
        box-shadow: 0 0 0 6px rgba(37,99,235,0.3);
      ">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
          <circle cx="12" cy="12" r="10" />
          <polygon points="12 2 15 9 22 9 17 14 19 21 12 17 5 21 7 14 2 9 9 9 12 2" />
        </svg>
      </div>
    `,
    iconSize: [38, 38],
    iconAnchor: [19, 19],
  })

  // Filter stations based on city, search query, and risk filter
  const filteredStations = stations.filter((s) => {
    if (selectedCity !== 'ALL' && s.cityName) {
      if (!s.cityName.toLowerCase().includes(selectedCity.toLowerCase())) {
        return false
      }
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase()
      const matchName = s.name.toLowerCase().includes(q)
      const matchCity = s.cityName.toLowerCase().includes(q)
      const matchArea = s.areaName.toLowerCase().includes(q)
      if (!matchName && !matchCity && !matchArea) return false
    }
    if (riskFilter === 'HIGH') return s.aqi > 200
    if (riskFilter === 'LOW') return s.aqi <= 200
    return true
  })

  return (
    <div className="page-container space-y-6 animate-fade-in pb-10">
      <BackButton />
      {/* Page Header */}
      <div className="pb-3 border-b border-border flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground flex items-center gap-2.5">
            <Compass className="w-7 h-7 text-brand-green-600" />
            Interactive Air Quality Geospatial Map
          </h1>
          <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">
            Live observation telemetry from CPCB, SPCBs & OpenAQ ground monitoring stations across urban India.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={handleLocateMe}
            className="px-3.5 py-2 rounded-xl bg-card border border-border hover:bg-muted font-bold text-foreground flex items-center gap-1.5 shadow-sm transition-all"
          >
            <Navigation className="w-3.5 h-3.5 text-blue-600" />
            Locate Me
          </button>

          <button
            type="button"
            onClick={() => loadStations()}
            disabled={isLoading}
            className="p-2 rounded-xl bg-card border border-border hover:bg-muted text-foreground transition-all"
            title="Refresh Stations"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin text-brand-green-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Control Bar: City dropdown, Search box & Risk filter */}
      <div className="p-3.5 rounded-2xl bg-card border border-border shadow-xs flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2">
          <select
            value={selectedCity}
            onChange={(e) => handleCityChange(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-border bg-background text-xs font-semibold focus:outline-none"
            aria-label="Select city region"
          >
            <option value="ALL">All Active Regions</option>
            {cities.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value as 'ALL' | 'HIGH' | 'LOW')}
            className="px-3 py-1.5 rounded-xl border border-border bg-background text-xs font-semibold focus:outline-none"
            aria-label="Filter by AQI severity"
          >
            <option value="ALL">All Readings</option>
            <option value="HIGH">High Smog (&gt; 200)</option>
            <option value="LOW">Lower (&le; 200)</option>
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search station or area..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-border bg-background text-xs focus:outline-none focus:ring-2 focus:ring-brand-green-500"
          />
        </div>
      </div>

      {/* Map Container View */}
      <div className="rounded-3xl border border-border overflow-hidden bg-card shadow-md relative h-[580px] sm:h-[640px]">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          scrollWheelZoom={true}
          className="w-full h-full z-0"
        >
          <ChangeMapView coords={mapCenter} zoom={mapZoom} />

          {/* OpenStreetMap public tiles (100% free, no API key required) */}
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {/* User GPS Pin if located */}
          {userLocation && (
            <Marker position={userLocation} icon={userPinIcon}>
              <Popup>
                <div className="text-xs font-bold p-1">📍 You are here</div>
              </Popup>
            </Marker>
          )}

          {/* Monitoring Station Markers */}
          {filteredStations.map((station) => (
            <Marker
              key={station.id}
              position={[station.latitude, station.longitude]}
              icon={createAqiIcon(station.aqi, station.colorHex)}
            >
              <Popup className="custom-station-popup">
                <StationPopupContent station={station} />
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {/* Floating Map Legend (Bottom Right on desktop, Bottom Center on mobile) */}
        <div className="absolute bottom-4 right-4 z-20 max-w-sm hidden sm:block">
          <MapLegend />
        </div>

        {/* Top-left station counter badge */}
        <div className="absolute top-4 left-4 z-20 px-3 py-1.5 rounded-xl bg-card/90 backdrop-blur-md border border-border text-xs font-bold text-foreground shadow-sm">
          Showing {filteredStations.length} Active Stations
        </div>
      </div>

      {/* Mobile Legend Below Map */}
      <div className="sm:hidden">
        <MapLegend />
      </div>

      {/* Bottom Disclaimer Banner */}
      <div className="p-3.5 rounded-2xl bg-muted/40 border border-border flex items-center gap-2.5 text-xs text-muted-foreground">
        <Info className="w-4 h-4 text-brand-green-600 shrink-0" />
        <span>
          <strong>Observation Transparency:</strong> Markers represent discrete point observations from certified CPCB & State Pollution Control Board monitors. Air quality varies with micro-topography, highway proximity, and localized wind eddies.
        </span>
      </div>
    </div>
  )
}

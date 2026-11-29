import { axiosClient } from './axiosClient'
import type { AqiData } from '@/types'

export interface CityInfo {
  id: number
  name: string
  state: string
  country: string
  latitude: number
  longitude: number
}

export interface HourlyAqiPoint {
  time: string
  aqi: number
  pm25?: number
  pm10?: number
}

export const airQualityApi = {
  getCurrent: async (params?: { city?: string; lat?: number; lng?: number }) => {
    const res = await axiosClient.get<{ data: AqiData }>('/air-quality/current', { params })
    return res.data.data
  },

  getHourlyHistory: async (params?: { stationId?: number; city?: string; lat?: number; lng?: number }) => {
    const res = await axiosClient.get<{ data: HourlyAqiPoint[] }>('/air-quality/history', { params })
    return res.data.data
  },

  getCities: async () => {
    const res = await axiosClient.get<{ data: CityInfo[] }>('/air-quality/cities')
    return res.data.data
  },

  reverseGeocode: async (lat: number, lng: number): Promise<string | null> => {
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=12`
      )
      if (!resp.ok) return null
      const json = await resp.json()
      const addr = json?.address
      const area = addr?.suburb || addr?.neighbourhood || addr?.town || addr?.city || addr?.state_district
      const city = addr?.city || addr?.state_district || addr?.state
      if (area && city && area !== city) return `${area}, ${city}`
      return area || city || json?.display_name?.split(',')?.[0] || null
    } catch {
      return null
    }
  },
}

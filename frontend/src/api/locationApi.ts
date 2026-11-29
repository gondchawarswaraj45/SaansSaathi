import { axiosClient } from './axiosClient'
import type { CityInfo } from './airQualityApi'

export interface UserLocation {
  id: number
  name: string
  areaName?: string
  latitude: number
  longitude: number
  city?: CityInfo | null
  primary: boolean
  isPrimary?: boolean
  createdAt?: string
}

export interface UserLocationRequest {
  name: string
  areaName?: string
  latitude: number
  longitude: number
  cityId?: number
  isPrimary: boolean
}

export const locationApi = {
  getLocations: async () => {
    const res = await axiosClient.get<{ data: UserLocation[] }>('/locations')
    return res.data.data
  },

  addLocation: async (data: UserLocationRequest) => {
    const res = await axiosClient.post<{ data: UserLocation }>('/locations', data)
    return res.data.data
  },

  deleteLocation: async (id: number) => {
    const res = await axiosClient.delete(`/locations/${id}`)
    return res.data
  },
}

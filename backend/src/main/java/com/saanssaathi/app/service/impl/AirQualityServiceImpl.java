package com.saanssaathi.app.service.impl;

import com.saanssaathi.app.integration.AirQualityIntegrationService;
import com.saanssaathi.app.integration.WeatherIntegrationService;
import com.saanssaathi.app.model.dto.response.AirQualityResponse;
import com.saanssaathi.app.model.entity.City;
import com.saanssaathi.app.model.entity.MonitoringStation;
import com.saanssaathi.app.repository.CityRepository;
import com.saanssaathi.app.repository.MonitoringStationRepository;
import com.saanssaathi.app.service.AirQualityService;
import com.saanssaathi.app.service.AqiCalculationService;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class AirQualityServiceImpl implements AirQualityService {

    private final CityRepository cityRepository;
    private final MonitoringStationRepository stationRepository;
    private final AqiCalculationService aqiCalculationService;
    private final WeatherIntegrationService weatherService;
    private final AirQualityIntegrationService airQualityIntegrationService;

    @Override
    @Cacheable(value = "aqiCache", key = "'current_' + (#city != null ? #city : '') + '_' + (#lat != null ? T(Math).round(#lat * 100.0) : '') + '_' + (#lng != null ? T(Math).round(#lng * 100.0) : '')")
    public AirQualityResponse getCurrentAirQuality(String city, Double lat, Double lng) {
        String targetCity = (city != null && !city.isBlank()) ? city.trim() : null;
        Double latitude = lat;
        Double longitude = lng;

        if (latitude == null || longitude == null) {
            if (targetCity != null) {
                City cityEntity = resolveCityFromRepository(targetCity);
                if (cityEntity != null) {
                    latitude = cityEntity.getLatitude();
                    longitude = cityEntity.getLongitude();
                    targetCity = cityEntity.getName();
                } else {
                    AirQualityIntegrationService.GeoLocation geo = resolveGeocode(targetCity);
                    if (geo != null) {
                        latitude = geo.getLatitude();
                        longitude = geo.getLongitude();
                        targetCity = geo.getName();
                    }
                }
            }
        }

        if (latitude == null || longitude == null) {
            City fallbackCatalogCity = cityRepository.findAll().stream().findFirst().orElse(null);
            if (fallbackCatalogCity == null) {
                throw new IllegalArgumentException("Please provide a valid city name or enable location access.");
            }
            targetCity = fallbackCatalogCity.getName();
            latitude = fallbackCatalogCity.getLatitude();
            longitude = fallbackCatalogCity.getLongitude();
        } else if (targetCity == null) {
            targetCity = "Current Location";
        }

        AirQualityIntegrationService.LiveAirQualityData liveData =
                airQualityIntegrationService.fetchLiveAirQuality(latitude, longitude);
        WeatherIntegrationService.WeatherData weather =
                weatherService.fetchCurrentWeather(latitude, longitude);

        double pm25 = liveData.isLive() ? liveData.getPm25() : 0.0;
        double pm10 = liveData.isLive() ? liveData.getPm10() : 0.0;
        double no2 = liveData.isLive() ? liveData.getNo2() : 0.0;
        double so2 = liveData.isLive() ? liveData.getSo2() : 0.0;
        double co = liveData.isLive() ? liveData.getCoMg() : 0.0;
        double o3 = liveData.isLive() ? liveData.getO3() : 0.0;

        Map<String, Integer> subIndices = liveData.isLive() && liveData.getSubIndices() != null
                ? liveData.getSubIndices()
                : aqiCalculationService.calculateAllSubIndices(pm25, pm10, no2, so2, co, o3);

        int aqi = liveData.isLive() ? liveData.getAqi() : aqiCalculationService.calculateOverallAqi(subIndices);
        String dominant = liveData.isLive() ? liveData.getDominantPollutant()
                : aqiCalculationService.determineDominantPollutant(subIndices);
        String category = liveData.isLive() ? liveData.getCategory()
                : aqiCalculationService.getCategory(aqi).name();

        List<AirQualityResponse.PollutantItem> pollutants = List.of(
                AirQualityResponse.PollutantItem.builder().code("PM2.5").name("Fine Particulates").value(pm25).unit("µg/m³").safeLimit(60.0).subIndex(subIndices.getOrDefault("PM2.5", 0)).build(),
                AirQualityResponse.PollutantItem.builder().code("PM10").name("Inhalable Coarse Dust").value(pm10).unit("µg/m³").safeLimit(100.0).subIndex(subIndices.getOrDefault("PM10", 0)).build(),
                AirQualityResponse.PollutantItem.builder().code("NO2").name("Nitrogen Dioxide").value(no2).unit("µg/m³").safeLimit(80.0).subIndex(subIndices.getOrDefault("NO2", 0)).build(),
                AirQualityResponse.PollutantItem.builder().code("SO2").name("Sulphur Dioxide").value(so2).unit("µg/m³").safeLimit(80.0).subIndex(subIndices.getOrDefault("SO2", 0)).build(),
                AirQualityResponse.PollutantItem.builder().code("CO").name("Carbon Monoxide").value(co).unit("mg/m³").safeLimit(2.0).subIndex(subIndices.getOrDefault("CO", 0)).build(),
                AirQualityResponse.PollutantItem.builder().code("O3").name("Ground Ozone").value(o3).unit("µg/m³").safeLimit(100.0).subIndex(subIndices.getOrDefault("O3", 0)).build()
        );

        return AirQualityResponse.builder()
                .aqi(aqi)
                .category(category)
                .dominantPollutant(dominant)
                .locationName(targetCity)
                .stationName(targetCity + " Atmospheric Monitoring Grid")
                .latitude(latitude)
                .longitude(longitude)
                .updatedAt(LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm")))
                .isLive(liveData.isLive())
                .pollutants(pollutants)
                .weather(AirQualityResponse.WeatherInfo.builder()
                        .temperature(weather.getTemperature())
                        .humidity(weather.getHumidity())
                        .windSpeed(weather.getWindSpeed())
                        .windDirection(weather.getWindDirection())
                        .weatherCode(weather.getWeatherCode())
                        .build())
                .build();
    }

    @Override
    public List<MonitoringStation> getMonitoringStations(String city) {
        if (city != null) {
            return cityRepository.findByNameIgnoreCase(city)
                    .map(c -> stationRepository.findByCityId(c.getId()))
                    .orElseGet(stationRepository::findAll);
        }
        return stationRepository.findAll();
    }

    @Override
    public List<Map<String, Object>> getHourlyHistory(Long stationId) {
        return getHourlyHistory(stationId, null, null, null);
    }

    @Override
    public List<Map<String, Object>> getHourlyHistory(Long stationId, String city, Double lat, Double lng) {
        Double latitude = lat;
        Double longitude = lng;

        if ((latitude == null || longitude == null) && stationId != null) {
            MonitoringStation st = stationRepository.findById(stationId).orElse(null);
            if (st != null) {
                latitude = st.getLatitude();
                longitude = st.getLongitude();
            }
        }
        if ((latitude == null || longitude == null) && city != null && !city.isBlank()) {
            City c = resolveCityFromRepository(city.trim());
            if (c != null) {
                latitude = c.getLatitude();
                longitude = c.getLongitude();
            } else {
                AirQualityIntegrationService.GeoLocation geo = resolveGeocode(city);
                if (geo != null) {
                    latitude = geo.getLatitude();
                    longitude = geo.getLongitude();
                }
            }
        }
        if (latitude == null || longitude == null) {
            City fallbackCatalogCity = cityRepository.findAll().stream().findFirst().orElse(null);
            if (fallbackCatalogCity == null) {
                return List.of();
            }
            latitude = fallbackCatalogCity.getLatitude();
            longitude = fallbackCatalogCity.getLongitude();
        }

        AirQualityIntegrationService.LiveAirQualityData liveData =
                airQualityIntegrationService.fetchLiveAirQuality(latitude, longitude);
        if (liveData.isLive() && liveData.getHourlyHistory() != null) {
            return liveData.getHourlyHistory();
        }
        return List.of();
    }

    @Override
    public List<City> getAvailableCities() {
        return cityRepository.findAll();
    }

    private City resolveCityFromRepository(String rawCity) {
        City exact = cityRepository.findByNameIgnoreCase(rawCity).orElse(null);
        if (exact != null) return exact;
        if (rawCity.contains(",")) {
            String[] parts = rawCity.split(",");
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = parts[i].trim();
                if (!candidate.isBlank()) {
                    City matched = cityRepository.findByNameIgnoreCase(candidate).orElse(null);
                    if (matched != null) return matched;
                }
            }
        }
        return null;
    }

    private AirQualityIntegrationService.GeoLocation resolveGeocode(String rawCity) {
        AirQualityIntegrationService.GeoLocation geo = airQualityIntegrationService.geocodeCity(rawCity);
        if (geo != null) return geo;
        if (rawCity.contains(",")) {
            String[] parts = rawCity.split(",");
            for (int i = parts.length - 1; i >= 0; i--) {
                String candidate = parts[i].trim();
                if (!candidate.isBlank()) {
                    AirQualityIntegrationService.GeoLocation partial = airQualityIntegrationService.geocodeCity(candidate);
                    if (partial != null) return partial;
                }
            }
        }
        return null;
    }
}

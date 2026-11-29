package com.saanssaathi.app.integration;

import com.saanssaathi.app.service.AqiCalculationService;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Live Air Quality & Geocoding Integration Service backed by Open-Meteo public APIs.
 * Requires no API key and returns live particulate / trace-gas concentrations + 24h series.
 */
@Service
public class AirQualityIntegrationService {

    private static final Logger log = LoggerFactory.getLogger(AirQualityIntegrationService.class);

    private final RestClient aqiClient;
    private final RestClient geoClient;
    private final AqiCalculationService aqiCalculationService;

    public AirQualityIntegrationService(AqiCalculationService aqiCalculationService) {
        this.aqiCalculationService = aqiCalculationService;
        this.aqiClient = RestClient.builder()
                .baseUrl("https://air-quality-api.open-meteo.com/v1")
                .build();
        this.geoClient = RestClient.builder()
                .baseUrl("https://geocoding-api.open-meteo.com/v1")
                .build();
    }

    @Cacheable(value = "aqiCache", key = "'live_' + T(Math).round(#lat * 100.0) + '_' + T(Math).round(#lng * 100.0)")
    public LiveAirQualityData fetchLiveAirQuality(double lat, double lng) {
        try {
            Map response = aqiClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/air-quality")
                            .queryParam("latitude", lat)
                            .queryParam("longitude", lng)
                            .queryParam("current", "pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone")
                            .queryParam("hourly", "pm2_5,pm10")
                            .queryParam("timezone", "Asia/Kolkata")
                            .queryParam("forecast_days", 1)
                            .build())
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.containsKey("current")) {
                Map current = (Map) response.get("current");
                double pm25 = roundOneDecimal(getDouble(current, "pm2_5", 0.0));
                double pm10 = roundOneDecimal(getDouble(current, "pm10", 0.0));
                double no2 = roundOneDecimal(getDouble(current, "nitrogen_dioxide", 0.0));
                double so2 = roundOneDecimal(getDouble(current, "sulphur_dioxide", 0.0));
                double coUg = getDouble(current, "carbon_monoxide", 0.0);
                double coMg = Math.round((coUg / 1000.0) * 100.0) / 100.0;
                double o3 = roundOneDecimal(getDouble(current, "ozone", 0.0));

                Map<String, Integer> subIndices = aqiCalculationService.calculateAllSubIndices(
                        pm25, pm10, no2, so2, coMg, o3);
                int aqi = aqiCalculationService.calculateOverallAqi(subIndices);
                String dominant = aqiCalculationService.determineDominantPollutant(subIndices);
                String category = aqiCalculationService.getCategory(aqi).name();

                List<Map<String, Object>> hourlyTrend = buildHourlyTrend(response);

                return LiveAirQualityData.builder()
                        .pm25(pm25)
                        .pm10(pm10)
                        .no2(no2)
                        .so2(so2)
                        .coMg(coMg)
                        .o3(o3)
                        .aqi(aqi)
                        .category(category)
                        .dominantPollutant(dominant)
                        .subIndices(subIndices)
                        .hourlyHistory(hourlyTrend)
                        .live(true)
                        .build();
            }
        } catch (Exception e) {
            log.warn("Failed to fetch live air quality from Open-Meteo for ({}, {}): {}", lat, lng, e.getMessage());
        }

        return LiveAirQualityData.builder()
                .live(false)
                .hourlyHistory(List.of())
                .build();
    }

    @Cacheable(value = "aqiCache", key = "'geo_' + #query.toLowerCase().trim()")
    public GeoLocation geocodeCity(String query) {
        if (query == null || query.isBlank()) return null;
        try {
            Map response = geoClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/search")
                            .queryParam("name", query.trim())
                            .queryParam("count", 1)
                            .queryParam("language", "en")
                            .queryParam("format", "json")
                            .build())
                    .retrieve()
                    .body(Map.class);

            if (response != null && response.containsKey("results")) {
                List<?> results = (List<?>) response.get("results");
                if (!results.isEmpty()) {
                    Map<?, ?> first = (Map<?, ?>) results.get(0);
                    double lat = ((Number) first.get("latitude")).doubleValue();
                    double lng = ((Number) first.get("longitude")).doubleValue();
                    String name = String.valueOf(first.get("name"));
                    String admin1 = first.get("admin1") != null ? String.valueOf(first.get("admin1")) : "";
                    return new GeoLocation(name, admin1, lat, lng);
                }
            }
        } catch (Exception e) {
            log.warn("Geocoding lookup failed for '{}': {}", query, e.getMessage());
        }
        return null;
    }

    private List<Map<String, Object>> buildHourlyTrend(Map response) {
        List<Map<String, Object>> list = new ArrayList<>();
        if (!response.containsKey("hourly")) return list;
        Map hourly = (Map) response.get("hourly");
        List<?> times = (List<?>) hourly.get("time");
        List<?> pm25Arr = (List<?>) hourly.get("pm2_5");
        List<?> pm10Arr = (List<?>) hourly.get("pm10");
        if (times == null || pm25Arr == null) return list;

        // Pick 3-hour intervals across the 24-hour cycle (00:00, 03:00, ..., 21:00)
        for (int i = 0; i < times.size() && i < pm25Arr.size(); i += 3) {
            String rawTime = String.valueOf(times.get(i));
            String hhmm = rawTime.length() >= 16 ? rawTime.substring(11, 16) : rawTime;
            double p25 = pm25Arr.get(i) instanceof Number ? ((Number) pm25Arr.get(i)).doubleValue() : 0.0;
            double p10 = (pm10Arr != null && i < pm10Arr.size() && pm10Arr.get(i) instanceof Number)
                    ? ((Number) pm10Arr.get(i)).doubleValue() : 0.0;
            int slotAqi = Math.max(
                    aqiCalculationService.calculatePM25SubIndex(p25),
                    aqiCalculationService.calculatePM10SubIndex(p10)
            );
            Map<String, Object> point = new LinkedHashMap<>();
            point.put("time", hhmm);
            point.put("aqi", slotAqi);
            point.put("pm25", roundOneDecimal(p25));
            point.put("pm10", roundOneDecimal(p10));
            list.add(point);
        }
        return list;
    }

    private double getDouble(Map map, String key, double fallback) {
        Object val = map.get(key);
        return val instanceof Number ? ((Number) val).doubleValue() : fallback;
    }

    private double roundOneDecimal(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LiveAirQualityData {
        private double pm25;
        private double pm10;
        private double no2;
        private double so2;
        private double coMg;
        private double o3;
        private int aqi;
        private String category;
        private String dominantPollutant;
        private Map<String, Integer> subIndices;
        private List<Map<String, Object>> hourlyHistory;
        private boolean live;
    }

    @Data
    @AllArgsConstructor
    public static class GeoLocation {
        private String name;
        private String state;
        private double latitude;
        private double longitude;
    }
}

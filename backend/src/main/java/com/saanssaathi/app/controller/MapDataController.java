package com.saanssaathi.app.controller;

import com.saanssaathi.app.common.ApiResponse;
import com.saanssaathi.app.exception.ResourceNotFoundException;
import com.saanssaathi.app.integration.AirQualityIntegrationService;
import com.saanssaathi.app.model.dto.response.MapPopupDTO;
import com.saanssaathi.app.model.dto.response.MapStationDTO;
import com.saanssaathi.app.model.entity.AqiReading;
import com.saanssaathi.app.model.entity.MonitoringStation;
import com.saanssaathi.app.repository.AqiReadingRepository;
import com.saanssaathi.app.repository.MonitoringStationRepository;
import com.saanssaathi.app.service.AqiCalculationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/map")
@RequiredArgsConstructor
@Slf4j
@Tag(name = "Air Quality Map & Stations", description = "Geospatial monitoring stations, CPCB-coded markers, and popup telemetry")
public class MapDataController {

    private final MonitoringStationRepository stationRepository;
    private final AqiReadingRepository aqiReadingRepository;
    private final AqiCalculationService aqiCalculationService;

    @Autowired(required = false)
    private AirQualityIntegrationService airQualityIntegrationService;

    private static final DateTimeFormatter TIME_FMT = DateTimeFormatter.ofPattern("hh:mm a, dd MMM");

    @GetMapping("/stations")
    @Operation(summary = "Get air quality monitoring stations with current AQI and CPCB color coding")
    public ResponseEntity<ApiResponse<List<MapStationDTO>>> getStations(
            @RequestParam(required = false) String bounds,
            @RequestParam(required = false) String city) {

        List<MonitoringStation> stations = stationRepository.findByIsActiveTrue();

        List<MapStationDTO> result = new ArrayList<>();
        for (MonitoringStation s : stations) {
            if (city != null && !city.isBlank() && s.getCity() != null) {
                if (!s.getCity().getName().equalsIgnoreCase(city.trim())) {
                    continue;
                }
            }

            AirQualityIntegrationService.LiveAirQualityData live = null;
            if (airQualityIntegrationService != null) {
                live = airQualityIntegrationService.fetchLiveAirQuality(s.getLatitude(), s.getLongitude());
            }

            int aqi;
            String dominant;
            double pm25;
            double pm10;

            if (live != null && live.isLive()) {
                aqi = live.getAqi();
                dominant = live.getDominantPollutant();
                pm25 = live.getPm25();
                pm10 = live.getPm10();
            } else {
                Optional<AqiReading> latestOpt = s.getId() != null
                        ? aqiReadingRepository.findTopByStationIdOrderByMeasuredAtDesc(s.getId())
                        : Optional.empty();
                aqi = latestOpt.map(AqiReading::getAqiValue).orElse(0);
                dominant = latestOpt.map(AqiReading::getDominantPollutant).orElse("PM2.5");
                pm25 = 0.0;
                pm10 = 0.0;
            }

            String category = aqiCalculationService.getCategory(aqi).name();
            String colorHex = getCpcbColor(aqi);

            result.add(MapStationDTO.builder()
                    .id(s.getId() != null ? s.getId() : (long) s.getName().hashCode())
                    .name(s.getName())
                    .cityName(s.getCity() != null ? s.getCity().getName() : "Metro Region")
                    .areaName(s.getAreaName() != null ? s.getAreaName() : s.getName())
                    .latitude(s.getLatitude())
                    .longitude(s.getLongitude())
                    .provider(s.getProvider() != null ? s.getProvider() : "CPCB / Open-Meteo")
                    .aqi(aqi)
                    .category(category)
                    .colorHex(colorHex)
                    .dominantPollutant(dominant)
                    .pm25(pm25)
                    .pm10(pm10)
                    .lastUpdated(LocalDateTime.now().format(TIME_FMT))
                    .build());
        }

        return ResponseEntity.ok(ApiResponse.success(result, "Monitoring stations retrieved successfully"));
    }

    @GetMapping("/stations/{id}/popup")
    @Operation(summary = "Get detailed telemetry popup data for a station pin")
    public ResponseEntity<ApiResponse<MapPopupDTO>> getStationPopup(@PathVariable Long id) {
        MonitoringStation station = stationRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Monitoring station not found with id: " + id));

        String stationName = station.getName();
        String cityName = station.getCity() != null ? station.getCity().getName() : stationName;
        String areaName = station.getAreaName() != null ? station.getAreaName() : stationName;
        double lat = station.getLatitude();
        double lng = station.getLongitude();

        AirQualityIntegrationService.LiveAirQualityData live = null;
        if (airQualityIntegrationService != null) {
            live = airQualityIntegrationService.fetchLiveAirQuality(lat, lng);
        }

        int aqi;
        String dominant;
        Map<String, Object> pollutants = new LinkedHashMap<>();

        if (live != null && live.isLive()) {
            aqi = live.getAqi();
            dominant = live.getDominantPollutant();
            pollutants.put("PM2.5", Map.of("value", live.getPm25(), "unit", "µg/m³", "safeLimit", 60));
            pollutants.put("PM10", Map.of("value", live.getPm10(), "unit", "µg/m³", "safeLimit", 100));
            pollutants.put("NO2", Map.of("value", live.getNo2(), "unit", "µg/m³", "safeLimit", 80));
            pollutants.put("SO2", Map.of("value", live.getSo2(), "unit", "µg/m³", "safeLimit", 80));
            pollutants.put("CO", Map.of("value", live.getCoMg(), "unit", "mg/m³", "safeLimit", 2.0));
            pollutants.put("O3", Map.of("value", live.getO3(), "unit", "µg/m³", "safeLimit", 100));
        } else {
            Optional<AqiReading> latestOpt = aqiReadingRepository.findTopByStationIdOrderByMeasuredAtDesc(id);
            aqi = latestOpt.map(AqiReading::getAqiValue).orElse(0);
            dominant = latestOpt.map(AqiReading::getDominantPollutant).orElse("PM2.5");
            pollutants.put("PM2.5", Map.of("value", 0.0, "unit", "µg/m³", "safeLimit", 60));
            pollutants.put("PM10", Map.of("value", 0.0, "unit", "µg/m³", "safeLimit", 100));
            pollutants.put("NO2", Map.of("value", 0.0, "unit", "µg/m³", "safeLimit", 80));
            pollutants.put("SO2", Map.of("value", 0.0, "unit", "µg/m³", "safeLimit", 80));
            pollutants.put("CO", Map.of("value", 0.0, "unit", "mg/m³", "safeLimit", 2.0));
            pollutants.put("O3", Map.of("value", 0.0, "unit", "µg/m³", "safeLimit", 100));
        }

        String category = aqiCalculationService.getCategory(aqi).name();
        String colorHex = getCpcbColor(aqi);

        String advisory = aqi > 300
                ? "Avoid strenuous outdoor workouts. Keep windows closed during morning inversion. Wear N95 respirator."
                : aqi > 200
                ? "Sensitive groups should reduce prolonged outdoor exertion. Midday (1-3 PM) window is best for errands."
                : aqi > 0
                ? "Air quality acceptable. Normal outdoor activities permitted."
                : "Live station telemetry is currently syncing. Refresh shortly for latest pollutant readings.";

        MapPopupDTO popup = MapPopupDTO.builder()
                .stationId(id)
                .stationName(stationName)
                .cityName(cityName)
                .areaName(areaName)
                .latitude(lat)
                .longitude(lng)
                .aqi(aqi)
                .category(category)
                .colorHex(colorHex)
                .dominantPollutant(dominant)
                .pollutants(pollutants)
                .healthAdvisory(advisory)
                .lastUpdated(LocalDateTime.now().format(TIME_FMT))
                .build();

        return ResponseEntity.ok(ApiResponse.success(popup, "Station popup telemetry retrieved"));
    }

    private String getCpcbColor(int aqi) {
        if (aqi <= 50) return "#55A630"; // Good
        if (aqi <= 100) return "#80B918"; // Satisfactory
        if (aqi <= 200) return "#FFB703"; // Moderate
        if (aqi <= 300) return "#FB8500"; // Poor
        if (aqi <= 400) return "#D62828"; // Very Poor
        return "#6B0504"; // Severe
    }
}

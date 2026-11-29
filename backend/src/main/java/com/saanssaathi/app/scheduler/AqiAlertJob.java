package com.saanssaathi.app.scheduler;

import com.saanssaathi.app.integration.AirQualityIntegrationService;
import com.saanssaathi.app.model.entity.AqiReading;
import com.saanssaathi.app.model.entity.MonitoringStation;
import com.saanssaathi.app.model.entity.Notification;
import com.saanssaathi.app.model.entity.User;
import com.saanssaathi.app.model.entity.UserLocation;
import com.saanssaathi.app.model.entity.UserPreference;
import com.saanssaathi.app.repository.AqiReadingRepository;
import com.saanssaathi.app.repository.MonitoringStationRepository;
import com.saanssaathi.app.repository.NotificationRepository;
import com.saanssaathi.app.repository.UserLocationRepository;
import com.saanssaathi.app.repository.UserPreferenceRepository;
import com.saanssaathi.app.repository.UserRepository;
import com.saanssaathi.app.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Component
@RequiredArgsConstructor
@Slf4j
public class AqiAlertJob {

    private final UserRepository userRepository;
    private final UserPreferenceRepository userPreferenceRepository;
    private final UserLocationRepository userLocationRepository;
    private final MonitoringStationRepository monitoringStationRepository;
    private final AqiReadingRepository aqiReadingRepository;
    private final NotificationRepository notificationRepository;
    private final NotificationService notificationService;

    @Autowired(required = false)
    private AirQualityIntegrationService airQualityIntegrationService;

    /**
     * Checks air quality threshold breaches every 30 minutes using the user's primary saved location.
     * Throttled to avoid duplicate alerts within 2 hours.
     */
    @Scheduled(fixedRate = 1800000, initialDelay = 60000)
    public void checkAqiThresholds() {
        log.info("Running AQI Threshold Alert Job...");
        try {
            List<User> users = userRepository.findAll();
            for (User user : users) {
                if (!user.isActive()) continue;

                UserPreference pref = userPreferenceRepository.findByUserId(user.getId())
                        .orElse(null);

                int threshold = (pref != null && pref.getAqiAlertThreshold() != null)
                        ? pref.getAqiAlertThreshold()
                        : 200;

                Optional<UserLocation> primaryLoc = userLocationRepository.findByUserIdAndIsPrimaryTrue(user.getId());
                if (primaryLoc.isEmpty()) continue;

                UserLocation loc = primaryLoc.get();
                String locationName = loc.getAreaName() != null ? loc.getAreaName() : loc.getName();

                int currentAqi = fetchLiveAqiForLocation(loc);
                if (currentAqi >= threshold) {
                    Optional<Notification> lastAlert = notificationRepository.findTop1ByUserIdAndTypeOrderByCreatedAtDesc(
                            user.getId(), Notification.NotificationType.AQI_ALERT);

                    boolean isRecent = lastAlert.isPresent() &&
                            lastAlert.get().getCreatedAt() != null &&
                            lastAlert.get().getCreatedAt().isAfter(LocalDateTime.now().minusHours(2));

                    if (!isRecent) {
                        notificationService.createAqiAlert(user.getId(), currentAqi, threshold, locationName);
                        log.info("Triggered AQI threshold alert for user {} at location {} (AQI: {})", user.getId(), locationName, currentAqi);
                    }
                }
            }
        } catch (Exception e) {
            log.error("Error in AqiAlertJob checkAqiThresholds: {}", e.getMessage(), e);
        }
    }

    /**
     * Sends daily morning briefings at 7:00 AM IST using the user's real location AQI.
     */
    @Scheduled(cron = "0 0 7 * * ?", zone = "Asia/Kolkata")
    public void sendMorningBriefings() {
        log.info("Running Morning Air Quality Briefing Job...");
        try {
            List<User> users = userRepository.findAll();
            for (User user : users) {
                if (!user.isActive()) continue;

                UserPreference pref = userPreferenceRepository.findByUserId(user.getId()).orElse(null);
                if (pref != null && Boolean.FALSE.equals(pref.getMorningBriefing())) {
                    continue;
                }

                Optional<UserLocation> primaryLoc = userLocationRepository.findByUserIdAndIsPrimaryTrue(user.getId());
                if (primaryLoc.isEmpty()) continue;

                int morningAqi = fetchLiveAqiForLocation(primaryLoc.get());
                if (morningAqi <= 0) continue;

                String bestWindow = "1:00 PM – 3:30 PM (Post-inversion dispersion)";
                notificationService.createMorningBriefing(user.getId(), morningAqi, bestWindow);
                log.info("Sent morning briefing to user {}", user.getId());
            }
        } catch (Exception e) {
            log.error("Error in sendMorningBriefings: {}", e.getMessage(), e);
        }
    }

    private int fetchLiveAqiForLocation(UserLocation loc) {
        if (airQualityIntegrationService != null && loc.getLatitude() != null && loc.getLongitude() != null) {
            AirQualityIntegrationService.LiveAirQualityData live =
                    airQualityIntegrationService.fetchLiveAirQuality(loc.getLatitude(), loc.getLongitude());
            if (live != null && live.isLive()) {
                return live.getAqi();
            }
        }
        return 0;
    }
}

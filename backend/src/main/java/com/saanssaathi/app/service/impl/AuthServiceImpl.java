package com.saanssaathi.app.service.impl;

import com.saanssaathi.app.model.dto.request.ChangePasswordRequest;
import com.saanssaathi.app.model.dto.request.DeleteAccountRequest;
import com.saanssaathi.app.model.dto.request.LoginRequest;
import com.saanssaathi.app.model.dto.request.RefreshTokenRequest;
import com.saanssaathi.app.model.dto.request.RegisterRequest;
import com.saanssaathi.app.model.dto.request.UpdateProfileRequest;
import com.saanssaathi.app.model.dto.response.AuthResponse;
import com.saanssaathi.app.model.dto.response.UserResponse;
import com.saanssaathi.app.model.entity.RefreshToken;
import com.saanssaathi.app.model.entity.User;
import com.saanssaathi.app.repository.ChallengeParticipantRepository;
import com.saanssaathi.app.repository.ChatSessionRepository;
import com.saanssaathi.app.repository.DailyRoutineRepository;
import com.saanssaathi.app.repository.FamilyGroupRepository;
import com.saanssaathi.app.repository.FamilyMemberRepository;
import com.saanssaathi.app.repository.IndoorAssessmentRepository;
import com.saanssaathi.app.repository.NotificationRepository;
import com.saanssaathi.app.repository.RefreshTokenRepository;
import com.saanssaathi.app.repository.UserLocationRepository;
import com.saanssaathi.app.repository.UserPreferenceRepository;
import com.saanssaathi.app.repository.UserRepository;
import com.saanssaathi.app.security.JwtTokenProvider;
import com.saanssaathi.app.service.AuthService;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    @PersistenceContext
    private EntityManager entityManager;

    @Autowired(required = false)
    private DailyRoutineRepository dailyRoutineRepository;

    @Autowired(required = false)
    private ChatSessionRepository chatSessionRepository;

    @Autowired(required = false)
    private FamilyMemberRepository familyMemberRepository;

    @Autowired(required = false)
    private FamilyGroupRepository familyGroupRepository;

    @Autowired(required = false)
    private IndoorAssessmentRepository indoorAssessmentRepository;

    @Autowired(required = false)
    private ChallengeParticipantRepository challengeParticipantRepository;

    @Autowired(required = false)
    private NotificationRepository notificationRepository;

    @Autowired(required = false)
    private UserLocationRepository userLocationRepository;

    @Autowired(required = false)
    private UserPreferenceRepository userPreferenceRepository;

    @Override
    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByEmail(request.getEmail())) {
            throw new IllegalArgumentException("An account with email " + request.getEmail() + " already exists.");
        }

        User user = User.builder()
                .email(request.getEmail())
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .fullName(request.getFullName())
                .phone(request.getPhone())
                .role(User.Role.USER)
                .isVerified(true)
                .isActive(true)
                .build();

        User savedUser = userRepository.save(user);

        return createAuthResponse(savedUser);
    }

    @Override
    @Transactional
    public AuthResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password credentials."));

        if (!passwordEncoder.matches(request.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password credentials.");
        }

        if (!user.isActive()) {
            throw new IllegalArgumentException("User account is disabled. Please contact support.");
        }

        user.setLastLoginAt(LocalDateTime.now());
        userRepository.save(user);

        return createAuthResponse(user);
    }

    @Override
    @Transactional
    public AuthResponse refreshToken(RefreshTokenRequest request) {
        RefreshToken storedToken = refreshTokenRepository.findByTokenHash(request.getRefreshToken())
                .orElseThrow(() -> new IllegalArgumentException("Invalid or revoked refresh token."));

        if (storedToken.isRevoked() || storedToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokenRepository.delete(storedToken);
            throw new IllegalArgumentException("Refresh token has expired or been revoked. Please sign in again.");
        }

        User user = storedToken.getUser();
        // Rotate refresh token
        refreshTokenRepository.delete(storedToken);

        return createAuthResponse(user);
    }

    @Override
    @Transactional
    public void logout(String refreshToken) {
        refreshTokenRepository.findByTokenHash(refreshToken)
                .ifPresent(refreshTokenRepository::delete);
    }

    @Override
    public UserResponse getCurrentUser(User user) {
        return toUserResponse(user);
    }

    @Override
    @Transactional
    public AuthResponse updateProfile(User user, UpdateProfileRequest request) {
        User managedUser = userRepository.findById(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));

        String normalizedEmail = request.getEmail().trim().toLowerCase();
        if (!managedUser.getEmail().equalsIgnoreCase(normalizedEmail)
                && userRepository.existsByEmail(normalizedEmail)) {
            throw new IllegalArgumentException("Another account already uses " + normalizedEmail + ".");
        }

        managedUser.setFullName(request.getFullName().trim());
        managedUser.setEmail(normalizedEmail);
        managedUser.setPhone(request.getPhone() != null && !request.getPhone().isBlank() ? request.getPhone().trim() : null);

        User saved = userRepository.save(managedUser);
        return createAuthResponse(saved);
    }

    @Override
    @Transactional
    public void changePassword(User user, ChangePasswordRequest request) {
        User managedUser = userRepository.findById(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));

        if (!passwordEncoder.matches(request.getCurrentPassword(), managedUser.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect.");
        }

        managedUser.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(managedUser);
        refreshTokenRepository.deleteByUser(managedUser);
    }

    @Override
    @Transactional
    public void deleteAccount(User user, DeleteAccountRequest request) {
        User managedUser = userRepository.findById(user.getId())
                .orElseThrow(() -> new IllegalArgumentException("User account not found."));

        if (!passwordEncoder.matches(request.getPassword(), managedUser.getPasswordHash())) {
            throw new IllegalArgumentException("Password confirmation is incorrect.");
        }

        Long userId = managedUser.getId();

        if (dailyRoutineRepository != null) {
            dailyRoutineRepository.deleteAll(dailyRoutineRepository.findByUserIdOrderByRoutineDateDesc(userId));
        }
        if (entityManager != null) {
            entityManager.flush();
        }
        if (chatSessionRepository != null) {
            chatSessionRepository.deleteAll(chatSessionRepository.findByUserIdOrderByLastActiveDesc(userId));
        }
        if (familyGroupRepository != null) {
            familyGroupRepository.findByUserId(userId).ifPresent(group -> {
                if (familyMemberRepository != null) {
                    familyMemberRepository.deleteAll(familyMemberRepository.findByFamilyGroupId(group.getId()));
                }
                familyGroupRepository.delete(group);
            });
        }
        if (indoorAssessmentRepository != null) {
            indoorAssessmentRepository.deleteAll(indoorAssessmentRepository.findByUserIdOrderByCreatedAtDesc(userId));
        }
        if (challengeParticipantRepository != null) {
            challengeParticipantRepository.deleteAll(challengeParticipantRepository.findByUserId(userId));
        }
        if (notificationRepository != null) {
            notificationRepository.deleteAll(
                    notificationRepository.findByUserIdOrderByCreatedAtDesc(userId, Pageable.unpaged()).getContent());
        }
        if (userLocationRepository != null) {
            userLocationRepository.deleteAll(userLocationRepository.findByUserId(userId));
        }
        if (userPreferenceRepository != null) {
            userPreferenceRepository.findByUserId(userId).ifPresent(userPreferenceRepository::delete);
        }

        refreshTokenRepository.deleteByUser(managedUser);
        if (entityManager != null) {
            entityManager.flush();
        }
        userRepository.delete(managedUser);
    }

    private AuthResponse createAuthResponse(User user) {
        String accessToken = jwtTokenProvider.generateAccessToken(
                user.getEmail(), user.getId(), user.getRole().name());
        String refreshTokenString = jwtTokenProvider.generateRefreshToken();

        LocalDateTime expiresAt = LocalDateTime.now()
                .plusSeconds(jwtTokenProvider.getRefreshTokenExpirationMs() / 1000);

        RefreshToken refreshToken = RefreshToken.builder()
                .user(user)
                .tokenHash(refreshTokenString)
                .expiresAt(expiresAt)
                .build();

        refreshTokenRepository.save(refreshToken);

        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshTokenString)
                .tokenType("Bearer")
                .expiresIn(jwtTokenProvider.getAccessTokenExpirationMs() / 1000)
                .user(toUserResponse(user))
                .build();
    }

    private UserResponse toUserResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .phone(user.getPhone())
                .role(user.getRole().name())
                .isVerified(user.isVerified())
                .build();
    }
}

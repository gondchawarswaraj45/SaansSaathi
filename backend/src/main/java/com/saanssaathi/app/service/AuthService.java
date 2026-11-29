package com.saanssaathi.app.service;

import com.saanssaathi.app.model.dto.request.ChangePasswordRequest;
import com.saanssaathi.app.model.dto.request.DeleteAccountRequest;
import com.saanssaathi.app.model.dto.request.LoginRequest;
import com.saanssaathi.app.model.dto.request.RefreshTokenRequest;
import com.saanssaathi.app.model.dto.request.RegisterRequest;
import com.saanssaathi.app.model.dto.request.UpdateProfileRequest;
import com.saanssaathi.app.model.dto.response.AuthResponse;
import com.saanssaathi.app.model.dto.response.UserResponse;
import com.saanssaathi.app.model.entity.User;

public interface AuthService {
    AuthResponse register(RegisterRequest request);
    AuthResponse login(LoginRequest request);
    AuthResponse refreshToken(RefreshTokenRequest request);
    void logout(String refreshToken);
    UserResponse getCurrentUser(User user);
    AuthResponse updateProfile(User user, UpdateProfileRequest request);
    void changePassword(User user, ChangePasswordRequest request);
    void deleteAccount(User user, DeleteAccountRequest request);
}

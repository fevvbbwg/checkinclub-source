package com.checkinclub.checkinclub_back.domain.personal.user.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class AdminUserResponse {
    private Long id;
    private String username;
    private String email;
    private String nickname;
    private String role;
    private String status;
    private Integer exp;
    private Integer pt;
    private Integer vehicleLevel;
    private String vehicleName;
    private Integer currentStreak;
    private LocalDateTime createdAt;

    public static AdminUserResponse from(User user) {
        if (user == null) return null;

        return AdminUserResponse.builder()
                .id(user.getId())
                .username(user.getUsername() != null ? user.getUsername() : "")
                .email(user.getEmail() != null ? user.getEmail() : "")
                .nickname(user.getNickname() != null ? user.getNickname() : "알수없음")
                .role(user.getRole() != null ? user.getRole() : "ROLE_USER")
                .status(user.getStatus() != null ? user.getStatus() : "ACTIVE")
                .exp(user.getExp() != null ? user.getExp() : 0)
                .pt(user.getPt() != null ? user.getPt() : 0)
                .vehicleLevel(user.getVehicleLevel() != null ? user.getVehicleLevel() : 1)
                .vehicleName(user.getVehicleName() != null ? user.getVehicleName() : "기본 탈것")
                .currentStreak(user.getCurrentStreak() != null ? user.getCurrentStreak() : 0)
                .createdAt(user.getCreatedAt())
                .build();
    }
}
package com.checkinclub.checkinclub_back.domain.personal.profile.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class ProfileResponse {

    private Long userId;
    private String username;
    private String nickname;
    private String email;
    private String profileImageUrl;
    private String userHandle;
    private Integer vehicleLevel;
    private String vehicleName;
    private Long totalDistance;
    private Integer currentStreak;
    private Integer longestStreak;
    private Integer energy;
    private Integer currentXp;
    private Integer maxXp;
    private Long completedCheckinsCount;
    private Long activeGoalsCount;
    private Long completedGoalsCount;
    private List<ProfileStatItemResponse> stats;
    private List<ProfileCrewResponse> crews;
    private ProfileMostActiveCrewResponse mostActiveCrew;
}

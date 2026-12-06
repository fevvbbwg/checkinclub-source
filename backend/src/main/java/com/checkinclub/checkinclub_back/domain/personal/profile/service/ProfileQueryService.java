package com.checkinclub.checkinclub_back.domain.personal.profile.service;

import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInFeedRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.entity.Goal;
import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalStatus;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.response.ProfileCrewResponse;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.response.ProfileMostActiveCrewResponse;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.response.ProfileResponse;
import com.checkinclub.checkinclub_back.domain.personal.profile.dto.response.ProfileStatItemResponse;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.port.CrewDirectory;
import com.checkinclub.checkinclub_back.domain.port.CrewMembership;
import com.checkinclub.checkinclub_back.domain.vehicle.VehicleLevel;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ProfileQueryService {

    private final UserRepository userRepository;
    private final GoalRepository goalRepository;
    private final CheckInFeedRepository checkInFeedRepository;
    private final CrewDirectory crewDirectory;

    public ProfileResponse getMyProfile(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("사용자를 찾을 수 없습니다."));

        List<Goal> goals = goalRepository.findByUserId(userId);
        long completedGoalsCount = goals.stream()
                .filter(goal -> goal.getStatus() == GoalStatus.COMPLETED)
                .count();
        long activeGoalsCount = goals.stream()
                .filter(goal -> goal.getStatus() == GoalStatus.GOAL_ACTIVE)
                .count();

        long completedCheckinsCount = checkInFeedRepository.countByUserId(userId);

        List<ProfileCrewResponse> crews = List.of();
        ProfileMostActiveCrewResponse mostActiveCrew = null;
        try {
            List<CrewMembership> memberships = crewDirectory.findMembershipsOf(userId);

            crews = memberships.stream()
                    .map(membership -> ProfileCrewResponse.builder()
                            .crewId(membership.crew().id())
                            .crewName(membership.crew().name())
                            .role(membership.role())
                            .currentMembersCount(membership.crew().currentMembersCount())
                            .maxMembers(membership.crew().maxMembers())
                            .totalTeamDistance(safeLong(membership.crew().totalTeamDistance()))
                            .progress(safeRate(membership.crew().averageCompletionRate()) + "%")
                            .build())
                    .toList();

            mostActiveCrew = memberships.stream()
                    .max(Comparator.comparing(membership -> safeLong(membership.crew().totalTeamDistance())))
                    .map(membership -> ProfileMostActiveCrewResponse.builder()
                            .crewId(membership.crew().id())
                            .crewName(membership.crew().name())
                            .recentCheckins("최근 체크인 " + membership.crew().currentMembersCount() + "명 참여")
                            .stats(List.of(
                                    new ProfileStatItemResponse(safeRate(membership.crew().averageCompletionRate()) + "%", "진행률"),
                                    new ProfileStatItemResponse(String.valueOf(membership.crew().currentMembersCount()), "멤버"),
                                    new ProfileStatItemResponse(String.valueOf(Math.max(membership.memberRank() == null ? 1 : membership.memberRank(), 1)), "순위")
                            ))
                            .build())
                    .orElse(null);
        } catch (Exception e) {
            crews = List.of();
            mostActiveCrew = null;
        }

        int streak = safeInt(user.getCurrentStreak());
        long totalDist = safeLong(user.getTotalDistance());
        int exp = safeInt(user.getExp());
        VehicleLevel level = VehicleLevel.getLevelByExp(exp);
        VehicleLevel nextLevel = level.next();
        int vehicleLvl = level.getLevel();

        List<ProfileStatItemResponse> stats = List.of(
                new ProfileStatItemResponse(String.valueOf(streak), "연속 출석"),
                new ProfileStatItemResponse(String.valueOf(completedCheckinsCount), "완료한 체크인"),
                new ProfileStatItemResponse(String.valueOf(activeGoalsCount), "진행 중 목표"),
                new ProfileStatItemResponse(String.valueOf(completedGoalsCount), "완료 목표")
        );

        return ProfileResponse.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .nickname(user.getNickname())
                .email(user.getEmail())
                .profileImageUrl(user.getProfileImageUrl())
                .userHandle("@" + user.getUsername())
                .vehicleLevel(vehicleLvl)
                .vehicleName(user.getVehicleName())
                .totalDistance(totalDist)
                .currentStreak(streak)
                .longestStreak(safeInt(user.getLongestStreak()))
                .energy(safeInt(user.getEnergy()))
                // 누적 EXP 와 다음 단계 기준 EXP. 가장 높은 단계면 둘이 같다
                .currentXp(exp)
                .maxXp(nextLevel != null ? nextLevel.getRequiredExp() : exp)
                .completedCheckinsCount(completedCheckinsCount)
                .activeGoalsCount(activeGoalsCount)
                .completedGoalsCount(completedGoalsCount)
                .stats(stats)
                .crews(crews)
                .mostActiveCrew(mostActiveCrew)
                .build();
    }

    private static int safeInt(Integer v) {
        return v == null ? 0 : v;
    }

    private static long safeLong(Long v) {
        return v == null ? 0L : v;
    }

    private static int safeRate(java.math.BigDecimal v) {
        return v == null ? 0 : v.intValue();
    }
}

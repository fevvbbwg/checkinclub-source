package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.action.repository.ActionRepository;
import com.checkinclub.checkinclub_back.domain.personal.checkin.repository.CheckInRepository;
import com.checkinclub.checkinclub_back.domain.personal.goal.repository.GoalRepository;
import com.checkinclub.checkinclub_back.domain.personal.notification.repository.NotificationRepository;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.personal.userContext.repository.UserContextRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;

import java.util.List;

@RestController
@RequestMapping("/api/admin/users")
@RequiredArgsConstructor
@PreAuthorize("hasAuthority('ROLE_ADMIN')")
public class AdminUserDataExportController {
    private final UserRepository users;
    private final GoalRepository goals;
    private final ActionRepository actions;
    private final CheckInRepository checkIns;
    private final CrewMemberRepository crewMembers;
    private final NotificationRepository notifications;
    private final UserContextRepository contexts;

    @GetMapping("/{userId}/data-export")
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<UserDataExport>> exportUserData(@PathVariable Long userId) {
        User user = users.findById(userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "존재하지 않는 사용자입니다."));
        var context = contexts.findByUserId(userId).orElse(null);
        UserProfile profile = new UserProfile(user.getId(), user.getUsername(), user.getEmail(), user.getNickname(), user.getPhone(), user.getProfileImageUrl(), user.getRole(), user.getStatus(), user.getExp(), user.getPt(), user.getStreakProtectionCount(), user.getVehicleLevel(), user.getVehicleName(), user.getTotalDistance(), user.getCurrentStreak(), user.getLongestStreak(), user.getCreatedAt());
        UserContextData contextData = context == null ? null : new UserContextData(context.getLifestyle(), context.getAvailableTime(), context.getHardTime(), context.getExperienceLevel(), context.getPastAttempt(), context.getMotivation(), context.getExtraNote(), context.getAiContextData(), context.getVersion(), context.getCreatedAt());
        List<GoalData> goalData = goals.findByUserIdOrderByCreatedAtDesc(userId).stream().map(goal -> new GoalData(goal.getId(), goal.getTitle(), goal.getDescription(), goal.getCategory(), goal.getStatus() == null ? null : goal.getStatus().name(), goal.getStartDate(), goal.getTargetDate(), goal.getCompletionRate(), goal.getCreatedAt())).toList();
        List<ActionData> actionData = actions.findByUserIdOrderByCreatedAtDesc(userId).stream().map(action -> new ActionData(action.getId(), action.getGoal() == null ? null : action.getGoal().getId(), action.getTitle(), action.getDescription(), action.getStatus() == null ? null : action.getStatus().name(), action.getCreatedAt())).toList();
        List<CheckInData> checkInData = checkIns.findByUserIdOrderByCreatedAtDesc(userId).stream().map(item -> new CheckInData(item.getId(), item.getAction() == null ? null : item.getAction().getId(), item.getCheckinDate(), item.getValueReported(), item.getNote(), item.getProofImageUrl(), item.getAiFeedback(), item.getStatus() == null ? null : item.getStatus().name(), item.getIsLate(), item.getCreatedAt())).toList();
        List<CrewData> crewData = crewMembers.findByUserIdOrderByJoinedAtDesc(userId).stream().map(member -> new CrewData(member.getWorkspace().getId(), member.getWorkspace().getName(), member.getRole() == null ? null : member.getRole().name(), member.getMemberTotalDistance(), member.getMemberCompletionRate(), member.getJoinedAt())).toList();
        List<NotificationData> notificationData = notifications.findByUserIdOrderByCreatedAtDesc(userId, org.springframework.data.domain.PageRequest.of(0, 1000)).getContent().stream().map(item -> new NotificationData(item.getType() == null ? null : item.getType().name(), item.getTitle(), item.getBody(), item.getDeepLink(), item.getReadAt(), item.getCreatedAt())).toList();
        UserDataExport export = new UserDataExport("checkinclub-user-data-v1", java.time.LocalDateTime.now(), profile, contextData, goalData, actionData, checkInData, crewData, notificationData);
        return ResponseEntity.ok(ApiResponse.success(export, "사용자 데이터 내보내기 준비 완료"));
    }

    public record UserDataExport(String format, java.time.LocalDateTime exportedAt, UserProfile account, UserContextData context, List<GoalData> goals, List<ActionData> actions, List<CheckInData> checkIns, List<CrewData> crews, List<NotificationData> notifications) {}
    public record UserProfile(Long id, String username, String email, String nickname, String phone, String profileImageUrl, String role, String status, Integer exp, Integer pt, Integer streakProtectionCount, Integer vehicleLevel, String vehicleName, Long totalDistance, Integer currentStreak, Integer longestStreak, java.time.LocalDateTime createdAt) {}
    public record UserContextData(String lifestyle, String availableTime, String hardTime, String experienceLevel, String pastAttempt, String motivation, String extraNote, java.util.Map<String, Object> aiContextData, Integer version, java.time.LocalDateTime createdAt) {}
    public record GoalData(Long id, String title, String description, String category, String status, java.time.LocalDate startDate, java.time.LocalDate targetDate, java.math.BigDecimal completionRate, java.time.LocalDateTime createdAt) {}
    public record ActionData(Long id, Long goalId, String title, String description, String status, java.time.LocalDateTime createdAt) {}
    public record CheckInData(Long id, Long actionId, java.time.LocalDate checkinDate, java.math.BigDecimal valueReported, String note, String proofImageUrl, String aiFeedback, String status, Boolean late, java.time.LocalDateTime createdAt) {}
    public record CrewData(Long id, String name, String role, Long distance, java.math.BigDecimal completionRate, java.time.LocalDateTime joinedAt) {}
    public record NotificationData(String type, String title, String body, String deepLink, java.time.LocalDateTime readAt, java.time.LocalDateTime createdAt) {}
}

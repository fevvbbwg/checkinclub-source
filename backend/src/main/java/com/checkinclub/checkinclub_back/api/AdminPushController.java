package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.adminconsole.entity.AdminConsoleRecord;
import com.checkinclub.checkinclub_back.domain.adminconsole.repository.AdminConsoleRecordRepository;
import com.checkinclub.checkinclub_back.domain.adminconsole.service.AdminRecordRealtimeService;
import com.checkinclub.checkinclub_back.domain.personal.notification.enums.NotificationType;
import com.checkinclub.checkinclub_back.domain.personal.notification.service.NotificationCommandService;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.domain.social.CrewMember.repository.CrewMemberRepository;
import com.checkinclub.checkinclub_back.infra.notification.NotificationService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import java.util.Map;

@RestController
@RequestMapping("/api/admin/push")
@RequiredArgsConstructor
public class AdminPushController {
    private final UserRepository users;
    private final NotificationCommandService notifications;
    private final AdminConsoleRecordRepository records;
    private final AdminRecordRealtimeService realtime;
    private final CrewMemberRepository crewMembers;
    private final NotificationService pushSender;

    @GetMapping("/readiness")
    public ResponseEntity<ApiResponse<PushReadiness>> readiness() {
        long recipients = users.countByStatusAndPushTokenStartingWith("ACTIVE", "ExponentPushToken");
        boolean ready = recipients > 0;
        return ResponseEntity.ok(ApiResponse.success(new PushReadiness(true, recipients, ready,
                ready ? "Expo 푸시 토큰이 등록된 활성 회원이 있습니다." : "유효한 Expo 푸시 토큰이 없어 발송할 수 없습니다."), "푸시 준비 상태 조회 성공"));
    }

    @PostMapping("/send")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    @Transactional
    public ResponseEntity<ApiResponse<Map<String, Integer>>> send(@RequestBody PushInput input) {
        if (input.title() == null || input.title().isBlank() || input.title().length() > 100 || input.body() == null || input.body().isBlank() || input.body().length() > 500) {
            throw new IllegalArgumentException("제목과 본문을 입력하세요. (제목 100자, 본문 500자 이내)");
        }
        var scope = input.scope() == null ? "ALL" : input.scope().toUpperCase(java.util.Locale.ROOT);
        boolean testOnly = Boolean.TRUE.equals(input.testOnly());
        String effectiveScope = testOnly ? "TEST_USER" : scope;
        if (testOnly && (input.testUserId() == null || input.testUserId() <= 0)) {
            throw new IllegalArgumentException("테스트 수신 회원을 선택하세요.");
        }
        var recipients = testOnly
                ? users.findById(input.testUserId()).filter(user -> "ACTIVE".equals(user.getStatus()) && isExpoToken(user.getPushToken())).stream().toList()
                : switch (scope) {
            case "ALL" -> users.findAllByStatusAndPushTokenStartingWith("ACTIVE", "ExponentPushToken");
            case "USER" -> users.findById(requiredTarget(input.targetId(), "회원")).filter(user -> "ACTIVE".equals(user.getStatus()) && isExpoToken(user.getPushToken())).stream().toList();
            case "CREW" -> crewMembers.findByWorkspaceIdOrderByJoinedAtAsc(requiredTarget(input.targetId(), "크루")).stream()
                    .map(member -> member.getUser())
                    .filter(user -> "ACTIVE".equals(user.getStatus()) && isExpoToken(user.getPushToken()))
                    .distinct().toList();
            default -> throw new IllegalArgumentException("발송 대상 유형이 올바르지 않습니다.");
        };
        String deepLink = input.deepLink() == null ? "" : input.deepLink().trim();
        int accepted = 0;
        for (var user : recipients) {
            notifications.notifyInApp(user, NotificationType.SYSTEM, input.title().trim(), input.body().trim(), deepLink);
            if (pushSender.sendWithTicket(user.getPushToken(), input.title().trim(), input.body().trim(), deepLink)) accepted++;
        }
        int failed = recipients.size() - accepted;
        AdminConsoleRecord log = new AdminConsoleRecord();
        log.setRecordType("PUSH"); log.setTitle(input.title().trim()); log.setContent(input.body().trim());
        log.setStatus(recipients.isEmpty() ? "NO_RECIPIENTS" : failed == 0 ? "EXPO_ACCEPTED" : accepted == 0 ? "EXPO_FAILED" : "PARTIAL"); log.setActorName(org.springframework.security.core.context.SecurityContextHolder.getContext().getAuthentication().getName());
        log.setMetadata("scope=" + effectiveScope + ", recipients=" + recipients.size() + ", expoAccepted=" + accepted + ", expoFailed=" + failed); records.save(log); realtime.publishAfterCommit("PUSH", log.getId());
        AdminConsoleRecord audit = new AdminConsoleRecord(); audit.setRecordType("ADMIN_AUDIT"); audit.setTitle("푸시 발송 · " + input.title().trim());
        audit.setContent("대상 " + effectiveScope + " · 수신 요청 " + recipients.size() + "명"); audit.setStatus("RECORDED"); audit.setActorName(log.getActorName()); audit.setRelatedId(log.getId()); records.save(audit); realtime.publishAfterCommit("ADMIN_AUDIT", audit.getId()); realtime.publishAfterCommit("USER_ACTIVITY", null);
        return ResponseEntity.ok(ApiResponse.success(Map.of("recipientCount", recipients.size(), "acceptedCount", accepted, "failedCount", failed), "Expo 푸시 요청 결과를 기록했습니다."));
    }

    private static Long requiredTarget(Long id, String label) {
        if (id == null || id <= 0) throw new IllegalArgumentException(label + " 대상을 선택하세요.");
        return id;
    }
    private static boolean isExpoToken(String token) {
        return token != null && token.startsWith("ExponentPushToken");
    }
    public record PushInput(String title, String body, String deepLink, String scope, Long targetId, Boolean testOnly, Long testUserId) {
        public PushInput(String title, String body, String deepLink) {
            this(title, body, deepLink, "ALL", null, false, null);
        }
    }
    public record PushReadiness(boolean pushEnabled, long activeTokenRecipients, boolean ready, String message) {}
}

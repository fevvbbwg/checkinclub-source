package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.notification.service.ReportNudgeService;
import com.checkinclub.checkinclub_back.domain.personal.report.service.ReportNudge;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Locale;
import java.util.Optional;

/**
 * 리포트 알림을 기다리지 않고 한 사람에게 바로 보내 본다 (시연 · 테스트용, 관리자만).
 * kind: PRESCRIPTION(내 시간대 처방, 시각 · 하루 상한 무시) · WEEKLY(주간 리포트 도착) · MIDWEEK(중간 점검)
 */
@RestController
@RequestMapping("/api/admin/notifications/test")
@RequiredArgsConstructor
public class AdminNotificationTestController {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    private final UserRepository userRepository;
    private final ReportNudgeService nudges;

    @PostMapping("/{userId}")
    @PreAuthorize("hasAuthority('ROLE_ADMIN')")
    public ResponseEntity<ApiResponse<Result>> send(@PathVariable Long userId, @RequestParam String kind) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
        LocalDateTime now = LocalDateTime.now(KST);
        LocalDate today = now.toLocalDate();

        Optional<ReportNudge.Message> sent = switch (kind.toUpperCase(Locale.ROOT)) {
            case "PRESCRIPTION" -> nudges.prescription(user, today, now.getHour(), true);
            case "WEEKLY" -> nudges.weeklyArrived(user);
            case "MIDWEEK" -> nudges.midweek(user, today);
            default -> throw new BusinessException(ErrorCode.INVALID_INPUT, "kind 는 PRESCRIPTION · WEEKLY · MIDWEEK 중 하나예요.");
        };
        String token = user.getPushToken();
        return ResponseEntity.ok(ApiResponse.success(new Result(
                sent.isPresent(),
                sent.map(ReportNudge.Message::title).orElse(null),
                sent.map(ReportNudge.Message::body).orElse(null),
                token != null && token.startsWith("ExponentPushToken")
        ), sent.isPresent() ? "알림을 보냈습니다." : "보낼 근거가 없습니다. (지난 리포트 · 오늘 남은 체크인 · 알림 설정을 확인하세요)"));
    }

    /** pushed: 알림함에는 남고, 이 값이 true 면 휴대폰 푸시도 나갔다 */
    public record Result(boolean sent, String title, String body, boolean pushed) {}
}

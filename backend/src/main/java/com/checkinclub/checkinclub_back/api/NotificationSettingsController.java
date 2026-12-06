package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.notification.service.ReportNudgeService;
import com.checkinclub.checkinclub_back.domain.personal.user.entity.User;
import com.checkinclub.checkinclub_back.domain.personal.user.repository.UserRepository;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

/** 내 알림 설정 — 종류별 켜기/끄기와, 리포트가 정해 둔 내 알림 시각 */
@RestController
@RequestMapping("/notifications/settings")
@RequiredArgsConstructor
public class NotificationSettingsController {

    private final UserRepository userRepository;
    private final ReportNudgeService nudges;

    @GetMapping
    @Transactional(readOnly = true)
    public ResponseEntity<ApiResponse<Settings>> get() {
        return ResponseEntity.ok(ApiResponse.success(settingsOf(me()), "알림 설정을 조회했습니다."));
    }

    @PatchMapping
    @Transactional
    public ResponseEntity<ApiResponse<Settings>> update(@RequestBody Update request) {
        User user = me();
        if (request.checkinReminder() != null) user.setNotifyCheckin(request.checkinReminder());
        if (request.reportAlert() != null) user.setNotifyReport(request.reportAlert());
        return ResponseEntity.ok(ApiResponse.success(settingsOf(user), "알림 설정을 바꿨습니다."));
    }

    private User me() {
        return userRepository.findById(SecurityUtil.getCurrentUserId())
                .orElseThrow(() -> new BusinessException(ErrorCode.USER_NOT_FOUND));
    }

    private Settings settingsOf(User user) {
        var slot = nudges.slotOf(user.getId()).orElse(null);
        String token = user.getPushToken();
        return new Settings(
                user.isNotifyCheckin(),
                user.isNotifyReport(),
                token != null && token.startsWith("ExponentPushToken"),
                slot == null ? null : slot.hour(),
                slot == null ? null : slot.label() + " " + slot.range());
    }

    /**
     * reminderHour · reminderBand: 지난 리포트에서 체크인이 가장 많았던 시간대와 그때 보내는 알림 시각.
     * 리포트가 없거나 기록이 모자라면 null (그동안은 정오 현황 알림을 받는다)
     */
    public record Settings(boolean checkinReminder, boolean reportAlert, boolean pushRegistered,
                           Integer reminderHour, String reminderBand) {}

    public record Update(Boolean checkinReminder, Boolean reportAlert) {}
}

package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.calendar.dto.CalendarConnectUrlResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.dto.CalendarStatusResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarConnectService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarSummary;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarSummarizer;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarSyncService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarPersistenceService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.dto.CalendarScheduleResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.util.UriComponentsBuilder;

import java.net.URI;
import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/calendar")
@RequiredArgsConstructor
@Slf4j
public class CalendarController {

    private final CalendarConnectService calendarConnectService;
    private final CalendarSyncService calendarSyncService;
    private final CalendarPersistenceService calendarPersistenceService;
    private final CalendarScheduleService calendarScheduleService;

    @GetMapping("/connect-url")
    public ApiResponse<CalendarConnectUrlResponse> getConnectUrl(@RequestParam(defaultValue = "false") boolean allowWrites) {
        Long userId = SecurityUtil.getCurrentUserId();
        String url = calendarConnectService.createConnectUrl(userId, allowWrites);
        return ApiResponse.success(new CalendarConnectUrlResponse(url), "Google 캘린더 연결 URL을 생성했습니다.");
    }

    @GetMapping("/oauth/callback")
    public ResponseEntity<Void> oauthCallback(
            @RequestParam(required = false) String code,
            @RequestParam(required = false) String state,
            @RequestParam(required = false) String error
    ) {
        boolean connected = false;
        String result = "oauth_denied";
        if (error == null && code != null && state != null) {
            try {
                boolean synced = calendarConnectService.completeConnection(code, state);
                connected = true;
                result = synced ? "success" : "connected_sync_failed";
            } catch (RuntimeException e) {
                log.warn("Google 캘린더 OAuth 콜백 실패: {}", e.getMessage());
                result = "oauth_failed";
            }
        }

        URI redirect = UriComponentsBuilder.fromUriString(calendarConnectService.getAppRedirectUri())
                .queryParam("connected", connected)
                .queryParam("result", result)
                .build()
                .toUri();
        return ResponseEntity.status(HttpStatus.FOUND).location(redirect).build();
    }

    @GetMapping("/status")
    public ApiResponse<CalendarStatusResponse> getStatus() {
        return ApiResponse.success(
                calendarConnectService.getStatus(SecurityUtil.getCurrentUserId()),
                "캘린더 연결 상태를 조회했습니다."
        );
    }

    @PostMapping("/sync")
    public ApiResponse<CalendarSummary> synchronize() {
        CalendarSummary summary = calendarSyncService.synchronize(SecurityUtil.getCurrentUserId(), false);
        return ApiResponse.success(summary, "Google 캘린더를 동기화했습니다.");
    }

    @DeleteMapping
    public ApiResponse<Void> disconnect() {
        calendarConnectService.disconnect(SecurityUtil.getCurrentUserId());
        return ApiResponse.success(null, "Google 캘린더 연결을 해제했습니다.");
    }

    @PatchMapping("/settings")
    public ApiResponse<CalendarStatusResponse> updateSettings(@Valid @RequestBody SettingsRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        calendarPersistenceService.updateSettings(userId, request.autoRegisterEnabled());
        return ApiResponse.success(calendarConnectService.getStatus(userId), "자동 등록 설정을 변경했습니다.");
    }

    @GetMapping("/goals/{goalId}/schedules")
    public ApiResponse<List<CalendarScheduleResponse>> listSchedules(@PathVariable Long goalId) {
        return ApiResponse.success(calendarScheduleService.list(goalId, SecurityUtil.getCurrentUserId()),
                "실행 일정과 등록 상태를 조회했습니다.");
    }

    @PostMapping("/goals/{goalId}/retry")
    public ApiResponse<Void> retrySchedules(@PathVariable Long goalId) {
        calendarScheduleService.retry(goalId, SecurityUtil.getCurrentUserId());
        return ApiResponse.success(null, "일정 등록을 다시 요청했습니다.");
    }

    // 오늘 캘린더가 얼마나 찼는지 — 꽉 찬 날이면 앱이 감속 모드를 띄운다
    @GetMapping("/today")
    public ApiResponse<TodayPaceResponse> today() {
        Long userId = SecurityUtil.getCurrentUserId();
        LocalDate today = LocalDate.now(CalendarSummarizer.SEOUL);
        boolean connected = calendarConnectService.getStatus(userId).connected();
        long busy = connected ? calendarScheduleService.busyMinutes(userId, today) : 0;
        boolean heavy = connected && calendarScheduleService.isHeavyDay(userId, today);
        String message = heavy
                ? String.format("오늘 일정이 %d시간이나 있네요. 워밍업 하나만 해도 오늘 몫 완주로 칠게요.", busy / 60)
                : null;
        return ApiResponse.success(new TodayPaceResponse(today, connected, heavy, busy, message), "오늘 일정 밀도를 조회했습니다.");
    }

    // 날짜별 개인 일정(바쁜 구간) + 체크인클럽 실행 일정 — 앱 캘린더 화면용
    @GetMapping("/agenda")
    public ApiResponse<List<CalendarScheduleService.AgendaDay>> agenda(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(defaultValue = "14") int days) {
        Long userId = SecurityUtil.getCurrentUserId();
        LocalDate start = from == null ? LocalDate.now(CalendarSummarizer.SEOUL) : from;
        return ApiResponse.success(calendarScheduleService.agenda(userId, start, Math.max(1, Math.min(days, 31))),
                "날짜별 일정을 조회했습니다.");
    }

    public record SettingsRequest(@NotNull Boolean autoRegisterEnabled) {}

    public record TodayPaceResponse(LocalDate date, boolean connected, boolean heavy, long busyMinutes, String message) {}
}

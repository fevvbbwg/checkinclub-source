package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.report.dto.response.ReportDetailResponse;
import com.checkinclub.checkinclub_back.domain.personal.report.dto.response.ReportSummaryResponse;
import com.checkinclub.checkinclub_back.domain.personal.report.service.PersonalReportService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/reports")
@RequiredArgsConstructor
public class ReportController {

    private final PersonalReportService reportService;

    // 리포트 보관함 (GET /reports)
    @GetMapping
    public ResponseEntity<ApiResponse<List<ReportSummaryResponse>>> getMyReports() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(reportService.getMyReports(userId), "퍼스널 리포트 목록입니다."));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<Long>> countUnread() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(reportService.countUnread(userId), "읽지 않은 리포트 수입니다."));
    }

    // 리포트 상세 — 열면 읽음 처리 (GET /reports/{reportId})
    @GetMapping("/{reportId}")
    public ResponseEntity<ApiResponse<ReportDetailResponse>> getReport(@PathVariable Long reportId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(reportService.getReport(userId, reportId), "퍼스널 리포트입니다."));
    }

    // 주간 리포트 받기 (POST /reports/weekly?scope=current|last)
    @PostMapping("/weekly")
    public ResponseEntity<ApiResponse<ReportDetailResponse>> generateWeekly(
            @RequestParam(defaultValue = "current") String scope
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        ReportDetailResponse response = reportService.generateWeekly(userId, !"last".equals(scope));
        return ResponseEntity.ok(ApiResponse.success(response, "주간 리포트가 도착했어요."));
    }

    // 캘린더 플랜 받기 (POST /reports/calendar)
    @PostMapping("/calendar")
    public ResponseEntity<ApiResponse<ReportDetailResponse>> generateCalendarPlan() {
        return ResponseEntity.ok(ApiResponse.success(
                reportService.generateCalendarPlan(SecurityUtil.getCurrentUserId()),
                "AI 감독관이 캘린더를 보고 이번 주 플랜을 짰어요."));
    }

    // 완주 리포트 받기 (POST /reports/race/{goalId})
    @PostMapping("/race/{goalId}")
    public ResponseEntity<ApiResponse<ReportDetailResponse>> generateRace(@PathVariable Long goalId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(reportService.generateRace(userId, goalId), "완주 리포트가 도착했어요."));
    }

    @PatchMapping("/{reportId}/pin")
    public ResponseEntity<ApiResponse<ReportSummaryResponse>> togglePin(@PathVariable Long reportId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(reportService.togglePin(userId, reportId), "고정 상태를 바꿨어요."));
    }

    @DeleteMapping("/{reportId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long reportId) {
        Long userId = SecurityUtil.getCurrentUserId();
        reportService.delete(userId, reportId);
        return ResponseEntity.ok(ApiResponse.success(null, "리포트를 삭제했어요."));
    }
}

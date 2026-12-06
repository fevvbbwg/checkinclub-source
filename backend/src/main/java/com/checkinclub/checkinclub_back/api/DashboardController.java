package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.dashboard.dto.DashboardAnalysisResponse;
import com.checkinclub.checkinclub_back.domain.personal.dashboard.service.DashboardService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping
    public ResponseEntity<ApiResponse<DashboardAnalysisResponse>> getDashboard() {
        Long userId = SecurityUtil.getCurrentUserId();
        DashboardAnalysisResponse response = dashboardService.getAnalysis(userId);
        return ResponseEntity.ok(
                ApiResponse.success(response, "대시보드 분석 결과입니다.")
        );
    }
}
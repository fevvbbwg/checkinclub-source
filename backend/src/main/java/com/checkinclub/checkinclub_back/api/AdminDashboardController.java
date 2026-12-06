package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.dashboard.service.AdminDashboardService;
import com.checkinclub.checkinclub_back.dto.response.AdminDashboardResponse;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Admin Dashboard", description = "관리자 전용 대시보드 통계 API")
@RestController
@RequestMapping("/api/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final AdminDashboardService adminDashboardService;

    @Operation(summary = "관리자 대시보드 요약 통계 조회")
    @GetMapping("/summary")
    @PreAuthorize("hasAnyAuthority('ROLE_ADMIN', 'ROLE_ADMIN_READ_ONLY')")
    public ResponseEntity<ApiResponse<AdminDashboardResponse>> getDashboardSummary() {
        AdminDashboardResponse summary = adminDashboardService.getDashboardSummary();
        return ResponseEntity.ok(ApiResponse.success(summary, "대시보드 통계 조회 성공"));
    }
}

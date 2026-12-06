package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response.AIRecommendationResponse;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.service.AIInterventionService;
import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.service.AIRecommendationService;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.GoalResponse;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/ai")
@RequiredArgsConstructor
public class AISupervisorController {

    private final AIRecommendationService recommendationService;
    private final AIInterventionService interventionService;

    @GetMapping("/recommendations/pending")
    public ResponseEntity<ApiResponse<List<AIRecommendationResponse>>> getPendingRecommendations() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<AIRecommendationResponse> recommendations =
                recommendationService.getPendingRecommendations(userId);
        return ResponseEntity.ok(
                ApiResponse.success(recommendations, "AI 감독관의 추천 목록이에요!")
        );
    }

    @PostMapping("/recommendations/{recommendationId}/approve")
    public ResponseEntity<ApiResponse<GoalResponse>> approveRecommendation(
            @PathVariable Long recommendationId) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalResponse createdGoal =
                recommendationService.approveRecommendation(recommendationId, userId);
        return ResponseEntity.ok(
                ApiResponse.success(createdGoal, "새로운 레이스가 시작되었습니다!")
        );
    }

    @PostMapping("/recommendations/{recommendationId}/reject")
    public ResponseEntity<ApiResponse<Void>> rejectRecommendation(
            @PathVariable Long recommendationId) {
        Long userId = SecurityUtil.getCurrentUserId();
        recommendationService.rejectRecommendation(recommendationId, userId);
        return ResponseEntity.ok(
                ApiResponse.success(null, "추천을 거절했어요. 계속 화이팅!")
        );
    }

    @PostMapping("/recommendations")
    public ResponseEntity<ApiResponse<List<AIRecommendationResponse>>> createRecommendations(
            @RequestBody com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request.AIRecommendationRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();

        List<AIRecommendationResponse> recommendations =
                recommendationService.createRecommendations(userId, request);

        return ResponseEntity.ok(
                ApiResponse.success(recommendations, "AI 재설계 추천을 생성했어요!")
        );
    }

    @PostMapping("/debug/scan")
    public ResponseEntity<ApiResponse<Void>> debugScan() {
        interventionService.scanAndIntervene();
        return ResponseEntity.ok(
                ApiResponse.success(null, "AI 감독관 스캔을 트리거했어요. 비동기 처리되며 결과는 로그/알림으로 확인하세요.")
        );
    }
}
package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.coach.dto.CoachDtos.*;
import com.checkinclub.checkinclub_back.domain.ai.coach.service.CoachContextService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequiredArgsConstructor
public class CoachContextController {

    private final CoachContextService coachContextService;

    // 오늘 컨디션. 아직 입력하지 않았으면 data 가 null
    @GetMapping("/coach/condition/today")
    public ResponseEntity<ApiResponse<ConditionResponse>> getTodayCondition() {
        Long userId = SecurityUtil.getCurrentUserId();
        ConditionResponse response = coachContextService.findCondition(userId, coachContextService.today())
                .map(ConditionResponse::from)
                .orElse(null);
        return ResponseEntity.ok(ApiResponse.success(response, "오늘 컨디션이에요."));
    }

    @PutMapping("/coach/condition/today")
    public ResponseEntity<ApiResponse<ConditionResponse>> saveTodayCondition(@RequestBody ConditionRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        ConditionResponse response = ConditionResponse.from(
                coachContextService.saveTodayCondition(userId, request.score(), request.note()));
        return ResponseEntity.ok(ApiResponse.success(response, "컨디션을 기록했어요."));
    }

    // 진행 중이거나 예정인 상황 모드
    @GetMapping("/coach/situations")
    public ResponseEntity<ApiResponse<List<SituationResponse>>> getSituations() {
        Long userId = SecurityUtil.getCurrentUserId();
        LocalDate today = coachContextService.today();
        List<SituationResponse> response = coachContextService.findOpenSituations(userId, today).stream()
                .map(s -> SituationResponse.from(s, today))
                .toList();
        return ResponseEntity.ok(ApiResponse.success(response, "상황 모드 목록이에요."));
    }

    @PostMapping("/coach/situations")
    public ResponseEntity<ApiResponse<SituationResponse>> addSituation(@RequestBody SituationRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        SituationResponse response = SituationResponse.from(
                coachContextService.addSituation(userId, request.type(), request.startDate(), request.endDate(), request.note()),
                coachContextService.today());
        return ResponseEntity.ok(ApiResponse.success(response, "상황 모드를 켰어요."));
    }

    @DeleteMapping("/coach/situations/{situationId}")
    public ResponseEntity<ApiResponse<Void>> endSituation(@PathVariable Long situationId) {
        Long userId = SecurityUtil.getCurrentUserId();
        coachContextService.endSituation(userId, situationId);
        return ResponseEntity.ok(ApiResponse.success(null, "상황 모드를 껐어요."));
    }

    @GetMapping("/users/context/coach-style")
    public ResponseEntity<ApiResponse<CoachStyleResponse>> getCoachStyle() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(
                CoachStyleResponse.from(coachContextService.getStyle(userId)), "코칭 스타일이에요."));
    }

    @PutMapping("/users/context/coach-style")
    public ResponseEntity<ApiResponse<CoachStyleResponse>> setCoachStyle(@RequestBody CoachStyleRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(
                CoachStyleResponse.from(coachContextService.setStyle(userId, request.style())), "코칭 스타일을 바꿨어요."));
    }
}

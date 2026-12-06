
package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.aiDesign.dto.GoalAIHistoryResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiDesign.service.AIDesignHistoryService;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.GoalCreateRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.GoalValidationRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.request.RetryGoalRequest;
import com.checkinclub.checkinclub_back.domain.personal.goal.dto.response.*;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalMedalService;
import com.checkinclub.checkinclub_back.domain.personal.goal.service.GoalService;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionResponse;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.domain.personal.raceResult.dto.response.RaceResultResponse;
import com.checkinclub.checkinclub_back.domain.personal.raceResult.service.RaceResultService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import com.checkinclub.checkinclub_back.domain.personal.userContext.dto.request.UserContextRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/goals")
@RequiredArgsConstructor
public class GoalController {

    private final GoalService goalService;
    private final GoalMedalService goalMedalService;
    private final AIDesignHistoryService aiDesignHistoryService;
    private final RaceResultService raceResultService;
    private final CalendarScheduleService calendarScheduleService;

    // 0. 목표 검증/구체화 (POST /goals/validate)
    @PostMapping("/validate")
    public ResponseEntity<ApiResponse<GoalValidationResponse>> validateGoal(@RequestBody GoalValidationRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalValidationResponse response = goalService.validateAndRefineGoal(userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "목표를 SMART 5원칙으로 점검했어요."));
    }

    // 카테고리 목록 (GET /goals/categories)
    @GetMapping("/categories")
    public ResponseEntity<ApiResponse<List<String>>> getMyCategories() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(goalService.getMyCategories(userId), "내 목표 카테고리 목록입니다."));
    }

    // 1. 목표 생성 (POST /goals)
    @PostMapping
    public ResponseEntity<ApiResponse<GoalResponse>> createGoal(@RequestBody GoalCreateRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalResponse response = goalService.createGoal(userId, request);
        return ResponseEntity.ok(ApiResponse.raceSuccess(response, "새로운 레이스 코스가 설계되었습니다!!"));
    }

    @PostMapping("/{goalId}/design-course")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> designCrewCourse(
            @PathVariable Long goalId,
            @RequestBody UserContextRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<ActionResponse> response = goalService.designCrewActionCourse(goalId, userId, request);
        return ResponseEntity.ok(ApiResponse.raceSuccess(response, "크루 목표에 맞춘 나만의 정밀 코스가 설계되었습니다!"));
    }

    @PostMapping("/crew/{crewId}/design-course")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> designCrewCourseByCrewId(
            @PathVariable Long crewId,
            @RequestBody UserContextRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<ActionResponse> response = goalService.designCrewActionCourseByCrewId(crewId, userId, request);
        return ResponseEntity.ok(ApiResponse.raceSuccess(response, "크루 안에서 나만의 레이스 코스가 설계되었습니다!"));
    }

    @GetMapping("/mygoals")
    public ResponseEntity<ApiResponse<List<GoalResponse>>> getMyGoals(
            @RequestParam(required = false, defaultValue = "false") boolean includeCompleted
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<GoalResponse> response = goalService.getMyGoals(userId, includeCompleted);
        return ResponseEntity.ok(
                ApiResponse.success(response, "레이스 목록입니다.")
        );
    }

    // 지난 레이스 (GET /goals/archived)
    @GetMapping("/archived")
    public ResponseEntity<ApiResponse<List<GoalResponse>>> getArchivedGoals() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(
                ApiResponse.success(goalService.getArchivedGoals(userId), "지난 레이스 목록입니다.")
        );
    }

    @GetMapping("/crew/{crewId}/me")
    public ResponseEntity<ApiResponse<GoalResponse>> getMyGoalInCrew(
            @PathVariable Long crewId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalResponse response = goalService.getMyGoalInCrew(userId, crewId);
        return ResponseEntity.ok(ApiResponse.success(response, "크루 내 나의 목표 조회 성공"));
    }
    @GetMapping("/{goalId}/days/{date}")
    public ResponseEntity<ApiResponse<GoalDayTasksResponse>> getGoalDayTasks(
            @PathVariable Long goalId,
            @PathVariable String date
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalDayTasksResponse response = goalService.getGoalDayTasks(
                goalId,
                userId,
                LocalDate.parse(date)
        );

        return ResponseEntity.ok(
                ApiResponse.success(response, "선택 날짜의 목표 task 목록입니다.")
        );
    }

    @GetMapping("/{goalId}")
    public ResponseEntity<ApiResponse<GoalResponse>> getGoal(@PathVariable("goalId") Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        GoalResponse response = goalService.getGoalById(goalId);
        return ResponseEntity.ok(
                ApiResponse.success(response)
        );
    }

    // 2. 특정 사용자의 목표 목록 조회 (GET /goals/users/{userId})
    @GetMapping("/users/{userId}")
    public ResponseEntity<List<GoalResponse>> getUserGoals(@PathVariable Long userId) {
        if (!userId.equals(SecurityUtil.getCurrentUserId())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "본인 목표만 조회할 수 있습니다.");
        }
        return ResponseEntity.ok(goalService.getUserGoals(userId));
    }

    // [추가] 4. 목표 수정 (PATCH /goals/{goalId})
    @PatchMapping("/{goalId}")
    public ResponseEntity<GoalResponse> updateGoal(@PathVariable Long goalId, @RequestBody GoalCreateRequest request) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        return ResponseEntity.ok(goalService.updateGoal(goalId, request));
    }

    // [추가] 5. 목표 삭제 (DELETE /goals/{goalId})
    @DeleteMapping("/{goalId}")
    public ResponseEntity<Void> deleteGoal(@PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        goalService.deleteGoal(goalId);
        return ResponseEntity.noContent().build();
    }

    // --- 기존 레이싱 제어 ---

    @PatchMapping("/{goalId}/start")
    public ResponseEntity<GoalResponse> startGoal(@PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        return ResponseEntity.ok(goalService.startGoal(goalId));
    }

    @PatchMapping("/{goalId}/pause")
    public ResponseEntity<Void> pauseGoal(@PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        goalService.pauseGoal(goalId);
        return ResponseEntity.ok().build();
    }

    @PatchMapping("/{goalId}/complete")
    public ResponseEntity<GoalResponse> completeGoal(@PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        return ResponseEntity.ok(goalService.completeGoal(goalId));
    }

    @PostMapping("/{goalId}/retry")
    public ResponseEntity<ApiResponse<GoalResponse>> retryGoal(
            @PathVariable Long goalId,
            @RequestBody RetryGoalRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalResponse response = goalMedalService.retryGoal(goalId, userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "재도전 레이스가 생성되었습니다."));
    }

    @GetMapping("/{goalId}/checkins")
    public ResponseEntity<ApiResponse<GoalCheckinsResponse>> getGoalCheckins(
            @PathVariable Long goalId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalCheckinsResponse response = goalService.getGoalCheckins(goalId, userId);

        return ResponseEntity.ok(
                ApiResponse.success(response, "목표별 체크인 상세를 조회했습니다.")
        );
    }
    @GetMapping("/{goalId}/feed")
    public ResponseEntity<ApiResponse<GoalFeedResponse>> getGoalFeed(
            @PathVariable Long goalId,
            @RequestParam(required = false, defaultValue = "ALL") String filter
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalFeedResponse response = goalService.getGoalFeed(goalId, userId, filter);

        return ResponseEntity.ok(
                ApiResponse.success(response, "목표별 체크인 피드를 조회했습니다.")
        );
    }
    @GetMapping("/{goalId}/heatmap")
    public ResponseEntity<ApiResponse<GoalHeatmapResponse>> getGoalHeatmap(
            @PathVariable Long goalId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        GoalHeatmapResponse response = goalService.getGoalHeatmap(goalId, userId);

        return ResponseEntity.ok(
                ApiResponse.success(response, "목표 잔디 데이터입니다.")
        );
    }

    @GetMapping("/{goalId}/ai-history")
    public ResponseEntity<ApiResponse<GoalAIHistoryResponse>> getGoalAIHistory(
            @PathVariable Long goalId
    ) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        GoalAIHistoryResponse response = aiDesignHistoryService.getGoalAIHistory(goalId);
        return ResponseEntity.ok(
                ApiResponse.success(response, "AI 재설계 이력입니다.")
        );
    }

    // 저장된 레이스 결과 조회. 아직 만들지 않았으면 data 가 null
    @GetMapping("/{goalId}/race-result")
    public ResponseEntity<ApiResponse<RaceResultResponse>> getRaceResult(
            @PathVariable Long goalId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        RaceResultResponse response = raceResultService.getRaceResult(goalId, userId);
        return ResponseEntity.ok(
                ApiResponse.success(response, response != null ? "레이스 결과 보고서입니다." : "아직 레이스 결과가 없어요.")
        );
    }

    // 레이스 결과 생성. 목표당 1건이며 이미 있으면 기존 결과를 돌려준다
    @PostMapping("/{goalId}/race-result")
    public ResponseEntity<ApiResponse<RaceResultResponse>> createRaceResult(
            @PathVariable Long goalId
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        RaceResultResponse response = raceResultService.createRaceResult(goalId, userId);
        return ResponseEntity.ok(
                ApiResponse.success(response, "레이스 결과 보고서입니다.")
        );
    }
}

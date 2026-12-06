package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.ActionClassifyRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.ActionUpdateRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.CourseDesignRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.request.CustomActionsRequest;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionCandidateGroupResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionClassifyResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionDetailResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.dto.response.ActionResponse;
import com.checkinclub.checkinclub_back.domain.personal.action.service.ActionService;
import com.checkinclub.checkinclub_back.domain.personal.calendar.service.CalendarScheduleService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/actions")
@RequiredArgsConstructor
public class ActionController {

    private final ActionService actionService;
    private final CalendarScheduleService calendarScheduleService;

    @PostMapping("/{goalId}/actions/generate")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> generateActions(
            @PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionResponse> response = actionService.generateActions(goalId, false);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "AI 감독관이 레이스 코스를 설계했습니다!")
        );
    }

    @PostMapping("/classify")
    public ResponseEntity<ApiResponse<ActionClassifyResponse>> classifyActions(
            @RequestBody ActionClassifyRequest request) {
        ActionClassifyResponse response = actionService.classifyActions(request);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "행동을 분류했어요!")
        );
    }

    @PostMapping("/{goalId}/actions/custom")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> createCustomActions(
            @PathVariable Long goalId,
            @RequestBody CustomActionsRequest request) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionResponse> response = actionService.createCustomActions(goalId, request);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "내 코스를 만들었어요!")
        );
    }

    @PostMapping("/{goalId}/design-course")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> designCourse(
            @PathVariable Long goalId,
            @RequestBody CourseDesignRequest request) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionResponse> response = actionService.designCourse(goalId, request);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "AI 감독관이 당신의 라이프스타일에 맞춘 레이스 코스를 설계했습니다!")
        );
    }

    @GetMapping("/{goalId}/actions")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> getActions(
            @PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionResponse> response = actionService.getActionsByGoal(goalId);
        return ResponseEntity.ok(
                ApiResponse.success(response, "오늘의 레이스 코스입니다.")
        );
    }
    @GetMapping("/{actionId}/detail")
    public ResponseEntity<ApiResponse<ActionDetailResponse>> getActionDetail(
            @PathVariable Long actionId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(
                ApiResponse.success(actionService.getActionDetail(actionId, userId))
        );
    }

    @PostMapping("/{goalId}/actions/generate-candidates")
    public ResponseEntity<ApiResponse<List<ActionCandidateGroupResponse>>> generateCandidates(
            @PathVariable Long goalId,
            @RequestParam(required = false) String userContext) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionCandidateGroupResponse> response = actionService.generateCandidates(goalId, userContext);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "AI 감독관이 3가지 레이스 코스 후보를 준비했습니다!")
        );
    }

    @GetMapping("/{goalId}/actions/candidates")
    public ResponseEntity<ApiResponse<List<ActionCandidateGroupResponse>>> getCandidates(
            @PathVariable Long goalId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        return ResponseEntity.ok(
                ApiResponse.success(actionService.getCandidates(goalId), "레이스 코스 후보 목록입니다.")
        );
    }

    @PostMapping("/{goalId}/actions/select-candidates/{candidateGroupId}")
    public ResponseEntity<ApiResponse<List<ActionResponse>>> selectCandidates(
            @PathVariable Long goalId,
            @PathVariable Long candidateGroupId) {
        calendarScheduleService.requireOwner(goalId, SecurityUtil.getCurrentUserId());
        List<ActionResponse> response = actionService.selectCandidates(goalId, candidateGroupId);
        return ResponseEntity.ok(
                ApiResponse.raceSuccess(response, "레이스 코스가 확정되었습니다! 출발 준비 완료!")
        );
    }

    @PatchMapping("/{actionId}")
    public ResponseEntity<ApiResponse<Void>> updateAction(
            @PathVariable Long actionId,
            @RequestBody ActionUpdateRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        actionService.updateAction(actionId, userId, request);
        return ResponseEntity.ok(
                ApiResponse.<Void>builder()
                        .success(true)
                        .status(200)
                        .message("액션이 수정되었습니다.")
                        .build()
        );
    }
}

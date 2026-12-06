package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.CheckInRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.CommentRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.DifficultyRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.request.ReactionRequest;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInCommentResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInFeedResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.CheckInResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.DailyCheckinTaskResponse;
import com.checkinclub.checkinclub_back.domain.personal.checkin.dto.response.ReactionResult;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInCommentService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInReactionService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.CheckInService;
import com.checkinclub.checkinclub_back.domain.personal.checkin.service.DailyCheckinTaskService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile; // ★ 추가

import java.util.List;

@RestController
@RequestMapping("/checkins")
@RequiredArgsConstructor
public class CheckInController {

    private final CheckInService checkInService;
    private final DailyCheckinTaskService dailyCheckinTaskService;
    private final CheckInReactionService checkInReactionService;
    private final CheckInCommentService checkInCommentService;

    @GetMapping("/tasks/today")
    public ResponseEntity<ApiResponse<List<DailyCheckinTaskResponse>>> getTodayTasks() {
        Long userId = SecurityUtil.getCurrentUserId();
        dailyCheckinTaskService.createTodayTasksForUser(userId);
        List<DailyCheckinTaskResponse> response = dailyCheckinTaskService.getTodayTasks(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "오늘의 체크인 리스트 조회 성공"));
    }

    /**
     * ★ 체크인 수행 (사진 업로드 포함)
     * consumes를 MULTIPART_FORM_DATA_VALUE로 설정하여 파일 업로드를 지원합니다.
     */
    @Operation(summary = "미션 체크인 수행 (사진 업로드)")
    @PostMapping(value = "/tasks/{taskId}", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApiResponse<CheckInResponse>> doCheckIn(
            @PathVariable Long taskId,
            @RequestPart(value = "image", required = false) MultipartFile image, // ★ 파일 파라미터 추가
            @RequestPart(value = "data", required = false) CheckInRequest request // ★ 기존 JSON 데이터를 RequestPart로 변경
    ) {
        Long userId = SecurityUtil.getCurrentUserId();

        if (request == null) {
            request = CheckInRequest.builder().taskId(taskId).build();
        } else {
            request.setTaskId(taskId);
        }

        // ★ Service 호출 시 image 추가
        CheckInResponse response = checkInService.doCheckIn(taskId, userId, request, image);
        return ResponseEntity.ok(ApiResponse.raceSuccess(response, "완주! " + response.getAiFeedback()));
    }

    @GetMapping("/my")
    public ResponseEntity<ApiResponse<List<CheckInFeedResponse>>> getMyCheckIns() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInFeedResponse> response = checkInService.getCheckInHistory(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "내 체크인 내역을 조회했습니다."));
    }

    @GetMapping("/history")
    public ResponseEntity<ApiResponse<List<CheckInFeedResponse>>> getCheckInHistory() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInFeedResponse> response = checkInService.getCheckInHistory(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "체크인 히스토리를 조회했습니다."));
    }

    @GetMapping("/feed")
    public ResponseEntity<ApiResponse<List<CheckInFeedResponse>>> getCheckInFeed(
            @RequestParam(required = false, defaultValue = "ALL") String filter
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInFeedResponse> response = checkInService.getCheckInFeed(userId, filter);
        return ResponseEntity.ok(ApiResponse.success(response, "체크인 피드를 조회했습니다."));
    }

    @GetMapping("/feed/crew/{crewId}")
    public ResponseEntity<ApiResponse<List<CheckInFeedResponse>>> getCrewFeed(@PathVariable Long crewId) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInFeedResponse> response = checkInService.getCrewFeed(crewId, userId);
        return ResponseEntity.ok(ApiResponse.success(response, "크루 체크인 피드 조회 성공"));
    }

    @Operation(summary = "체크인 체감 난이도 응답", description = "체크인 직후 TOO_HARD / JUST_RIGHT / TOO_EASY 중 하나를 기록합니다. 다시 보내면 덮어씁니다.")
    @PatchMapping("/{checkInId}/difficulty")
    public ResponseEntity<ApiResponse<Void>> rateDifficulty(
            @PathVariable Long checkInId,
            @RequestBody @Valid DifficultyRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        checkInService.rateDifficulty(checkInId, userId, request.getDifficulty());
        return ResponseEntity.ok(ApiResponse.success(null, "난이도를 기록했습니다."));
    }

    @PostMapping("/{checkInId}/reactions")
    public ResponseEntity<ApiResponse<ReactionResult>> toggleReaction(
            @PathVariable Long checkInId,
            @RequestBody ReactionRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        ReactionResult result = checkInReactionService.toggleReaction(checkInId, userId, request.getEmoji());
        return ResponseEntity.ok(ApiResponse.success(result, "이모지 반응을 처리했습니다."));
    }

    @PostMapping("/{checkInId}/likes")
    public ResponseEntity<ApiResponse<ReactionResult>> likeCheckIn(@PathVariable Long checkInId) {
        Long userId = SecurityUtil.getCurrentUserId();
        ReactionResult result = checkInReactionService.addLike(checkInId, userId);
        return ResponseEntity.ok(ApiResponse.success(result, "좋아요를 눌렀습니다."));
    }

    @DeleteMapping("/{checkInId}/likes")
    public ResponseEntity<ApiResponse<ReactionResult>> unlikeCheckIn(@PathVariable Long checkInId) {
        Long userId = SecurityUtil.getCurrentUserId();
        ReactionResult result = checkInReactionService.removeLike(checkInId, userId);
        return ResponseEntity.ok(ApiResponse.success(result, "좋아요를 취소했습니다."));
    }

    @GetMapping("/{checkInId}/comments")
    public ResponseEntity<ApiResponse<List<CheckInCommentResponse>>> getComments(@PathVariable Long checkInId) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInCommentResponse> result = checkInCommentService.getComments(checkInId, userId);
        return ResponseEntity.ok(ApiResponse.success(result, "댓글 목록을 조회했습니다."));
    }

    @PostMapping("/{checkInId}/comments")
    public ResponseEntity<ApiResponse<CheckInCommentResponse>> addComment(
            @PathVariable Long checkInId,
            @RequestBody @Valid CommentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CheckInCommentResponse result = checkInCommentService.addComment(checkInId, userId, request);
        return ResponseEntity.ok(ApiResponse.success(result, "댓글을 등록했습니다."));
    }

    @PutMapping("/comments/{commentId}")
    public ResponseEntity<ApiResponse<CheckInCommentResponse>> updateComment(
            @PathVariable Long commentId,
            @RequestBody @Valid CommentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        CheckInCommentResponse result = checkInCommentService.updateComment(commentId, userId, request);
        return ResponseEntity.ok(ApiResponse.success(result, "댓글을 수정했습니다."));
    }

    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<ApiResponse<String>> deleteComment(@PathVariable Long commentId) {
        Long userId = SecurityUtil.getCurrentUserId();
        checkInCommentService.deleteComment(commentId, userId);
        return ResponseEntity.ok(ApiResponse.success("댓글을 삭제했습니다."));
    }
}
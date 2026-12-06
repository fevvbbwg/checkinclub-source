package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.social.feed.dto.request.FeedCreateRequest;
import com.checkinclub.checkinclub_back.domain.social.feed.dto.response.CheckInFeedResponse;
import com.checkinclub.checkinclub_back.domain.social.feed.service.CheckInFeedQueryService;
import com.checkinclub.checkinclub_back.domain.social.feed.service.FeedService;
import com.checkinclub.checkinclub_back.domain.social.feedComment.dto.request.FeedCommentRequest;
import com.checkinclub.checkinclub_back.domain.social.feedComment.dto.response.FeedCommentResponse;
import com.checkinclub.checkinclub_back.domain.social.feedComment.service.FeedCommentService;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.dto.request.FeedReactionRequest;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.dto.response.FeedReactionResult;
import com.checkinclub.checkinclub_back.domain.social.feedReaction.service.FeedReactionService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/feeds")
@RequiredArgsConstructor
public class FeedController {

    private final CheckInFeedQueryService checkInFeedQueryService;
    private final FeedService feedService;
    private final FeedCommentService feedCommentService;
    private final FeedReactionService feedReactionService;

    /**
     * 1. 체크인 인증 피드 조회 (기존 기능)
     */
    @GetMapping("/checkins")
    public ResponseEntity<ApiResponse<List<CheckInFeedResponse>>> getMyCheckInFeed(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        List<CheckInFeedResponse> response = checkInFeedQueryService.getMyCheckInFeed(userId, page, size);
        return ResponseEntity.ok(ApiResponse.success(response, "체크인 인증 피드를 조회했습니다."));
    }

    /**
     * 2. 개인 피드 작성 (POST) [SCRUM-112]
     */
    @PostMapping
    public ResponseEntity<ApiResponse<Long>> createFeed(@RequestBody FeedCreateRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        Long feedId = feedService.createFeed(request, userId);
        return ResponseEntity.ok(ApiResponse.success(feedId, "피드가 성공적으로 등록되었습니다."));
    }

    /**
     * 3. 개인 피드 수정 (PATCH) [SCRUM-112]
     */
    @PatchMapping("/{feedId}")
    public ResponseEntity<ApiResponse<Void>> updateFeed(
            @PathVariable Long feedId,
            @RequestBody String content
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        feedService.updateFeed(feedId, content, userId);
        return ResponseEntity.ok(ApiResponse.success(null, "피드가 수정되었습니다."));
    }

    /**
     * 4. 개인 피드 삭제 (DELETE) [SCRUM-112]
     */
    @DeleteMapping("/{feedId}")
    public ResponseEntity<ApiResponse<Void>> deleteFeed(@PathVariable Long feedId) {
        Long userId = SecurityUtil.getCurrentUserId();
        feedService.deleteFeed(feedId, userId);
        return ResponseEntity.ok(ApiResponse.success(null, "피드가 삭제되었습니다."));
    }

    /**
     * 5. 피드 댓글 목록
     */
    @GetMapping("/{feedId}/comments")
    public ResponseEntity<ApiResponse<List<FeedCommentResponse>>> getComments(@PathVariable Long feedId) {
        List<FeedCommentResponse> response = feedCommentService.getComments(feedId);
        return ResponseEntity.ok(ApiResponse.success(response, "댓글 목록을 조회했습니다."));
    }

    /**
     * 6. 피드 댓글 작성
     */
    @PostMapping("/{feedId}/comments")
    public ResponseEntity<ApiResponse<FeedCommentResponse>> addComment(
            @PathVariable Long feedId,
            @RequestBody @Valid FeedCommentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        FeedCommentResponse response = feedCommentService.addComment(feedId, userId, request);
        return ResponseEntity.ok(ApiResponse.success(response, "댓글을 등록했습니다."));
    }

    /**
     * 7. 피드 댓글 삭제
     */
    @DeleteMapping("/comments/{commentId}")
    public ResponseEntity<ApiResponse<Void>> deleteComment(@PathVariable Long commentId) {
        Long userId = SecurityUtil.getCurrentUserId();
        feedCommentService.deleteComment(commentId, userId);
        return ResponseEntity.ok(ApiResponse.success(null, "댓글을 삭제했습니다."));
    }

    /**
     * 8. 피드 리액션 토글 (좋아요/응원/불꽃/부스트)
     */
    @PostMapping("/{feedId}/reactions")
    public ResponseEntity<ApiResponse<FeedReactionResult>> toggleReaction(
            @PathVariable Long feedId,
            @RequestBody @Valid FeedReactionRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        FeedReactionResult result = feedReactionService.toggleReaction(feedId, userId, request.getReactionType());
        return ResponseEntity.ok(ApiResponse.success(result, "리액션을 처리했습니다."));
    }
}
package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AnswerFeedbackService;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AnswerFeedbackService.Evidence;
import com.checkinclub.checkinclub_back.domain.ai.eventlog.service.AnswerFeedbackService.FeedbackResult;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/coach/answers")
@RequiredArgsConstructor
public class CoachAnswerController {

    private final AnswerFeedbackService answerFeedbackService;

    public record FeedbackRequest(String verdict, Long memoryId, String reason, Boolean remember) {}

    // 왜 이걸 추천했나 — 이 답변에 쓴 근거
    @GetMapping("/{eventId}/evidence")
    public ResponseEntity<ApiResponse<Evidence>> evidence(@PathVariable Long eventId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(answerFeedbackService.evidence(userId, eventId), "이 답변에 쓴 근거예요."));
    }

    // 이 판단이 맞나요
    @PostMapping("/{eventId}/feedback")
    public ResponseEntity<ApiResponse<FeedbackResult>> feedback(@PathVariable Long eventId, @RequestBody FeedbackRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        FeedbackResult result = answerFeedbackService.feedback(userId, eventId, request.verdict(), request.memoryId(),
                request.reason(), Boolean.TRUE.equals(request.remember()));
        return ResponseEntity.ok(ApiResponse.success(result, "의견을 남겼어요."));
    }
}

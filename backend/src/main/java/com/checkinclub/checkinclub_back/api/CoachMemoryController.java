package com.checkinclub.checkinclub_back.api;

import com.checkinclub.checkinclub_back.domain.ai.memory.dto.MemoryProfileResponse;
import com.checkinclub.checkinclub_back.domain.ai.memory.dto.MemoryResponse;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.CoachMemoryService;
import com.checkinclub.checkinclub_back.domain.ai.memory.service.MemoryRefreshService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.exception.BusinessException;
import com.checkinclub.checkinclub_back.global.exception.ErrorCode;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/coach/memories")
@RequiredArgsConstructor
public class CoachMemoryController {

    private final MemoryRefreshService memoryRefreshService;
    private final CoachMemoryService coachMemoryService;

    public record NoteRequest(String statement, LocalDate validUntil) {}

    public record VerdictRequest(String verdict) {}

    // 체키가 아는 나 — 설문, 기록으로 본 사실, 알려 준 것
    @GetMapping
    public ResponseEntity<ApiResponse<MemoryProfileResponse>> getMyMemories() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(ApiResponse.success(coachMemoryService.profile(userId), "체키가 알고 있는 내용이에요."));
    }

    // 체크인 기록으로 사실을 다시 계산
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<MemoryProfileResponse>> refreshMyMemories() {
        Long userId = SecurityUtil.getCurrentUserId();
        memoryRefreshService.refreshRuleFacts(userId);
        return ResponseEntity.ok(ApiResponse.success(coachMemoryService.profile(userId), "체크인 기록으로 다시 계산했어요."));
    }

    // 체키에게 알려주기
    @PostMapping
    public ResponseEntity<ApiResponse<MemoryResponse>> addNote(@RequestBody NoteRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        MemoryResponse response = MemoryResponse.from(coachMemoryService.addNote(userId, request.statement(), request.validUntil()));
        return ResponseEntity.ok(ApiResponse.success(response, "기억할게요."));
    }

    // 맞아요(CONFIRM) · 달라요(REJECT)
    @PostMapping("/{memoryId}/verdict")
    public ResponseEntity<ApiResponse<MemoryResponse>> judge(@PathVariable Long memoryId, @RequestBody VerdictRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        CoachMemoryService.Verdict verdict;
        try {
            verdict = CoachMemoryService.Verdict.valueOf(request.verdict() == null ? "" : request.verdict().trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "CONFIRM 이나 REJECT 로 보내 주세요.");
        }
        MemoryResponse response = MemoryResponse.from(coachMemoryService.judge(userId, memoryId, verdict));
        return ResponseEntity.ok(ApiResponse.success(response,
                verdict == CoachMemoryService.Verdict.CONFIRM ? "맞다고 기억할게요." : "이제 이 내용은 쓰지 않을게요."));
    }

    @DeleteMapping("/{memoryId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable Long memoryId) {
        Long userId = SecurityUtil.getCurrentUserId();
        coachMemoryService.delete(userId, memoryId);
        return ResponseEntity.ok(ApiResponse.success(null, "지웠어요. 다음 추천부터 빠져요."));
    }
}

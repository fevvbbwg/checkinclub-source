package com.checkinclub.checkinclub_back.api;

import aj.org.objectweb.asm.TypeReference;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.AIChatRequest;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.AIChatResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.dto.AIChatSessionResponse;
import com.checkinclub.checkinclub_back.domain.personal.aiChat.service.AIChatService;
import com.checkinclub.checkinclub_back.global.common.response.ApiResponse;
import com.checkinclub.checkinclub_back.global.security.SecurityUtil;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/ai-chat")
@RequiredArgsConstructor
public class AIChatController {

    private final AIChatService aiChatService;
    private final ObjectMapper objectMapper;

    @PostMapping("/sessions")
    public ResponseEntity<ApiResponse<AIChatSessionResponse>> createOrGetSession() {
        Long userId = SecurityUtil.getCurrentUserId();
        AIChatSessionResponse response = aiChatService.getOrCreateSession(userId);
        return ResponseEntity.ok(ApiResponse.success(response, "AI 채팅 세션 준비 완료"));
    }

    @PostMapping("/sessions/{sessionId}/messages")
    public ResponseEntity<ApiResponse<AIChatResponse>> sendMessage(
            @PathVariable Long sessionId,
            @RequestBody AIChatRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        AIChatResponse response = aiChatService.sendMessage(userId, sessionId, request.getMessage());
        return ResponseEntity.ok(ApiResponse.success(response, "AI 응답 생성 완료"));
    }

}
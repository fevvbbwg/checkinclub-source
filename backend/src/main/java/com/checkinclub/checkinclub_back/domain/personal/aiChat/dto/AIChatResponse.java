package com.checkinclub.checkinclub_back.domain.personal.aiChat.dto;


import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class AIChatResponse {
    private Long sessionId;
    private ChatMessageDto userMessage;
    private ChatMessageDto aiMessage;
    // 이번 답변에 쓴 근거
    private List<ChatEvidenceDto> evidence;
    // 이 답변의 AI 호출 기록 id. 기록에 실패하면 null
    private Long eventId;
}
package com.checkinclub.checkinclub_back.domain.personal.aiChat.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class AIChatSessionResponse {
    private Long sessionId;
    private List<ChatMessageDto> messages;
}
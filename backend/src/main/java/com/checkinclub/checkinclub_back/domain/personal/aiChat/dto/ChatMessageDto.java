package com.checkinclub.checkinclub_back.domain.personal.aiChat.dto;

import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class ChatMessageDto {
    private Long id;
    private String role;
    private String content;
    private List<String> quickReplies;
    private LocalDateTime createdAt;
}

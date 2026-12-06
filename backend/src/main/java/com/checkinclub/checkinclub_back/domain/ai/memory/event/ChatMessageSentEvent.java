package com.checkinclub.checkinclub_back.domain.ai.memory.event;

/** 사용자가 체키에게 메시지를 보냈다 */
public record ChatMessageSentEvent(Long userId, Long messageId, String text) {}

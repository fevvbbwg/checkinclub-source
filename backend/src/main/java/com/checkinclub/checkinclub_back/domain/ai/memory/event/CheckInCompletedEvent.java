package com.checkinclub.checkinclub_back.domain.ai.memory.event;

/** 할 일 체크인이 저장됐다 */
public record CheckInCompletedEvent(Long userId, Long taskId) {}

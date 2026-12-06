package com.checkinclub.checkinclub_back.domain.ai.memory.dto;

import java.util.List;

/** 체키가 아는 나 — 직접 말한 것, 기록으로 본 것, 알려 준 것 */
public record MemoryProfileResponse(
        List<String> survey,
        int surveyAnswered,
        int surveyTotal,
        long checkinCount,
        List<MemoryResponse> facts,
        List<MemoryResponse> notes
) {}

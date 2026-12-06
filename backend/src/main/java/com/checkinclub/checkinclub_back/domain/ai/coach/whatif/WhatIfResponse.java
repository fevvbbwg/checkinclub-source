package com.checkinclub.checkinclub_back.domain.ai.coach.whatif;

import java.util.List;

/** 만약 플랜 화면. plans 는 사용자가 정한 것, suggestions 는 아직 정하지 않은 이유에 대한 제안 */
public record WhatIfResponse(
        List<ReasonView> reasons,
        List<PlanView> plans,
        List<SuggestionView> suggestions,
        boolean aiGenerated,
        Long eventId
) {
    public record ReasonView(String reason, int count) {}

    public record PlanView(Long memoryId, String reason, String when, String then) {}

    public record SuggestionView(String reason, int count, String when, String then) {}
}

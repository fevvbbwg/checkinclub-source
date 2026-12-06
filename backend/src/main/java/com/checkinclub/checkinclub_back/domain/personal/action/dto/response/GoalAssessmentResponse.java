package com.checkinclub.checkinclub_back.domain.personal.action.dto.response;

import java.util.List;

public record GoalAssessmentResponse(
        String summary,
        List<String> insights,
        String suggestion
) {
}

package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.goal.enums.MedalType;
import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class GoalHistoryItemResponse {
    private Long originalGoalId;
    private String goalTitle;
    private MedalType bestMedal;
    private List<GoalHistoryAttemptResponse> attempts;
}

package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class GoalHistoryResponse {
    private List<GoalHistoryItemResponse> histories;
}

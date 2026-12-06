package com.checkinclub.checkinclub_back.domain.personal.aiDesign.dto;

import lombok.Builder;
import lombok.Getter;

import java.util.List;

@Getter
@Builder
public class GoalAIHistoryResponse {
    private Long goalId;
    private List<AIDesignHistoryItemResponse> items;
}

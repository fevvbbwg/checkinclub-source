package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto;

import lombok.Getter;
import lombok.Setter;

import java.math.BigDecimal;

@Getter
@Setter
public class AIRecommendationAiItem {
    private String recommendedTitle;
    private String recommendedDescription;
    private String recommendedRecurrenceRule;
    private String aiReasoning;
    private BigDecimal expectedSuccessRate;
}
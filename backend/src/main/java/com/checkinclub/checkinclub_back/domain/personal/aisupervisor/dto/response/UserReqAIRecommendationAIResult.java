package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.AIRecommendationAiItem;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class UserReqAIRecommendationAIResult {
    private String analysisContent;
    private String triggerReason;
    private List<AIRecommendationAiItem> recommendations;
}

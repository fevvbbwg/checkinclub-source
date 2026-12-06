package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.aisupervisor.entity.AIRecommendation;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AIRecommendationResponse {

    private Long recommendationId;
    private Long interventionId;

    private String recommendedTitle;
    private String recommendedDescription;
    private String recommendedRecurrenceRule;
    private String aiReasoning;
    private String status;
    private String analysisContent;
    private String triggerReason;
    private Long originalGoalId;
    private Long originalActionId;
    private Long createdActionId;

    private LocalDateTime createdAt;

    // 이 제안을 만든 AI 호출 기록. 왜 이렇게 제안했는지 근거를 볼 때 쓴다
    private Long eventId;

    public static AIRecommendationResponse from(AIRecommendation rec) {
        return from(rec, null);
    }

    public static AIRecommendationResponse from(AIRecommendation rec, Long eventId) {
        return AIRecommendationResponse.builder()
                .eventId(eventId)
                .recommendationId(rec.getId())
                .interventionId(rec.getIntervention().getId())
                .recommendedTitle(rec.getRecommendedTitle())
                .recommendedDescription(rec.getRecommendedDescription())
                .recommendedRecurrenceRule(rec.getRecommendedRecurrenceRule())
                .aiReasoning(rec.getAiReasoning())
                .createdActionId(rec.getCreatedActionId())
                .status(rec.getStatus())
                .analysisContent(
                        rec.getIntervention() != null
                                ? rec.getIntervention().getAnalysisContent()
                                : null
                )
                .triggerReason(
                        rec.getIntervention() != null
                                ? rec.getIntervention().getTriggerReason()
                                : null
                )
                .originalGoalId(rec.getOriginalGoalId())
                .originalActionId(rec.getOriginalActionId())
                .createdAt(rec.getCreatedAt())
                .build();
    }
}
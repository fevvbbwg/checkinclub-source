package com.checkinclub.checkinclub_back.domain.personal.action.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.action.entity.Action;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionKind;
import com.checkinclub.checkinclub_back.domain.personal.action.enums.ActionStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class ActionResponse {

    private Long actionId;
    private Long goalId;
    private Long userId;
    private String title;
    private String description;
    private String recurrenceRule;
    private LocalDateTime nextCheckinDue;
    private String verificationMethod;
    private String verificationGuide;
    private Integer difficultyLevel;
    private Integer currentStreak;
    private Integer successfulCheckins;
    private Integer totalCheckins;
    private BigDecimal completionRate;
    private ActionStatus status;
    private LocalDateTime createdAt;
    private ActionKind kind;
    private Integer sequenceOrder;
    private String milestoneName;
    private String rationale;

    public static ActionResponse from(Action action) {
        return ActionResponse.builder()
                .actionId(action.getId())
                .goalId(action.getGoal().getId())
                .userId(action.getUser().getId())
                .title(action.getTitle())
                .description(action.getDescription())
                .recurrenceRule(action.getRecurrenceRule())
                .nextCheckinDue(action.getNextCheckinDue())
                .verificationMethod(action.getVerificationMethod())
                .verificationGuide(action.getVerificationGuide())
                .difficultyLevel(action.getDifficultyLevel())
                .currentStreak(action.getCurrentStreak())
                .successfulCheckins(action.getSuccessfulCheckins())
                .totalCheckins(action.getTotalCheckins())
                .completionRate(action.getCompletionRate())
                .status(action.getStatus())
                .createdAt(action.getCreatedAt())
                .kind(action.getKind())
                .sequenceOrder(action.getSequenceOrder())
                .milestoneName(action.getMilestoneName())
                .rationale(action.getRationale())
                .build();
    }
}
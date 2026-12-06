package com.checkinclub.checkinclub_back.domain.personal.action.dto.request;

import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class CustomActionsRequest {
    private List<ActionItem> actions;

    @Getter
    @Setter
    public static class ActionItem {
        private String title;
        private String description;
        private String verificationGuide;
        private String recurrenceRule;
        private Integer difficultyLevel;
        private String kind;
        private String verificationMethod;
        private String milestoneName;
    }
}

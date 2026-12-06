package com.checkinclub.checkinclub_back.domain.personal.action.dto.request;

import lombok.Data;

@Data
public class ActionUpdateRequest {

    private String title;
    private String description;
    private String verificationGuide;
    private Integer difficultyLevel;
}

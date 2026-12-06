package com.checkinclub.checkinclub_back.domain.personal.aisupervisor.dto.request;

import lombok.Data;

@Data
public class AdditionalSurveyRequest {
    private String goalTitle;
    private String lifestyle;
    private String availableTime;
    private String hardTime;
    private String experienceLevel;
    private String pastAttempt;
    private String extraNote;
}
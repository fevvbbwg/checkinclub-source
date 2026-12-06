package com.checkinclub.checkinclub_back.domain.personal.action.dto.request;

import lombok.Data;

@Data
public class CourseDesignRequest {
    private String lifestyle;
    private String availableTime;
    private String hardTime;
    private String experienceLevel;
    private String pastAttempt;
    private String motivation;
}

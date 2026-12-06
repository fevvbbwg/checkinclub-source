package com.checkinclub.checkinclub_back.domain.personal.goal.dto.request;


import com.checkinclub.checkinclub_back.domain.personal.goal.enums.GoalType;
import lombok.Data;

import java.time.LocalDate;
import java.util.Map;
@Data
public class GoalCreateRequest {

    private Long userId;
    private GoalType goalType;
    private String title;
    private String description;
    private String category;
    private String raceCourse;
    private Map<String, Object> typeSpecificData;
    private LocalDate targetDate;
    private LocalDate startDate;
    private LocalDate last_success_date;


    private String userContext;

    private String lifestyle;        // OFFICE_WORKER / STUDENT / FREELANCER / OTHER
    private String availableTime;    // UNDER_30M / UNDER_1H / OVER_1H
    private String hardTime;         // MORNING / LUNCH / EVENING / WEEKEND
    private String experienceLevel;  // BEGINNER / SOMETIMES / REGULAR
    private String pastAttempt;      // NONE / FAILED / SUCCEEDED
    private String motivation;       // HEALTH / CAREER / HABIT / STUDY / OTHER
    private String extraNote;        // 자유 입력


}

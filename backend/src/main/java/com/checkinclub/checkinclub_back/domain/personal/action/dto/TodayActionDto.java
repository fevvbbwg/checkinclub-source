package com.checkinclub.checkinclub_back.domain.personal.action.dto;

import lombok.*;

@Getter
@Setter
@NoArgsConstructor @AllArgsConstructor @Builder
public class TodayActionDto {

    private Long actionId;
    private Long goalId;
    private String goalTitle;
    private String actionTitle;
    private String verificationGuide;
    private Integer currentStreak;
    private Boolean isDoneToday;
    private Integer difficultyLevel;

}

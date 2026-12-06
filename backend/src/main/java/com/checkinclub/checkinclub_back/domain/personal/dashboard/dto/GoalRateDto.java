package com.checkinclub.checkinclub_back.domain.personal.dashboard.dto;

import lombok.*;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class GoalRateDto {
    private Long goalId;
    private String title;
    private int rate;
    private String goalType;
}
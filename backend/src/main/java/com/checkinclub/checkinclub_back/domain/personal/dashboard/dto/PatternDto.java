package com.checkinclub.checkinclub_back.domain.personal.dashboard.dto;

import lombok.*;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class PatternDto {
    private String bestDay;
    private String bestTime;
    private String worstDay;
    private String worstTime;
    private String bestTimeRange;
    private String worstTimeRange;
    private int recentTwoWeekRate;
    private int failPatternCount;
}
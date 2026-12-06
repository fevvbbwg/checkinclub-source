package com.checkinclub.checkinclub_back.domain.personal.dashboard.dto;

import lombok.*;

import java.time.LocalDate;

@Getter
@Builder
public class WeeklyCheckinDto {
    private String day;
    private LocalDate date;
    private int totalCount;
    private int doneCount;
    private int rate;
    private String label;
}
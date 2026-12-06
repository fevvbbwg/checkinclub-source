package com.checkinclub.checkinclub_back.domain.personal.goal.dto;

import lombok.*;

import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoalHeatmapDayDto {
    private LocalDate date;
    private int totalTaskCount;
    private int completedTaskCount;
    private int completionRate;
    private String level;
    private boolean future;
}
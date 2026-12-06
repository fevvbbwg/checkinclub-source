package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.goal.dto.GoalHeatmapDayDto;
import lombok.*;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoalHeatmapResponse {
    private Long goalId;
    private String goalTitle;
    private LocalDate startDate;
    private LocalDate endDate;
    private int totalDays;
    private int completedDays;
    private List<GoalHeatmapDayDto> days;
}
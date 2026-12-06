package com.checkinclub.checkinclub_back.domain.personal.goal.dto.response;

import com.checkinclub.checkinclub_back.domain.personal.goal.dto.GoalDayTaskItemDto;
import lombok.*;

import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GoalDayTasksResponse {
    private Long goalId;
    private String goalTitle;
    private LocalDate date;
    private int totalTaskCount;
    private int completedTaskCount;
    private int missedTaskCount;
    private int pendingTaskCount;
    private List<GoalDayTaskItemDto> tasks;
}